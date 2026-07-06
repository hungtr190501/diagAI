import {StyleSheet, View, ImageBackground, Animated} from 'react-native';
import React, {useEffect, useRef} from 'react';
import {MAX_W} from '../../Common/GlobalStyles';
import {AIModelService} from '../../../ai/AIModelService';

const MIN_SPLASH_MS = 1500;

const Splash = ({setVisible}) => {
  const progress = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    // Preload ONNX during splash on both platforms. The native loadModel/run now
    // run on a background thread (see onnxruntime patch), so createSession() no
    // longer blocks the UI — the model warms up while the user browses.
    AIModelService.initialize().catch(console.error);

    // Animate progress bar for visual feedback
    Animated.timing(progress, {
      toValue: 1,
      duration: MIN_SPLASH_MS - 100,
      useNativeDriver: false,
    }).start();

    const timer = setTimeout(() => setVisible(true), MIN_SPLASH_MS);
    return () => {
      clearTimeout(timer);
      progress.stopAnimation();
    };
  }, []);

  return (
    <ImageBackground
      source={require('../../../asset/Image/ai-medical-documentation-billing-mobile.jpg')}
      style={styles.background}
      resizeMode="cover">
      <View style={styles.overlay}>
        <View style={styles.progressBarContainer}>
          <Animated.View
            style={[
              styles.progressBar,
              {
                width: progress.interpolate({
                  inputRange: [0, 1],
                  outputRange: ['0%', '100%'],
                }),
              },
            ]}
          />
        </View>
      </View>
    </ImageBackground>
  );
};

export default Splash;

const styles = StyleSheet.create({
  background: {
    flex: 1,
    width: '100%',
    height: '100%',
    justifyContent: 'center',
    alignItems: 'center',
  },
  overlay: {
    flex: 1,
    width: '100%',
    justifyContent: 'center',
    alignItems: 'center',
  },
  progressBarContainer: {
    width: MAX_W * 0.6,
    height: 10,
    backgroundColor: 'gray',
    borderRadius: 100,
    overflow: 'hidden',
    position: 'absolute',
    bottom: 25,
  },
  progressBar: {
    height: '100%',
    backgroundColor: 'white',
    borderRadius: 5,
  },
});
