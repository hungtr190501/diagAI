import React, {useState} from 'react';
import {
  View,
  Text,
  StyleSheet,
  StatusBar,
  ScrollView,
  Image,
  TouchableOpacity,
  Dimensions,
  Platform,
  Modal,
} from 'react-native';
import {SafeAreaView, useSafeAreaInsets} from 'react-native-safe-area-context';
import LinearGradient from 'react-native-linear-gradient';
import Icon from 'react-native-vector-icons/Feather';
import ImageViewing from 'react-native-image-viewing';
import Video from 'react-native-video';
import {styles} from './styles';
import {HomeHeader} from './components/HomeHeader';
import {useTranslation} from './hooks/useTranslation';
import {RootNavigation} from '../../Common/RootNavigation';

const {width: W} = Dimensions.get('window');

// ─────────────────────────────────────────────
// Assets
// ─────────────────────────────────────────────
const IMG = {
  t1: require('../../../asset/Image/TuyenTruyen/1.jpg'),
  t2: require('../../../asset/Image/TuyenTruyen/2.jpeg'),
  t3: require('../../../asset/Image/TuyenTruyen/3.jpg'),
  t4: require('../../../asset/Image/TuyenTruyen/4.jpg'),
  t5: require('../../../asset/Image/TuyenTruyen/5.jpg'),
  t6: require('../../../asset/Image/TuyenTruyen/6.jpeg'),
  t7: require('../../../asset/Image/TuyenTruyen/7.png'),
  z1: require('../../../asset/Image/TuyenTruyen/BannerHome_1.jpg'),
  z2: require('../../../asset/Image/TuyenTruyen/BannerHome_2.jpg'),
  z3: require('../../../asset/Image/TuyenTruyen/BannerHome_3.jpg'),
  z4: require('../../../asset/Image/TuyenTruyen/z7946418992570_3919249c30e9f8275f9ae00b0fc50211.jpg'),
  z5: require('../../../asset/Image/TuyenTruyen/z7946418992571_ce23205c3b7efc035e88b0ea7145529f.jpg'),
};

const VIDEOS = [
  {
    id: 'v1',
    src: require('../../../asset/Video/VideoGiatMinh.mp4'),
    title: 'Dấu hiệu giật mình chới với',
    desc: 'Trẻ giật mình đột ngột khi đang ngủ hoặc nghỉ ngơi',
  },
  {
    id: 'v2',
    src: require('../../../asset/Video/VideoDaoMat.mp4'),
    title: 'Dấu hiệu đảo mắt, nhìn ngược',
    desc: 'Mắt trẻ đảo bất thường, nhìn một chỗ hoặc nhìn ngược',
  },
  {
    id: 'v3',
    src: require('../../../asset/Video/VideoRunChi.mov'),
    title: 'Dấu hiệu run chi, đi loạng choạng',
    desc: 'Tay chân run, trẻ mất thăng bằng khi đi',
  },
];

const MILD_SYMPTOMS = [
  {
    id: 1,
    icon: 'thermometer',
    title: 'Sốt nhẹ, mệt mỏi',
    desc: 'Trẻ sốt 38–39°C, quấy khóc, mệt mỏi, kém linh hoạt',
    img: IMG.z1,
    imgLeft: true,
  },
  {
    id: 2,
    icon: 'alert-circle',
    title: 'Phát ban dạng phỏng nước',
    desc: 'Lòng bàn tay, lòng bàn chân, gối, mông',
    img: IMG.z2,
    imgLeft: false,
  },
  {
    id: 3,
    icon: 'frown',
    title: 'Loét miệng, đau họng, biếng ăn',
    desc: 'Trẻ chảy nước miếng, không chịu ăn do đau họng và loét miệng',
    img: IMG.z3,
    imgLeft: true,
  },
];

const SEVERE_SYMPTOMS = [
  'Sốt cao liên tục ≥ 39°C, khó hạ, lừ đừ',
  'Giật mình chới với, hốt hoảng, thất thần',
  'Run chi, đi loạng choạng, nôn nhiều',
  'Co giật, khó thở, tím tái',
  'Da nổi vân tím, mạch nhanh, yếu tay chân',
];

