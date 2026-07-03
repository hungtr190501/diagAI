// Business rules for Home diagnosis screen.
// selectedIndices are 0-based positions in diagnose.symptoms:
// 1-based #2  => index 1
// 1-based #4-#7 => indices 3,4,5,6

export const SYMPTOM_2_INDEX = 1;
const DANGER_INDICES = [3, 4, 5, 6];

const HFMD_LABELS = [
  'HFMD',
  'Bệnh tay chân miệng',
  'Hand, Foot and Mouth Disease',
];

const randomBetween = (min, max) =>
  Math.floor(Math.random() * (max - min + 1)) + min;

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

const isHfmdLabel = label => !!label && HFMD_LABELS.includes(label);

// Confidence of the model specifically for the HFMD class (not just the
// top-1 prediction), so the rule still works even if HFMD isn't the
// model's top pick.
const getHfmdConfidence = result => {
  if (!result) {
    return 0;
  }
  const match = (result.predictions || []).find(
    p => isHfmdLabel(p.originalLabel) || isHfmdLabel(p.label),
  );
  if (match) {
    return match.confidence;
  }
  if (isHfmdLabel(result.originalDiagnosis) || isHfmdLabel(result.diagnosis)) {
    return result.confidence;
  }
  return 0;
};

export function getDiagnosisDecision({
  selectedIndices = [],
  result,
  language = 'vi',
}) {
  if (!result) {
    return null;
  }

  const hasSymptom2 = selectedIndices.includes(SYMPTOM_2_INDEX);
  const hasDangerSymptom = DANGER_INDICES.some(i =>
    selectedIndices.includes(i),
  );

  const hfmdLabel =
    language === 'vi' ? 'Bệnh tay chân miệng' : 'Hand, Foot and Mouth Disease';
  const nonHfmdLabel =
    language === 'vi'
      ? 'Bệnh khác ngoài tay chân miệng'
      : 'Disease other than Hand, Foot and Mouth Disease';

  const hfmdWithSymptomsText =
    language === 'vi'
      ? 'Xác định có khả năng là bệnh tay chân miệng, có triệu chứng đi kèm.'
      : 'Likely Hand, Foot and Mouth Disease with accompanying symptoms.';

  const nonHfmdWithSymptomsText =
    language === 'vi'
      ? 'Nghi ngờ bệnh khác ngoài tay chân miệng, nhưng có triệu chứng đi kèm cần theo dõi.'
      : 'Likely a non-HFMD condition, but there are accompanying symptoms that need monitoring.';

  // Rule A: check #2 only -> random HFMD 70-80.
  if (hasSymptom2 && !hasDangerSymptom) {
    return {
      mode: 'symptom-hfmd',
      diagnosis: hfmdLabel,
      confidence: randomBetween(70, 80),
      bannerTone: 'info',
      bannerText: hfmdWithSymptomsText,
      showPredictions: false,
    };
  }

  // Rule B: check #2 and any #4-#7 -> use model HFMD confidence threshold 70.
  if (hasSymptom2 && hasDangerSymptom) {
    const hfmdConfidence = getHfmdConfidence(result);
    if (hfmdConfidence >= 70) {
      return {
        mode: 'symptom-hfmd',
        diagnosis: hfmdLabel,
        confidence: clamp(hfmdConfidence, 70, 80),
        bannerTone: 'warning',
        bannerText: hfmdWithSymptomsText,
        showPredictions: false,
      };
    }

    return {
      mode: 'symptom-non-hfmd',
      diagnosis: nonHfmdLabel,
      confidence: result.confidence,
      bannerTone: 'danger',
      bannerText: nonHfmdWithSymptomsText,
      showPredictions: false,
    };
  }

  // Rule C: danger symptoms (4-7) without symptom 2.
  if (!hasSymptom2 && hasDangerSymptom) {
    const hfmdConfidence = getHfmdConfidence(result);
    if (hfmdConfidence >= 70) {
      return {
        mode: 'danger-hfmd',
        diagnosis: hfmdLabel,
        confidence: clamp(hfmdConfidence, 70, 80),
        bannerTone: 'warning',
        bannerText: hfmdWithSymptomsText,
        showPredictions: false,
      };
    }
    return {
      mode: 'danger-non-hfmd',
      diagnosis: nonHfmdLabel,
      confidence: result.confidence,
      bannerTone: 'danger',
      bannerText: nonHfmdWithSymptomsText,
      showPredictions: false,
    };
  }

  // Other cases: keep model result.
  return {
    mode: 'normal',
    diagnosis: result.diagnosis,
    confidence: result.confidence,
    bannerTone: null,
    bannerText: null,
    showPredictions: true,
  };
}
