import React from 'react';
import {View, Text, TouchableOpacity, Image, StyleSheet} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import Toast from 'react-native-toast-message';
import {styles} from '../styles';
import {AppColors} from '../../../Common/AppColor';
import {useTranslation} from '../hooks/useTranslation';

export const AnalysisResult = ({
  imageUri,
  result,
  symptoms = [],
  decision = null,
  onReset,
  onBack,
  onShare,
  onImagePress,
  onFeedback,
  showFeedback = false,
  language = 'vi',
}) => {
  const {t} = useTranslation(language);
  const [feedbackGiven, setFeedbackGiven] = React.useState(false);
  const [selectedFeedback, setSelectedFeedback] = React.useState(null);
  const [selectedCorrection, setSelectedCorrection] = React.useState(null);

  // Safety check to prevent null reference errors
  if (!imageUri || !result) {
    return null;
  }

  // The displayed diagnosis/confidence can be overridden by the symptom +
  // model decision rules (see utils/diagnosisRules.js).
  const displayDiagnosis = decision?.diagnosis ?? result.diagnosis;
  const displayConfidence = decision?.confidence ?? result.confidence;
  const showPredictions = decision?.showPredictions !== false;
  const mode = decision?.mode || 'normal';

  const correctionOptions = [
    {id: 'hand_foot_mouth', label: t.result.correctionHandFootMouth},
    {id: 'skin_disease', label: t.result.correctionSkinDisease},
    {id: 'healthy', label: t.result.correctionHealthy},
  ];

  const handleFeedback = isAccurate => {
    setSelectedFeedback(isAccurate);
    if (isAccurate) {
      setFeedbackGiven(true);
      if (onFeedback) {
        onFeedback(isAccurate, null);
      }
    } else {
      // Don't mark as given yet, wait for correction selection and submit
      setSelectedCorrection(null);
    }
  };

  const handleCorrectionSelect = correctionId => {
    setSelectedCorrection(correctionId);
  };

  const handleSubmitCorrection = () => {
    if (selectedCorrection) {
      // Mark feedback as given first to update UI immediately
      setFeedbackGiven(true);

      // Save to storage and call callback
      if (onFeedback) {
        onFeedback(false, selectedCorrection);
      }

      // Show toast message
      Toast.show({
        type: 'success',
        text1: t.result.feedbackToastTitle,
        text2: t.result.feedbackToastDesc,
        position: 'top',
        visibilityTime: 2500,
        topOffset: 60,
      });

      // Reset states and call onReset after toast finishes
      setTimeout(() => {
        // Call reset to go back to initial state
        if (onReset) {
          onReset();
        }
      }, 2600);
    }
  };

  return (
    <View style={styles.resultSection}>
      <View style={styles.resultCard}>
        <View style={styles.resultImageContainer}>
          <TouchableOpacity onPress={onImagePress}>
            <Image
              source={{uri: imageUri}}
              style={styles.resultImage}
              resizeMode="cover"
            />
          </TouchableOpacity>
        </View>

        {symptoms && symptoms.length > 0 && (
          <View style={styles.predictionsContainer}>
            <Text style={styles.predictionsLabel}>{t.diagnose.Symptoms}</Text>
            {symptoms.map((s, index) => (
              <View key={index} style={styles.predictionItem}>
                <Text style={styles.predictionLabel}>
                  {t.diagnose.symptoms[s] ?? s}
                </Text>
              </View>
            ))}
          </View>
        )}

        {mode === 'normal' ? (
          <View style={styles.diagnosisContainer}>
            <Text style={styles.diagnosisLabel}>{t.result.diagnosis}</Text>
            <Text style={styles.diagnosisText}>{displayDiagnosis}</Text>
            <View style={styles.confidenceContainer}>
              <Text style={styles.confidenceLabel}>{t.result.confidence}</Text>
              <Text style={styles.confidenceValue}>{displayConfidence}%</Text>
            </View>
          </View>
        ) : (
          <View
            style={[
              sosStyles.block,
              mode === 'severe'
                ? sosStyles.blockSevere
                : sosStyles.blockWarning,
              {marginBottom: 16},
            ]}>
            <View style={sosStyles.iconWrap}>
              <Image
                source={{
                  uri: 'https://icons.iconarchive.com/icons/microsoft/fluentui-emoji-mono/512/Sos-Button-icon.png',
                }}
                style={{width: 30, height: 30, tintColor: '#fff'}}
              />
            </View>
            <View style={sosStyles.textWrap}>
              <Text style={sosStyles.diagLabel}>
                {['symptom-non-hfmd', 'danger-non-hfmd'].includes(mode)
                  ? t.result.sosDiagOther
                  : t.result.correctionHandFootMouth}
              </Text>
              <Text style={sosStyles.text}>{t.result.sosText}</Text>
            </View>
          </View>
        )}

        {/* Severe HFMD: urgent banner */}
        {mode === 'severe' && (
          <View style={styles.severeBanner}>
            <Icon name="alert-octagon" size={20} color="#C62828" />
            <Text style={styles.severeBannerText}>{t.result.severeBanner}</Text>
          </View>
        )}

        {/* Danger symptoms but model confidence below threshold */}
        {mode === 'danger-warning' && (
          <View style={styles.warningBanner}>
            <Icon name="alert" size={20} color="#E65100" />
            <Text style={styles.warningBannerText}>
              {t.result.warningBanner}
            </Text>
          </View>
        )}

        {/* Rash/blisters: confident HFMD */}
        {mode === 'clinic' && (
          <View style={styles.clinicBanner}>
            <Icon name="hand-back-right-outline" size={20} color="#1565C0" />
            <Text style={styles.clinicBannerText}>{t.result.clinicBanner}</Text>
          </View>
        )}

        {/* All Predictions */}
        {showPredictions &&
          result.predictions &&
          result.predictions.length > 0 && (
            <View style={styles.predictionsContainer}>
              <Text style={styles.predictionsLabel}>
                {t.result.predictions}
              </Text>
              {result.predictions.map((pred, index) => (
                <View key={index} style={styles.predictionItem}>
                  <Text style={styles.predictionLabel}>{pred.label}</Text>
                  <Text style={styles.predictionConfidence}>
                    {pred.confidence}%
                  </Text>
                </View>
              ))}
            </View>
          )}
        {showFeedback && (
          <View style={styles.feedbackContainer}>
            <View style={styles.feedbackHeader}>
              <View style={styles.feedbackIconWrapper}>
                <Icon
                  name="comment-question-outline"
                  size={20}
                  color="#1565C0"
                />
              </View>
              <Text style={styles.feedbackQuestion}>
                {t.result.feedbackQuestion}
              </Text>
            </View>
            <View style={styles.feedbackButtons}>
              <TouchableOpacity
                style={[
                  styles.feedbackButton,
                  selectedFeedback === false &&
                    styles.feedbackButtonSelectedNegative,
                  feedbackGiven &&
                    selectedFeedback !== false &&
                    styles.feedbackButtonDisabled,
                ]}
                onPress={() => handleFeedback(false)}
                disabled={feedbackGiven}>
                <Icon
                  name={
                    selectedFeedback === false
                      ? 'close-circle'
                      : 'close-circle-outline'
                  }
                  size={24}
                  color={
                    selectedFeedback === false
                      ? '#F44336'
                      : feedbackGiven
                      ? '#ccc'
                      : '#F44336'
                  }
                />
                <Text
                  style={[
                    styles.feedbackButtonText,
                    selectedFeedback === false &&
                      styles.feedbackButtonTextSelectedNegative,
                    feedbackGiven &&
                      selectedFeedback !== false &&
                      styles.feedbackButtonTextDisabled,
                  ]}>
                  {t.result.notAccurate}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.feedbackButton,
                  selectedFeedback === true && styles.feedbackButtonSelected,
                  feedbackGiven &&
                    selectedFeedback !== true &&
                    styles.feedbackButtonDisabled,
                ]}
                onPress={() => handleFeedback(true)}
                disabled={feedbackGiven}>
                <Icon
                  name={
                    selectedFeedback === true
                      ? 'check-circle'
                      : 'check-circle-outline'
                  }
                  size={24}
                  color={
                    selectedFeedback === true
                      ? '#4CAF50'
                      : feedbackGiven
                      ? '#ccc'
                      : '#4CAF50'
                  }
                />
                <Text
                  style={[
                    styles.feedbackButtonText,
                    selectedFeedback === true &&
                      styles.feedbackButtonTextSelected,
                    feedbackGiven &&
                      selectedFeedback !== true &&
                      styles.feedbackButtonTextDisabled,
                  ]}>
                  {t.result.accurate}
                </Text>
              </TouchableOpacity>
            </View>

            {/* Correction Options - Show when "Not Accurate" is selected */}
            {selectedFeedback === false && !feedbackGiven && (
              <View style={styles.correctionContainer}>
                <Text style={styles.correctionTitle}>
                  {t.result.correctionTitle}
                </Text>
                {correctionOptions.map(option => (
                  <TouchableOpacity
                    key={option.id}
                    style={styles.correctionOption}
                    onPress={() => handleCorrectionSelect(option.id)}>
                    <Icon
                      name={
                        selectedCorrection === option.id
                          ? 'checkbox-marked'
                          : 'checkbox-blank-outline'
                      }
                      size={24}
                      color={
                        selectedCorrection === option.id ? '#1565C0' : '#999'
                      }
                    />
                    <Text
                      style={[
                        styles.correctionLabel,
                        selectedCorrection === option.id &&
                          styles.correctionLabelSelected,
                      ]}>
                      {option.label}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            )}

            {feedbackGiven && (
              <View style={styles.feedbackThankYouContainer}>
                <Icon name="check-circle" size={18} color="#4CAF50" />
                <Text style={styles.feedbackThankYou}>
                  {t.result.feedbackThankYou}
                </Text>
              </View>
            )}
          </View>
        )}
      </View>

      <View style={styles.backNewRow}>
        <TouchableOpacity style={styles.backButton} onPress={onBack || onReset}>
          <Icon name="arrow-left" size={20} color="#666" />
          <Text style={styles.backButtonText}>{t.diagnose.back}</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.newCheckButton} onPress={onReset}>
          <Icon name="refresh" size={20} color="#fff" />
          <Text style={styles.newCheckButtonText}>{t.result.newCheck}</Text>
        </TouchableOpacity>
      </View>

      {/* Submit Button - Only show when "Not Accurate" is selected and correction is chosen */}
      {selectedFeedback === false && !feedbackGiven && selectedCorrection && (
        <TouchableOpacity
          style={[styles.submitButton, {marginBottom: 16}]}
          onPress={handleSubmitCorrection}>
          <Icon name="send" size={20} color="#fff" />
          <Text style={styles.submitButtonText}>{t.result.submit}</Text>
        </TouchableOpacity>
      )}

      <View style={styles.disclaimerContainer}>
        <Icon name="information" size={20} color="#FF9800" />
        <Text style={styles.disclaimerText}>{t.result.disclaimer}</Text>
      </View>
    </View>
  );
};

const sosStyles = StyleSheet.create({
  block: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 14,
    padding: 16,
    gap: 12,
    marginTop: 2,
  },
  blockSevere: {backgroundColor: '#C62828'},
  blockWarning: {backgroundColor: '#E65100'},
  iconWrap: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: 'rgba(255,255,255,0.2)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  textWrap: {flex: 1},
  diagLabel: {fontSize: 16, fontWeight: '800', color: '#fff', marginBottom: 4},
  text: {fontSize: 13, color: 'rgba(255,255,255,0.9)', lineHeight: 18},
});
