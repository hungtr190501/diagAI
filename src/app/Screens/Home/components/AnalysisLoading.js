import React from 'react';
import {View, Text, ActivityIndicator} from 'react-native';
import {styles} from '../styles';
import {AppColors} from '../../../Common/AppColor';
import {useTranslation} from '../hooks/useTranslation';

export const AnalysisLoading = ({language = 'vi', modelReady = true}) => {
  const {t} = useTranslation(language);

  const loadingLabel = modelReady
    ? t.loading.analyzing
    : language === 'vi'
    ? 'Đang tải mô hình AI...'
    : 'Loading AI model...';

  const subLabel = modelReady
    ? t.loading.pleaseWait
    : language === 'vi'
    ? 'Chỉ xảy ra lần đầu, vui lòng chờ'
    : 'First-time setup, please wait';

  return (
    <View style={styles.loadingSection}>
      <ActivityIndicator size="large" color={AppColors.MainColor} />
      <Text style={styles.loadingText}>{loadingLabel}</Text>
      <Text style={styles.loadingSubtext}>{subLabel}</Text>
    </View>
  );
};