const INFOGRAPHICS = [
  {id: 'i1', src: IMG.t1, title: 'Dấu hiệu nhận biết'},
  {id: 'i2', src: IMG.t5, title: 'Cảnh báo trở nặng'},
  {id: 'i3', src: IMG.t7, title: 'Tổng quan bệnh'},
  {id: 'i4', src: IMG.t4, title: '3 Sạch phòng bệnh'},
  {id: 'i5', src: IMG.t2, title: 'Chủ động phòng bệnh'},
  {id: 'i6', src: IMG.t6, title: 'Ở sạch & Bàn tay sạch'},
  {id: 'i7', src: IMG.z4, title: 'Phòng bệnh cộng đồng'},
  {id: 'i8', src: IMG.z5, title: 'Hướng dẫn vệ sinh'},
];

// ─────────────────────────────────────────────
// VideoPlayer modal
// ─────────────────────────────────────────────
const VideoModal = ({video, onClose}) => {
  const [paused, setPaused] = useState(false);
  return (
    <Modal visible animationType="fade" transparent onRequestClose={onClose}>
      <View style={vm.overlay}>
        <View style={vm.container}>
          <TouchableOpacity style={vm.closeBtn} onPress={onClose}>
            <Icon name="x" size={20} color="#fff" />
          </TouchableOpacity>
          <Text style={vm.title} numberOfLines={2}>
            {video.title}
          </Text>
          <TouchableOpacity
            activeOpacity={1}
            onPress={() => setPaused(p => !p)}
            style={vm.videoWrap}>
            <Video
              source={video.src}
              style={vm.video}
              resizeMode="contain"
              paused={paused}
              controls={true}
              repeat={false}
            />
          </TouchableOpacity>
          <Text style={vm.desc}>{video.desc}</Text>
        </View>
      </View>
    </Modal>
  );
};

// ─────────────────────────────────────────────
// SectionLabel helper
// ─────────────────────────────────────────────
const SectionLabel = ({icon, color, text}) => (
  <View style={sl.row}>
    <View style={[sl.iconBox, {backgroundColor: color + '18'}]}>
      <Icon name={icon} size={15} color={color} />
    </View>
    <Text style={[sl.text, {color}]}>{text}</Text>
  </View>
);

