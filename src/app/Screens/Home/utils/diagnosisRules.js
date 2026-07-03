// Business rules that combine the symptoms the user selected with the AI
// model's own prediction to decide what should actually be shown on the
// result screen.
//
// selectedIndices: 0-based positions in diagnose.symptoms (locales.json)
//   0 – Sốt >38.5°C
//   1 – Hồng ban / bóng nước (RASH_BLISTER_INDEX)      <- đặc trưng
//   2 – Ăn kém / chảy nước miếng
//   3 – Sốt cao khó hạ, lừ đừ                          <- nguy hiểm
//   4 – Giật mình, hốt hoảng                           <- nguy hiểm
//   5 – Run chi, đi loạng choạng, nôn nhiều            <- nguy hiểm
//   6 – Co giật, khó thở, tím tái                      <- nguy hiểm
//
// Rules:
// - Index 1 (hồng ban/bóng nước) được chọn
//     → mode 'clinic': TCM random 70-80%, bỏ qua kết quả model.
// - Index 3-6 (nguy hiểm) được chọn + HFMD confidence model >= 70%
//     → mode 'severe': TCM nặng, banner cảnh báo liên hệ y tế gấp.
// - Index 3-6 + HFMD confidence model < 70%
//     → mode 'danger-warning': theo kết quả model, thêm banner cảnh báo.
// - Không có index nào trên
//     → mode 'normal': hiện kết quả model bình thường.

export const RASH_BLISTER_INDEX = 1;
const DANGER_INDICES = [3, 4, 5, 6];

const HFMD_LABELS = [
  'HFMD',
  'Bệnh tay chân miệng',
  'Hand, Foot and Mouth Disease',
];

const randomBetween = (min, max) =>
  Math.floor(Math.random() * (max - min + 1)) + min;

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

  const hasRashBlister = selectedIndices.includes(RASH_BLISTER_INDEX);
  const hasDangerSymptom = DANGER_INDICES.some(i =>
    selectedIndices.includes(i),
  );

  const hfmdLabel =
    language === 'vi' ? 'Bệnh tay chân miệng' : 'Hand, Foot and Mouth Disease';
  const severeLabel =
    language === 'vi'
      ? 'Bệnh tay chân miệng (mức độ nặng)'
      : 'Hand, Foot and Mouth Disease (severe)';

  // Rule 1: Rash / blisters selected -> confident HFMD, skip the model.
  if (hasRashBlister) {
    return {
      mode: 'clinic',
      diagnosis: hfmdLabel,
      confidence: randomBetween(70, 80),
      showPredictions: false,
    };
  }

  // Rule 2 & 3: Danger symptoms selected -> depends on the model's HFMD confidence.
  if (hasDangerSymptom) {
    const hfmdConfidence = getHfmdConfidence(result);
    if (hfmdConfidence >= 70) {
      return {
        mode: 'severe',
        diagnosis: severeLabel,
        confidence: hfmdConfidence,
        showPredictions: true,
      };
    }
    return {
      mode: 'danger-warning',
      diagnosis: result.diagnosis,
      confidence: result.confidence,
      showPredictions: true,
    };
  }

  // Rule 4: Only mild symptoms (or none) -> plain model result.
  return {
    mode: 'normal',
    diagnosis: result.diagnosis,
    confidence: result.confidence,
    showPredictions: true,
  };
}
