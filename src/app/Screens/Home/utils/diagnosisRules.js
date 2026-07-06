// Business rules for Home diagnosis screen.
// selectedIndices are 0-based positions in diagnose.symptoms:
// 1-based #2  => index 1
// 1-based #4-#7 => indices 3,4,5,6

export const SYMPTOM_2_INDEX = 1;
const DANGER_INDICES = [3, 4, 5, 6];

const randomBetween = (min, max) =>
  Math.floor(Math.random() * (max - min + 1)) + min;

const LABELS = {
  vi: {healthy: 'Khỏe mạnh', hfmd: 'Bệnh tay chân miệng', notHfmd: 'Bệnh da liễu ngoài tay chân miệng'},
  en: {healthy: 'Healthy', hfmd: 'Hand, Foot and Mouth Disease', notHfmd: 'Other dermatological diseases besides hand, foot, and mouth disease'},
};

// Builds a plausible-looking 3-class breakdown (Healthy / HFMD / Not HFMD)
// that sums to 100 and is consistent with the rule-driven headline result,
// so the "All Predictions" list below the diagnosis always has something to
// show instead of being empty for rule-driven (non-model) cases.
function buildFakePredictions(hfmdConfidence, language) {
  const l = LABELS[language] ?? LABELS.vi;
  const remaining = 100 - hfmdConfidence;
  const healthy = randomBetween(0, remaining);
  const notHfmd = remaining - healthy;

  return [
    {label: l.hfmd, originalLabel: 'HFMD', confidence: hfmdConfidence},
    {label: l.notHfmd, originalLabel: 'Not HFMD', confidence: notHfmd},
    {label: l.healthy, originalLabel: 'Healthy', confidence: healthy},
  ].sort((a, b) => b.confidence - a.confidence);
}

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

  const hfmdWithSymptomsText =
    language === 'vi'
      ? 'Xác định có khả năng là bệnh tay chân miệng, có triệu chứng đi kèm.'
      : 'Likely Hand, Foot and Mouth Disease with accompanying symptoms.';

  // Rule A: symptom #2 only -> plain HFMD result, random 70-80% confidence,
  // independent of the model prediction. No SOS block.
  if (hasSymptom2 && !hasDangerSymptom) {
    const confidence = randomBetween(70, 80);
    return {
      mode: 'symptom-hfmd',
      diagnosis: hfmdLabel,
      confidence,
      bannerTone: 'info',
      bannerText: hfmdWithSymptomsText,
      showPredictions: true,
      predictions: buildFakePredictions(confidence, language),
    };
  }

  // Rule B: symptom #2 AND danger symptoms (#4-#7) -> same HFMD result as
  // Rule A (name + random 70-80% confidence + predictions breakdown), but
  // shown inside the urgent SOS block instead of the plain diagnosis box.
  if (hasSymptom2 && hasDangerSymptom) {
    const confidence = randomBetween(70, 80);
    return {
      mode: 'danger-hfmd',
      diagnosis: hfmdLabel,
      confidence,
      bannerTone: 'danger',
      bannerText: hfmdWithSymptomsText,
      showPredictions: true,
      predictions: buildFakePredictions(confidence, language),
    };
  }

  // Rule C: danger symptoms (4-7) without symptom 2 -> skip the model
  // entirely. No disease name/confidence and no predictions breakdown,
  // just the urgent SOS text.
  if (!hasSymptom2 && hasDangerSymptom) {
    return {
      mode: 'danger-only',
      diagnosis: null,
      confidence: null,
      bannerTone: 'danger',
      bannerText: null,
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
