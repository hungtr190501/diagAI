import React from 'react';
import {View, Text, TouchableOpacity, Image} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import {styles} from '../styles';
import {useTranslation} from '../hooks/useTranslation';

export const UploadPhotoSection = ({
  imageUri,
  onCamera,
  onGallery,
  onImagePress,
  language = 'vi',
}) => {
  const {t} = useTranslation(language);

  if (imageUri) {
    console.log('[UploadPhotoSection] imageUri:', imageUri);
    return (
      <View style={styles.imagePreviewWrap}>
        <TouchableOpacity activeOpacity={0.9} onPress={onImagePress}>
          <Image
            key={imageUri}
            source={{uri: imageUri}}
            style={styles.imagePreviewPhoto}
            resizeMode="cover"
            onError={e =>
              console.warn(
                '[UploadPhotoSection] failed to load image:',
                imageUri,
                e?.nativeEvent?.error,
              )
            }
          />
        </TouchableOpacity>
        <TouchableOpacity style={styles.retakeButton} onPress={onGallery}>
          <Icon name="refresh" size={16} color="#546174" />
          <Text style={styles.retakeButtonText}>{t.diagnose.retake}</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={styles.uploadBox}>
      <View style={styles.uploadIconWrapper}>
        <Icon name="cloud-upload-outline" size={30} color="#2f6fb5" />
      </View>
      <Text style={styles.uploadTitle}>{t.diagnose.uploadTitle}</Text>
      <Text style={styles.uploadSubtitle}>{t.diagnose.uploadSubtitle}</Text>
      <View style={styles.uploadButtonsRow}>
        <TouchableOpacity style={styles.uploadButton} onPress={onCamera}>
          <Icon name="camera-outline" size={18} color="#2f6fb5" />
          <Text style={styles.uploadButtonText}>{t.diagnose.cameraBtn}</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.uploadButton} onPress={onGallery}>
          <Icon name="image-multiple-outline" size={18} color="#2f6fb5" />
          <Text style={styles.uploadButtonText}>{t.diagnose.galleryBtn}</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
};
