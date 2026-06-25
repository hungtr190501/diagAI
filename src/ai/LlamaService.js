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

    const isIOS = Platform.OS === 'ios';
    const baseConfig = {
      model: modelPath,
      use_mlock: false,
      use_mmap: true,
      n_ctx: 1024,
      n_threads: isIOS ? 6 : 4,
      n_batch: isIOS ? 512 : 128,
      n_gpu_layers: 99, // Metal on iOS; Vulkan on Android if supported
    };

    try {
      this.context = await initLlama(baseConfig);
      this.usingGpu = true;
      console.log('[Llama] GPU init success');
    } catch (gpuErr) {
      if (isIOS) throw gpuErr; // Metal should always work on iOS device
      console.warn('[Llama] GPU unavailable, falling back to CPU:', gpuErr?.message);
      this.context = await initLlama({
        ...baseConfig,
        n_gpu_layers: 0,
        n_threads: 6,   // more threads → faster prefill on big-core Android CPUs
        n_batch: 256,   // larger batch → fewer decode iterations
      });
      this.usingGpu = false;
      console.log('[Llama] CPU mode: threads=6 batch=256');
    }

    this.currentModelPath = modelPath;
    console.log('[Llama] Ready in', Date.now() - t0, 'ms');

    onStatus?.('warmup');
    const msgs = warmupMessages ?? [{role: 'user', content: 'Xin chào'}];
    try {
      await this.context.completion(
        {
          messages: msgs.map(m => ({role: m.role, content: m.content})),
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

    return this.context.completion(
      {
        messages: messages.map(m => ({role: m.role, content: m.content})),
        n_predict: this.usingGpu ? 512 : 200, // cap Android CPU at 200 tokens (matches system prompt)
        temperature: 0.7,
        top_p: 0.9,
        stop: [...STOP_WORDS],
      },
      data => {
        if (onToken) onToken(data.token);
      },
    );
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
