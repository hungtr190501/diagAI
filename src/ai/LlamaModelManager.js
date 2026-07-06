import AsyncStorage from '@react-native-async-storage/async-storage';
import RNFS from 'react-native-fs';

const MODELS_DIR = `${RNFS.DocumentDirectoryPath}/llm_models`;
const SELECTED_KEY = '@llm_selected_model';

// Active download jobs: modelId → jobId
const activeJobs = {};

export const PRESET_MODELS = [
  {
    id: 'qwen3-1.7b-q4km',
    name: 'Trợ lý thông minh',
    description: 'Tiếng Việt tốt, phản hồi chính xác · Khuyên dùng',
    sizeLabel: '~1.1 GB',
    repo: 'PatnaikAshish/Qwen3-1.7B-Instruct-Q4_K_M-GGUF',
    filename: 'qwen3-1.7b-instruct-q4_k_m.gguf',
  },
  // {
  //   id: 'qwen25-1.5b-q4km',
  //   name: 'Qwen2.5 1.5B',
  //   description: 'Cân bằng tốc độ / chất lượng',
  //   sizeLabel: '~1.0 GB',
  //   repo: 'Qwen/Qwen2.5-1.5B-Instruct-GGUF',
  //   filename: 'qwen2.5-1.5b-instruct-q4_k_m.gguf',
  // },
  // {
  //   id: 'qwen25-0.5b-q4km',
  //   name: 'Qwen2.5 0.5B',
  //   description: 'Rất nhẹ, phù hợp máy yếu',
  //   sizeLabel: '~400 MB',
  //   repo: 'Qwen/Qwen2.5-0.5B-Instruct-GGUF',
  //   filename: 'qwen2.5-0.5b-instruct-q4_k_m.gguf',
  // },
];

const hfUrl = (repo, filename) =>
  `https://huggingface.co/${repo}/resolve/main/${filename}?download=true`;

export async function ensureDir() {
  const exists = await RNFS.exists(MODELS_DIR);
  if (!exists) await RNFS.mkdir(MODELS_DIR);
}

export async function getDownloadedModels() {
  await ensureDir();
  const files = await RNFS.readDir(MODELS_DIR);
  return files
    .filter(f => f.name.endsWith('.gguf'))
    .map(f => ({
      filename: f.name,
      path: f.path,
      size: f.size,
      sizeLabel: formatBytes(f.size),
    }));
}

export async function getSelectedModelId() {
  return AsyncStorage.getItem(SELECTED_KEY);
}

export async function setSelectedModel(modelId) {
  return AsyncStorage.setItem(SELECTED_KEY, modelId);
}

export function getModelPath(filename) {
  return `${MODELS_DIR}/${filename}`;
}

export async function isModelDownloaded(filename) {
  return RNFS.exists(getModelPath(filename));
}

/**
 * Download a model from HuggingFace.
 * @param {object} model  - item from PRESET_MODELS or {id, filename, url}
 * @param {function} onProgress  - ({percent, bytesWritten, contentLength}) => void
 * @param {function} onDone  - () => void
 * @param {function} onError - (err) => void
 */
export async function downloadModel(model, onProgress, onDone, onError) {
  await ensureDir();
  const destPath = getModelPath(model.filename);
  const url = model.url ?? hfUrl(model.repo, model.filename);

  const download = RNFS.downloadFile({
    fromUrl: url,
    toFile: destPath,
    background: true,
    discretionary: true,
    cacheable: false,
    progressInterval: 500,
    progressDivider: 1,
    begin: () => {},
    progress: ({contentLength, bytesWritten}) => {
      const percent =
        contentLength > 0
          ? Math.floor((bytesWritten / contentLength) * 100)
          : 0;
      onProgress?.({percent, bytesWritten, contentLength});
    },
  });

  activeJobs[model.id] = download.jobId;

  download.promise
    .then(result => {
      delete activeJobs[model.id];
      if (result.statusCode === 200) {
        onDone?.();
      } else {
        RNFS.unlink(destPath).catch(() => {});
        onError?.(new Error(`HTTP ${result.statusCode}`));
      }
    })
    .catch(err => {
      delete activeJobs[model.id];
      if (err?.message !== 'Download has been aborted') {
        RNFS.unlink(destPath).catch(() => {});
        onError?.(err);
      }
    });

  return download.jobId;
}

export function cancelDownload(modelId) {
  const jobId = activeJobs[modelId];
  if (jobId != null) {
    RNFS.stopDownload(jobId);
    delete activeJobs[modelId];
  }
}

export async function deleteModel(filename) {
  const path = getModelPath(filename);
  const exists = await RNFS.exists(path);
  if (exists) await RNFS.unlink(path);
}

// Clean up any incomplete partial files (e.g. after force-kill during download)
export async function cleanPartialDownloads() {
  await ensureDir();
  const files = await RNFS.readDir(MODELS_DIR);
  const downloading = new Set(Object.values(activeJobs).map(String));
  for (const f of files) {
    if (f.name.endsWith('.gguf') && !downloading.has(f.name)) {
      // Check for suspiciously small files (< 50 MB = incomplete)
      if (f.size < 50 * 1024 * 1024) {
        await RNFS.unlink(f.path).catch(() => {});
      }
    }
  }
}

function formatBytes(bytes) {
  if (bytes >= 1e9) return (bytes / 1e9).toFixed(1) + ' GB';
  if (bytes >= 1e6) return (bytes / 1e6).toFixed(0) + ' MB';
  return (bytes / 1024).toFixed(0) + ' KB';
}
