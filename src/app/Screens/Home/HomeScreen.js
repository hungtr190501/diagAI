import {
  StatusBar,
  ScrollView,
  View,
  Text,
  TouchableOpacity,
  ActivityIndicator,
  Linking,
  StyleSheet,
} from 'react-native';
import React from 'react';
import {SafeAreaView, useSafeAreaInsets} from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/Feather';
import {styles} from './styles';
import {RootNavigation} from '../../Common/RootNavigation';
import ImageViewer from '../../Components/ImageViewer';

// Hooks
import {useHistory} from './hooks/useHistory';
import {useImagePicker} from './hooks/useImagePicker';
import {useImageAnalysis} from './hooks/useImageAnalysis';
import {useTranslation} from './hooks/useTranslation';

// Components
import {HomeHeader} from './components/HomeHeader';
import {UploadPhotoSection} from './components/UploadPhotoSection';
import {SymptomChecklist} from './components/SymptomChecklist';
import {AnalysisLoading} from './components/AnalysisLoading';
import {AnalysisResult} from './components/AnalysisResult';
import {HistoryModal} from './components/HistoryModal';
import {getDiagnosisDecision} from './utils/diagnosisRules';

// Open a maps search for nearby clinics / health facilities
const openNearbyPlaces = query => {
  const url = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
    query,
  )}`;
  Linking.openURL(url).catch(() => {});
};

const HomeScreen = ({route}) => {
  const {DongGop} = route?.params?.data || {DongGop: false};
  const [selectedImage, setSelectedImage] = React.useState(null);
  const [selectedSymptoms, setSelectedSymptoms] = React.useState([]);
  const [showHistoryModal, setShowHistoryModal] = React.useState(false);
  const [imageViewerVisible, setImageViewerVisible] = React.useState(false);
  const [viewerImages, setViewerImages] = React.useState([]);
  const [language, setLanguage] = React.useState('vi');

  const {t} = useTranslation(language);

  // Custom hooks
  const {history, addToHistory, clearHistory, deleteHistoryItem} = useHistory();
  const {openCamera, openGallery} = useImagePicker();
  const {
    analyzing,
    analysisResult,
    modelReady,
    analyzeImage,
    resetAnalysis,
    setAnalysisResult,
  } = useImageAnalysis();

  // Combine the chosen symptoms with the model's prediction to decide what
  // is actually shown on the result screen (severity, clinic suggestion...)
  const decision = React.useMemo(
    () =>
      getDiagnosisDecision({
        selectedIndices: selectedSymptoms,
        result: analysisResult,
        language,
      }),
    [selectedSymptoms, analysisResult, language],
  );

  // Open image viewer
  const openImageViewer = imageUri => {
    setViewerImages([{uri: imageUri}]);
    setImageViewerVisible(true);
  };

  // Handle camera - only select the photo, do not analyze yet
  const handleCamera = async () => {
    const image = await openCamera();
    console.log('[HomeScreen] camera picked:', image?.uri);
    if (image?.uri) {
      setSelectedImage(image);
    }
  };

  // Handle gallery - only select the photo, do not analyze yet
  const handleGallery = async () => {
    const image = await openGallery();
    console.log('[HomeScreen] gallery picked:', image?.uri);
    if (image?.uri) {
      setSelectedImage(image);
    }
  };

  // Toggle a symptom on/off by index (language-neutral)
  const toggleSymptom = index => {
    setSelectedSymptoms(prev =>
      prev.includes(index)
        ? prev.filter(item => item !== index)
        : [...prev, index],
    );
  };

  // Handle check result - triggered only when an image has been selected
  const handleCheckResult = async () => {
    if (!selectedImage) {
      return;
    }
    await analyzeImage(
      selectedImage,
      async result => {
        const dec = getDiagnosisDecision({
          selectedIndices: selectedSymptoms,
          result,
          language,
        });
        await addToHistory(selectedImage, result, selectedSymptoms, dec);
      },
      language,
    );
  };

  // "Quay lại" - go back to the selection form, keep the photo & symptoms
  const handleBack = () => {
    resetAnalysis();
  };

  // "Kiểm tra mới" - full reset back to the empty state
  const handleNewCheck = () => {
    setSelectedImage(null);
    setSelectedSymptoms([]);
    resetAnalysis();
  };

  // Handle feedback
  const handleFeedback = async (isAccurate, correctionId) => {
    console.log('Feedback received:', {
      isAccurate,
      correctionId,
      diagnosis: analysisResult?.diagnosis,
      timestamp: new Date().toISOString(),
    });
  };

  // View history item — restore saved state directly, no re-analysis
  const viewHistoryItem = item => {
    setSelectedImage(item.image);
    setSelectedSymptoms(item.symptoms || []);
    setAnalysisResult(item.result);
    setShowHistoryModal(false);
  };

  // Change language
  const changeLanguage = newLanguage => {
    setLanguage(newLanguage);

    if (analysisResult && selectedImage) {
      analyzeImage(
        selectedImage,
        () => {
          // Just re-translate, don't save to history again
        },
        newLanguage,
      );
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={['']}>
      <View
        style={{height: useSafeAreaInsets().top, backgroundColor: '#fff'}}
      />
      <StatusBar barStyle="dark-content" backgroundColor="#fff" />

      <HomeHeader
        historyCount={history.length}
        onHistoryPress={() => setShowHistoryModal(true)}
        onNotificationPress={() => RootNavigation.navigate('Notification')}
        language={language}
        onLanguagePress={changeLanguage}
      />

      {/* Subtle banner while ONNX model loads in background */}
      {!modelReady && (
        <View style={homeScreenStyles.modelLoadingBanner}>
          <ActivityIndicator
            size="small"
            color="#fff"
            style={{marginRight: 8}}
          />
          <View>
            <Text style={homeScreenStyles.modelLoadingText}>
              {language === 'vi'
                ? 'Đang tải mô hình AI...'
                : 'Loading AI model...'}
            </Text>
            <Text style={homeScreenStyles.modelLoadingSubtext}>
              {language === 'vi'
                ? 'Chạy hoàn toàn trên thiết bị · Không dùng mạng · Offline'
                : 'Runs on-device · No internet · Offline'}
            </Text>
          </View>
        </View>
      )}

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.contentContainer}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled">
        {/* Selection form - shown while there is no result yet */}
        {!analyzing && !analysisResult && (
          <>
            <View style={styles.diagSectionBlock}>
              <View style={homeScreenStyles.sectionTitleRow}>
                <Icon
                  name="camera"
                  size={16}
                  color="#216f67"
                  style={homeScreenStyles.sectionTitleIcon}
                />
                <Text
                  style={[
                    styles.diagSectionTitle,
                    homeScreenStyles.sectionTitleText,
                  ]}>
                  {t.diagnose.photoTitle}
                </Text>
              </View>
              <Text style={styles.diagSectionNote}>{t.diagnose.photoNote}</Text>
              <UploadPhotoSection
                imageUri={selectedImage?.uri}
                onCamera={handleCamera}
                onGallery={handleGallery}
                onImagePress={() =>
                  selectedImage && openImageViewer(selectedImage.uri)
                }
                language={language}
              />
            </View>

            <View style={styles.diagSectionBlock}>
              <View style={homeScreenStyles.sectionTitleRow}>
                <Icon
                  name="list"
                  size={16}
                  color="#216f67"
                  style={homeScreenStyles.sectionTitleIcon}
                />
                <Text
                  style={[
                    styles.diagSectionTitle,
                    homeScreenStyles.sectionTitleText,
                  ]}>
                  {t.diagnose.symptomTitle}
                </Text>
              </View>
              <SymptomChecklist
                symptoms={t.diagnose.symptoms}
                selected={selectedSymptoms}
                onToggle={toggleSymptom}
              />
            </View>

            <TouchableOpacity
              style={[
                styles.checkResultButton,
                selectedImage
                  ? styles.checkResultButtonActive
                  : styles.checkResultButtonDisabled,
              ]}
              activeOpacity={selectedImage ? 0.8 : 1}
              disabled={!selectedImage}
              onPress={handleCheckResult}>
              <Text style={styles.checkResultButtonText}>
                {t.diagnose.checkButton}
              </Text>
            </TouchableOpacity>
          </>
        )}

        {/* Analysis Loading */}
        {analyzing && (
          <AnalysisLoading language={language} modelReady={modelReady} />
        )}

        {/* Analysis Result */}
        {analysisResult && selectedImage && (
          <AnalysisResult
            imageUri={selectedImage.uri}
            result={analysisResult}
            symptoms={selectedSymptoms}
            decision={decision}
            onBack={handleBack}
            onReset={handleNewCheck}
            onShare={() => {}}
            onImagePress={() => openImageViewer(selectedImage.uri)}
            onFeedback={handleFeedback}
            showFeedback={DongGop === true}
            language={language}
          />
        )}
      </ScrollView>

      {/* History Modal */}
      <HistoryModal
        visible={showHistoryModal}
        onClose={() => setShowHistoryModal(false)}
        history={history}
        onClearAll={clearHistory}
        onViewItem={viewHistoryItem}
        onDeleteItem={deleteHistoryItem}
        onImagePress={openImageViewer}
        language={language}
      />

      {/* Image Viewer */}
      <ImageViewer
        visible={imageViewerVisible}
        images={viewerImages}
        index={0}
        onRequestClose={() => setImageViewerVisible(false)}
      />
    </SafeAreaView>
  );
};

export default HomeScreen;

const homeScreenStyles = StyleSheet.create({
  sectionTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 6,
  },
  sectionTitleIcon: {},
  sectionTitleIcon: {
    marginRight: 6,
    marginTop: 0,
    alignSelf: 'center',
  },
  sectionTitleText: {
    marginBottom: 0,
  },
  modelLoadingBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1565C0',
    paddingVertical: 6,
    paddingHorizontal: 14,
  },
  modelLoadingText: {
    color: '#fff',
    fontSize: 13,
    fontWeight: '500',
  },
  modelLoadingSubtext: {
    color: 'rgba(255,255,255,0.75)',
    fontSize: 11,
    marginTop: 1,
  },
});
