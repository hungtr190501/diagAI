import {initLlama} from 'llama.rn';
import RNFS from 'react-native-fs';
import {Platform} from 'react-native';

const MODEL_FILENAME = 'qwen3-1.7b-instruct-q4_k_m.gguf';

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
  }

  isReady() {
    return this.context !== null;
  }

  async initialize(onStatus) {
    if (this.context) return;
    if (this.initializing) return this.initializing;

    this.initializing = this._doInit(onStatus).finally(() => {
      this.initializing = null;
    });

    return this.initializing;
  }

  async _doInit(onStatus) {
    onStatus?.('copy');
    const modelPath = await this._ensureModelFile();

    onStatus?.('load');
    console.log('[Llama] Loading context:', modelPath);
    const t0 = Date.now();

    this.context = await initLlama({
      model: modelPath,
      use_mlock: false,
      use_mmap: true,
      n_ctx: 1024,
      n_threads: 4,
      n_batch: 128,
    });

    console.log('[Llama] Ready in', Date.now() - t0, 'ms');
  }

  async _ensureModelFile() {
    if (Platform.OS === 'ios') {
      return `file://${RNFS.MainBundlePath}/${MODEL_FILENAME}`;
    }

    const destPath = `${RNFS.DocumentDirectoryPath}/${MODEL_FILENAME}`;
    const exists = await RNFS.exists(destPath);

    if (!exists) {
      console.log('[Llama] Copying model from assets...');
      await RNFS.copyFileAssets(MODEL_FILENAME, destPath);
      console.log('[Llama] Copy done');
    } else {
      console.log('[Llama] Model cached:', destPath);
    }

    return `file://${destPath}`;
  }

  async complete(messages, onToken) {
    if (!this.context) throw new Error('[Llama] Not initialized');

    return this.context.completion(
      {
        messages,
        n_predict: 512,
        temperature: 0.7,
        top_p: 0.9,
        stop: STOP_WORDS,
        chat_template_kwargs: {enable_thinking: 'false'},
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
    }
  }
}

export const LlamaService = new LlamaServiceClass();
