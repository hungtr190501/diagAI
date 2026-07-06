import React from 'react';
import {Alert, Platform} from 'react-native';
import {AIModelService} from '../../../../ai/AIModelService';
import {preprocessImage} from '../../../../ai/ImagePreprocessor';
import {parseModelOutput} from '../../../../ai/PredictionParser';

export const useImageAnalysis = () => {
  const [analyzing, setAnalyzing] = React.useState(false);
  const [analysisResult, setAnalysisResult] = React.useState(null);
  // modelReady reflects whether the session is loaded (initialized in Splash)
  const [modelReady, setModelReady] = React.useState(AIModelService.isReady());

  React.useEffect(() => {
    if (!AIModelService.isReady()) {
      AIModelService.initialize()
        .then(() => setModelReady(true))
        .catch(console.error);
    }
  }, []);

  const analyzeImage = async (imageData, onSuccess, language = 'vi') => {
    if (!imageData) return;

    setAnalyzing(true);

    try {
      console.log('[Analysis] Step 1: initializing model...');
      await AIModelService.initialize();

      console.log('[Analysis] Step 2: preprocessing image:', imageData.uri);
      const tensor = await preprocessImage(
        imageData.uri,
        AIModelService.inputHeight,
        AIModelService.inputWidth,
      );
      console.log('[Analysis] Step 3: tensor shape:', tensor.dims, 'type:', tensor.type);

      console.log('[Analysis] Step 4: running inference...');
      const outputData = await AIModelService.predict(tensor);
      console.log('[Analysis] Step 5: output length:', outputData.length, 'sample:', Array.from(outputData.slice(0, 4)).map(v => v.toFixed(4)));

      const result = parseModelOutput(outputData, AIModelService.classLabels, language);
      console.log('[Analysis] Result:', result.diagnosis, result.confidence + '%');
      console.log('[Analysis] All predictions:', result.predictions.map(p => p.originalLabel + ':' + p.confidence + '%').join(', '));

      setAnalysisResult(result);

      if (onSuccess) {
        onSuccess(result);
      }
    } catch (error) {
      console.error('[useImageAnalysis] ERROR at step:', error?.message || error);
      console.error('[useImageAnalysis] Stack:', error?.stack);
      Alert.alert(
        language === 'vi' ? 'Lỗi' : 'Error',
        language === 'vi'
          ? 'Không thể phân tích hình ảnh. Vui lòng thử lại.'
          : 'Unable to analyze image. Please try again.',
      );
    } finally {
      setAnalyzing(false);
    }
  };

  const resetAnalysis = () => {
    setAnalysisResult(null);
  };

  return {
    analyzing,
    analysisResult,
    modelReady,
    analyzeImage,
    resetAnalysis,
    setAnalysisResult,
  };
};
