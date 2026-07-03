import {AnalysisResult, Prediction, RawPrediction} from '../types/Prediction';
import diseaseTranslations from '../app/Screens/Home/diseaseTranslations.json';

function softmax(arr: Float32Array): Float32Array {
  const values = Array.from(arr);
  if (values.some(v => !isFinite(v))) {
    console.warn('[PredictionParser] NaN/Inf in model output — returning uniform distribution');
    return new Float32Array(values.length).fill(1 / values.length);
  }
  const max = Math.max(...values);
  const exps = values.map(x => Math.exp(x - max));
  const sum = exps.reduce((a, b) => a + b, 0);
  return new Float32Array(exps.map(x => x / sum));
}

export function parseModelOutput(
  outputData: Float32Array,
  classLabels: string[],
  language: string = 'vi',
): AnalysisResult {
  const probs = softmax(outputData);
  const translations = diseaseTranslations as Record<string, Record<string, string>>;

  const rawPredictions: RawPrediction[] = Array.from(probs).map((prob, i) => ({
    label: classLabels[i] ?? `Class_${i}`,
    confidence: prob,
  }));

  rawPredictions.sort((a, b) => b.confidence - a.confidence);

  const top = rawPredictions[0];

  const predictions: Prediction[] = rawPredictions.map(p => ({
    label: translations[p.label]?.[language] ?? p.label,
    originalLabel: p.label,
    confidence: Math.round(p.confidence * 100),
  }));

  return {
    diagnosis: translations[top.label]?.[language] ?? top.label,
    originalDiagnosis: top.label,
    confidence: Math.round(top.confidence * 100),
    predictions,
    originalPredictions: rawPredictions.map(p => ({
      label: p.label,
      confidence: Math.round(p.confidence * 100),
    })),
  };
}
