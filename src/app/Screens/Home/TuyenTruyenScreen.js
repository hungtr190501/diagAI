import React from 'react';
import {
  View,
  Text,
  Image,
  ScrollView,
  StatusBar,
  StyleSheet,
} from 'react-native';
import {SafeAreaView, useSafeAreaInsets} from 'react-native-safe-area-context';
import {styles} from './styles';
import {HomeHeader} from './components/HomeHeader';
import {useTranslation} from './hooks/useTranslation';
import {RootNavigation} from '../../Common/RootNavigation';

const TuyenTruyenScreen = () => {
  const [language, setLanguage] = React.useState('vi');
  const {t} = useTranslation(language);

  return (
    <SafeAreaView style={homeStyles.container} edges={['']}>
      <View
        style={{height: useSafeAreaInsets().top, backgroundColor: '#fff'}}
      />
      <StatusBar barStyle="dark-content" backgroundColor="#fff" />

      {/* Fixed top: shared banner (language / history / notifications) */}
      <HomeHeader
        historyCount={0}
        onHistoryPress={() => {}}
        onNotificationPress={() => RootNavigation.navigate('Notification')}
        language={language}
        onLanguagePress={setLanguage}
      />

      {/* Fixed hero block */}
      <View style={homeStyles.hero}>
        <View style={styles.logoContainer}>
          <Image
            source={require('../../../asset/Icons/main.png')}
            style={styles.logoImage}
          />
        </View>
        <Text style={styles.heroTitle}>{t.hero.title}</Text>
        <Text style={styles.heroSubtitle}>{t.hero.subtitle}</Text>
      </View>

      {/* Scrollable content - to be designed further */}
      <ScrollView
        style={homeStyles.body}
        contentContainerStyle={homeStyles.bodyContent}
        showsVerticalScrollIndicator={false}
      />
    </SafeAreaView>
  );
};

const homeStyles = StyleSheet.create({
  container: {flex: 1, backgroundColor: '#fff'},
  hero: {
    alignItems: 'center',
    paddingTop: 12,
    paddingBottom: 20,
    backgroundColor: '#fff',
  },
  body: {flex: 1, backgroundColor: '#fafafa'},
  bodyContent: {flexGrow: 1},
});

export default TuyenTruyenScreen;