// ─────────────────────────────────────────────
// Main Screen
// ─────────────────────────────────────────────
const TuyenTruyenScreen = () => {
  const [language, setLanguage] = React.useState('vi');
  const {t} = useTranslation(language);

  const [photoLB, setPhotoLB] = useState(null);
  const [infoLB, setInfoLB] = useState(null);
  const [activeVideo, setActiveVideo] = useState(null);

  const allSymptomImgs = MILD_SYMPTOMS.map(m => m.img);
  const clinicalImgs = [IMG.z1, IMG.z2, IMG.z3, IMG.z4, IMG.z5];

  return (
    <SafeAreaView style={homeStyles.container} edges={['']}>
      <View
        style={{height: useSafeAreaInsets().top, backgroundColor: '#fff'}}
      />
      <StatusBar barStyle="dark-content" backgroundColor="#fff" />

      {/* ── Giữ nguyên header gốc ── */}
      <HomeHeader
        historyCount={0}
        onHistoryPress={() => {}}
        onNotificationPress={() => RootNavigation.navigate('Notification')}
        language={language}
        onLanguagePress={setLanguage}
      />

      {/* ── Nội dung cuộn (logo + hero bên trong) ── */}
      <ScrollView
        style={homeStyles.body}
        contentContainerStyle={homeStyles.bodyContent}
        showsVerticalScrollIndicator={false}>
        {/* Hero/logo cuộn cùng */}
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

        {/* Intro card */}
        <View style={s.introCard}>
          <Icon name="info" size={18} color="#b41254" />
          <Text style={s.introTxt}>
            Bệnh Tay Chân Miệng thường gặp ở trẻ dưới 5 tuổi, lây qua đường tiêu
            hóa và tiếp xúc trực tiếp. Nhận biết sớm giúp xử lý kịp thời.
          </Text>
        </View>

        {/* ── Triệu chứng thường gặp ── */}
        <SectionLabel
          icon="activity"
          color="#b41254"
          text="Triệu chứng thường gặp"
        />

        {MILD_SYMPTOMS.map((sym, idx) => (
          <TouchableOpacity
            key={sym.id}
            activeOpacity={0.88}
            onPress={() => setPhotoLB({images: allSymptomImgs, index: idx})}
            style={s.symptomCard}>
            {sym.imgLeft && (
              <View style={s.symptomImgWrap}>
                <Image
                  source={sym.img}
                  style={s.symptomImg}
                  resizeMode="cover"
                />
                <View style={s.zoomHint}>
                  <Icon name="zoom-in" size={11} color="#fff" />
                </View>
              </View>
            )}
            <View style={s.symptomBody}>
              <View style={[s.symptomIconBox, {backgroundColor: '#b4125418'}]}>
                <Icon name={sym.icon} size={16} color="#b41254" />
              </View>
              <Text style={s.symptomTitle}>{sym.title}</Text>
              <Text style={s.symptomDesc}>{sym.desc}</Text>
            </View>
            {!sym.imgLeft && (
              <View style={s.symptomImgWrap}>
                <Image
                  source={sym.img}
                  style={s.symptomImg}
                  resizeMode="cover"
                />
                <View style={s.zoomHint}>
                  <Icon name="zoom-in" size={11} color="#fff" />
                </View>
              </View>
            )}
          </TouchableOpacity>
        ))}

        {/* Advisory box */}
        <View style={s.advisoryBox}>
          <Icon name="eye" size={22} color="#ffdf97" />
          <Text style={s.advisoryTxt}>
            Kiểm tra phát ban ở lòng bàn tay, bàn chân, gối, mông và loét miệng
            để phát hiện bệnh sớm
          </Text>
        </View>

        {/* Video section */}
        <SectionLabel icon="alert-octagon" color="#c0392b" text="Triệu chứng nguy hiểm cần đưa trẻ đến Cơ sở y tế" />
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={s.videoScroll}>
          {VIDEOS.map(v => (
            <TouchableOpacity
              key={v.id}
              activeOpacity={0.88}
              style={s.videoCard}
              onPress={() => setActiveVideo(v)}>
              <View style={s.videoThumb}>
                <Video
                  source={v.src}
                  style={s.videoPreview}
                  resizeMode="cover"
                  paused={true}
                  muted={true}
                />
                <LinearGradient
                  colors={['rgba(0,0,0,0.05)', 'rgba(0,0,0,0.55)']}
                  style={StyleSheet.absoluteFill}
                />
                <View style={s.playBtn}>
                  <Icon name="play" size={20} color="#fff" />
                </View>
              </View>
              <View style={s.videoInfo}>
                <Text style={s.videoTitle}>{v.title}</Text>
                <Text style={s.videoDesc} numberOfLines={2}>{v.desc}</Text>
              </View>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </ScrollView>

      {/* Lightboxes */}
      <ImageViewing
        images={photoLB?.images ?? []}
        imageIndex={photoLB?.index ?? 0}
        visible={!!photoLB}
        onRequestClose={() => setPhotoLB(null)}
        swipeToCloseEnabled
        doubleTapToZoomEnabled
      />
      <ImageViewing
        images={infoLB?.images ?? []}
        imageIndex={infoLB?.index ?? 0}
        visible={!!infoLB}
        onRequestClose={() => setInfoLB(null)}
        swipeToCloseEnabled
        doubleTapToZoomEnabled
      />

      {activeVideo && (
        <VideoModal video={activeVideo} onClose={() => setActiveVideo(null)} />
      )}
    </SafeAreaView>
  );
};

export default TuyenTruyenScreen;

// ─────────────────────────────────────────────
// Styles
// ─────────────────────────────────────────────
const homeStyles = StyleSheet.create({
  container: {flex: 1, backgroundColor: '#fff',paddingBottom: 70},
  hero: {
    alignItems: 'center',
    paddingTop: 12,
    paddingBottom: 20,
    backgroundColor: '#fff',
  },
  body: {flex: 1, backgroundColor: '#fafafa'},
  bodyContent: {paddingBottom: 40},
});

const s = StyleSheet.create({
  introCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    backgroundColor: '#fff0f4',
    borderRadius: 14,
    padding: 14,
    marginHorizontal: 16,
    marginTop: 16,
    marginBottom: 4,
    borderWidth: 1,
    borderColor: '#f5c6d0',
  },
  introTxt: {flex: 1, fontSize: 15.5, color: '#5a2030', lineHeight: 20},

  symptomCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    marginHorizontal: 16,
    marginBottom: 12,
    borderRadius: 18,
    padding: 14,
    borderWidth: 1,
    borderColor: '#e0bec4',
    gap: 12,
    ...Platform.select({
      ios: {
        shadowColor: '#b41254',
        shadowOffset: {width: 0, height: 2},
        shadowOpacity: 0.08,
        shadowRadius: 8,
      },
      android: {elevation: 2},
    }),
  },
  symptomImgWrap: {
    width: 86,
    height: 86,
    borderRadius: 43,
    overflow: 'hidden',
    flexShrink: 0,
  },
  symptomImg: {width: '100%', height: '100%'},
  zoomHint: {
    position: 'absolute',
    bottom: 4,
    right: 4,
    backgroundColor: 'rgba(0,0,0,0.4)',
    borderRadius: 10,
    padding: 3,
  },
  symptomBody: {flex: 1},
  symptomIconBox: {
    width: 30,
    height: 30,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 6,
  },
  symptomTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: '#191c1d',
    marginBottom: 4,
    lineHeight: 24,
  },
  symptomDesc: {fontSize: 14.5, color: '#594045', lineHeight: 21},

  advisoryBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    backgroundColor: '#7a5500',
    marginHorizontal: 16,
    marginBottom: 4,
    marginTop: 4,
    borderRadius: 16,
    padding: 16,
  },
  advisoryTxt: {
    flex: 1,
    fontSize: 16,
    fontWeight: '600',
    fontStyle: 'italic',
    color: '#fff8e1',
    lineHeight: 23,
  },

  severeBox: {
    backgroundColor: '#fff5f5',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1.5,
    borderColor: '#f5c6c6',
    marginHorizontal: 16,
    marginBottom: 16,
  },
  severeRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 8,
    alignItems: 'flex-start',
  },
  severeTxt: {flex: 1, fontSize: 15.5, color: '#333', lineHeight: 20},

  videoScroll: {paddingHorizontal: 16, paddingBottom: 4, gap: 12},
  videoCard: {
    width: W * 0.72,
    backgroundColor: '#fff',
    borderRadius: 16,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#ffdad6',
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: {width: 0, height: 2},
        shadowOpacity: 0.08,
        shadowRadius: 8,
      },
      android: {elevation: 2},
    }),
  },
  videoThumb: {
    width: '100%',
    height: 150,
    backgroundColor: '#111',
    justifyContent: 'center',
    alignItems: 'center',
  },
  videoPreview: {width: '100%', height: '100%'},
  playBtn: {
    position: 'absolute',
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: '#b41254',
    justifyContent: 'center',
    alignItems: 'center',
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: {width: 0, height: 3},
        shadowOpacity: 0.3,
        shadowRadius: 6,
      },
      android: {elevation: 6},
    }),
  },
  videoInfo: {padding: 14},
  videoTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#191c1d',
    marginBottom: 4,
  },
  videoDesc: {fontSize: 14.5, color: '#594045', lineHeight: 21},

  clinicalGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: 16,
    gap: 10,
    marginBottom: 8,
  },
  clinicalCell: {
    width: (W - 32 - 10) / 2,
    height: (W - 32 - 10) / 2,
    borderRadius: 14,
    overflow: 'hidden',
  },
  clinicalImg: {width: '100%', height: '100%'},
  clinicalZoom: {
    position: 'absolute',
    top: 8,
    right: 8,
    backgroundColor: 'rgba(0,0,0,0.4)',
    borderRadius: 20,
    padding: 5,
  },

  infoScroll: {paddingHorizontal: 16, paddingBottom: 4, gap: 12},
  infoCard: {
    width: 148,
    borderRadius: 14,
    overflow: 'hidden',
    backgroundColor: '#fff',
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: {width: 0, height: 2},
        shadowOpacity: 0.08,
        shadowRadius: 6,
      },
      android: {elevation: 2},
    }),
  },
  infoImg: {width: '100%', height: 196},
  infoFooter: {
    paddingHorizontal: 10,
    paddingVertical: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  infoTitle: {
    flex: 1,
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
    lineHeight: 20,
  },

  source: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    justifyContent: 'center',
    marginTop: 20,
  },
  sourceTxt: {fontSize: 13, color: '#bbb'},
});

const sl = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginHorizontal: 16,
    marginTop: 22,
    marginBottom: 12,
  },
  iconBox: {
    width: 30,
    height: 30,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
  },
  text: {fontSize: 16, fontWeight: '800', flex: 1},
});

const vm = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.92)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  container: {
    width: '100%',
    backgroundColor: '#111',
    borderRadius: 20,
    overflow: 'hidden',
  },
  closeBtn: {
    position: 'absolute',
    top: 10,
    right: 10,
    zIndex: 10,
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(255,255,255,0.15)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  title: {
    color: '#fff',
    fontSize: 15,
    fontWeight: '700',
    padding: 16,
    paddingBottom: 8,
    paddingRight: 44,
  },
  videoWrap: {width: '100%', height: W * 0.56},
  video: {width: '100%', height: '100%'},
  desc: {
    color: 'rgba(255,255,255,0.65)',
    fontSize: 13,
    padding: 14,
    paddingTop: 8,
    lineHeight: 19,
  },
});
