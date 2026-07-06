import {InferenceSession, Tensor} from 'onnxruntime-react-native';
import RNFS from 'react-native-fs';
import {Platform} from 'react-native';

const MODEL_FILENAME = 'model.onnx';
const LABELS_FILENAME = 'labels.json';
const DEFAULT_INPUT_HEIGHT = 224;
const DEFAULT_INPUT_WIDTH = 224;

class AIModelServiceClass {
  private session: InferenceSession | null = null;
  private initializing: Promise<void> | null = null;

  inputName = 'input';
  outputName = 'output';
  inputHeight = DEFAULT_INPUT_HEIGHT;
  inputWidth = DEFAULT_INPUT_WIDTH;
  classLabels: string[] = [];

  async initialize(): Promise<void> {
    if (this.session) return;
    if (this.initializing) return this.initializing;

    this.initializing = (async () => {
      const [modelPath] = await Promise.all([
        this.resolveAsset(MODEL_FILENAME),
        this.loadLabels(),
      ]);

      console.log('[AIModel] Loading:', modelPath);
      const t0 = Date.now();
      this.session = await InferenceSession.create(modelPath, {
        executionProviders: ['cpu'],
        interOpNumThreads: 2,
        intraOpNumThreads: 2,
      });
      console.log('[AIModel] Using CPU (2 threads)');

      this.inputName = this.session.inputNames[0];
      this.outputName = this.session.outputNames[0];

      console.log('[AIModel] Ready in', Date.now() - t0, 'ms');
      console.log('[AIModel] input:', this.inputName, '| output:', this.outputName);
      console.log('[AIModel] classes:', this.classLabels);
    })();

    return this.initializing;
  }

  private async loadLabels(): Promise<void> {
    try {
      const destPath = `${RNFS.DocumentDirectoryPath}/${LABELS_FILENAME}`;
      const exists = await RNFS.exists(destPath);
      if (!exists) {
        if (Platform.OS === 'android') {
          await RNFS.copyFileAssets(LABELS_FILENAME, destPath);
        } else {
          await RNFS.copyFile(`${RNFS.MainBundlePath}/${LABELS_FILENAME}`, destPath);
        }
      }
      const json = await RNFS.readFile(destPath, 'utf8');
      this.classLabels = JSON.parse(json);
      console.log('[AIModel] Loaded', this.classLabels.length, 'labels from', LABELS_FILENAME);
    } catch (e) {
      console.log('[AIModel] labels.json not found, will use Class_N fallback');
      this.classLabels = [];
    }
  }

  private async resolveAsset(filename: string): Promise<string> {
    const destPath = `${RNFS.DocumentDirectoryPath}/${filename}`;
    const exists = await RNFS.exists(destPath);
    if (exists) return destPath;

    console.log('[AIModel] Copying', filename, '(first run)…');
    if (Platform.OS === 'android') {
      await RNFS.copyFileAssets(filename, destPath);
    } else {
      await RNFS.copyFile(`${RNFS.MainBundlePath}/${filename}`, destPath);
    }
    console.log('[AIModel] Copy done:', filename);
    return destPath;
  }

  async predict(tensor: Tensor): Promise<Float32Array> {
    if (!this.session) throw new Error('[AIModel] Not initialized.');

    const feeds: Record<string, Tensor> = {[this.inputName]: tensor};
    const t0 = Date.now();
    const results = await this.session.run(feeds);
    console.log('[AIModel] Inference:', Date.now() - t0, 'ms');

    const output = results[this.outputName];
    return output.data as Float32Array;
  }

  async release(): Promise<void> {
    if (this.session) {
      await this.session.release();
      this.session = null;
      this.initializing = null;
    }
  }

  isReady(): boolean {
    return this.session !== null;
  }
}

export const AIModelService = new AIModelServiceClass();
