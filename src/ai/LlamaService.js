import {initLlama} from 'llama.rn';
import {Platform} from 'react-native';

export const STOP_WORDS = [
  '</s>',
  '<|end|>',
  '<|eot_id|>',
  '<|end_of_text|>',
  '<|im_end|>',
  '<|EOT|>',
  '<|END_OF_TURN_TOKEN|>',
  '<|end_of_turn|>',
  '<|endoftext|>',
];

class LlamaServiceClass {
  constructor() {
    this.context = null;
    this.initializing = null;
    this.currentModelPath = null;
    this.usingGpu = false;
  }

  _buildInitAttempts(modelPath) {
    const isIOS = Platform.OS === 'ios';

    if (isIOS) {
      return [
        {
          name: 'ios-metal-default',
          config: {
            model: modelPath,
            use_mlock: false,
            use_mmap: true,
            n_ctx: 1024,
            n_threads: 6,
            n_batch: 384,
            n_gpu_layers: 99,
          },
          usingGpu: true,
        },
        {
          name: 'ios-metal-reduced',
          config: {
            model: modelPath,
            use_mlock: false,
            use_mmap: true,
            n_ctx: 768,
            n_threads: 6,
            n_batch: 256,
            n_gpu_layers: 32,
          },
          usingGpu: true,
        },
        {
          name: 'ios-cpu-fallback',
          config: {
            model: modelPath,
            use_mlock: false,
            use_mmap: true,
            n_ctx: 512,
            n_threads: 6,
            n_batch: 128,
            n_gpu_layers: 0,
          },
          usingGpu: false,
        },
      ];
    }

    // GPU offload (n_gpu_layers > 0) on Android uses Vulkan/OpenCL delegates
    // that crash natively (unrecoverable, bypasses JS try/catch) on a subset
    // of chipsets right after load finishes — same failure class as the
    // ONNX NNAPI crash we hit earlier. CPU-only is the safe default here.
    return [
      {
        name: 'android-cpu-balanced',
        config: {
          model: modelPath,
          use_mlock: false,
          use_mmap: true,
          n_ctx: 768,
          n_threads: 5,
          n_batch: 128,
          n_gpu_layers: 0,
        },
        usingGpu: false,
      },
      {
        name: 'android-cpu-safe',
        config: {
          model: modelPath,
          use_mlock: false,
          use_mmap: true,
          n_ctx: 512,
          n_threads: 4,
          n_batch: 64,
          n_gpu_layers: 0,
        },
        usingGpu: false,
      },
    ];
  }

  _normalizeMessages(messages) {
    if (!Array.isArray(messages)) return [];

    return messages
      .map(m => ({
        role: typeof m?.role === 'string' ? m.role : 'user',
        content: typeof m?.content === 'string' ? m.content : '',
      }))
      .filter(m => m.content.trim().length > 0);
  }

  isReady() {
    return this.context !== null;
  }

  isReadyFor(modelPath) {
    return this.context !== null && this.currentModelPath === modelPath;
  }

  /**
   * @param {string} modelPath  full file:// path to the .gguf model
   * @param {function} onStatus ('load') => void
   */
  /**
   * @param {string} modelPath
   * @param {function} onStatus
   * @param {object[]} warmupMessages  exact messages array used in real completions (for KV cache)
   */
  async initialize(modelPath, onStatus, warmupMessages) {
    if (!modelPath) throw new Error('[Llama] No model path provided');
    if (this.isReadyFor(modelPath)) return;

    if (this.context) await this.release();

    if (this.initializing) return this.initializing;

    this.initializing = this._doInit(modelPath, onStatus, warmupMessages).finally(() => {
      this.initializing = null;
    });

    return this.initializing;
  }

  async _doInit(modelPath, onStatus, warmupMessages) {
    onStatus?.('load');
    console.log('[Llama] Loading:', modelPath);
    const t0 = Date.now();

    const attempts = this._buildInitAttempts(modelPath);
    let lastError = null;

    for (const attempt of attempts) {
      try {
        this.context = await initLlama(attempt.config);
        this.usingGpu = attempt.usingGpu;
        console.log('[Llama] Init success:', attempt.name);
        break;
      } catch (err) {
        lastError = err;
        console.warn('[Llama] Init failed:', attempt.name, err?.message);
      }
    }

    if (!this.context) {
      throw lastError ?? new Error('[Llama] Failed to initialize context');
    }

    this.currentModelPath = modelPath;
    console.log('[Llama] Ready in', Date.now() - t0, 'ms');

    onStatus?.('warmup');
    const msgs =
      this._normalizeMessages(warmupMessages) ||
      [{role: 'user', content: 'Xin chào'}];
    try {
      await this.context.completion(
        {
          messages: msgs,
          n_predict: 1,
          temperature: 0.1,
          stop: [...STOP_WORDS],
        },
        () => {},
      );
      console.log('[Llama] Warm-up done');
    } catch (_) {}
  }

  async complete(messages, onToken) {
    if (!this.context) throw new Error('[Llama] Not initialized');

    const promptMessages = this._normalizeMessages(messages);
    if (promptMessages.length === 0) {
      throw new Error('[Llama] Empty prompt messages');
    }

    let streamedAnyToken = false;

    const result = await this.context.completion(
      {
        messages: promptMessages,
        n_predict: this.usingGpu ? 384 : 160,
        temperature: 0.7,
        top_p: 0.9,
        stop: [...STOP_WORDS],
      },
      data => {
        const token = typeof data?.token === 'string' ? data.token : '';
        if (!token) return;
        streamedAnyToken = true;
        if (onToken) onToken(token);
      },
    );

    if (!streamedAnyToken) {
      const fallbackText = typeof result?.text === 'string' ? result.text : '';
      if (fallbackText && onToken) {
        onToken(fallbackText);
      }
    }

    return result;
  }

  async stopCompletion() {
    if (this.context) {
      await this.context.stopCompletion();
    }
  }

  async release() {
    if (this.context) {
      await this.context.release();
      this.context = null;
      this.currentModelPath = null;
      this.usingGpu = false;
    }
  }
}

export const LlamaService = new LlamaServiceClass();
