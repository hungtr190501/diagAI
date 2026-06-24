export interface RawPrediction {
  label: string;
  confidence: number;
}

export interface Prediction {
  label: string;
  originalLabel: string;
  confidence: number;
}

export interface AnalysisResult {
  diagnosis: string;
  originalDiagnosis: string;
  confidence: number;
  predictions: Prediction[];
  originalPredictions: RawPrediction[];
}
