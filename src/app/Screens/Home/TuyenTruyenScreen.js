import React from 'react';
import {View, Text, StyleSheet, StatusBar} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import LinearGradient from 'react-native-linear-gradient';
import Icon from 'react-native-vector-icons/Feather';

const TuyenTruyenScreen = () => {
  const insets = useSafeAreaInsets();
  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#216f67" />
      <LinearGradient
        colors={['#216f67', '#31a86f']}
        style={[styles.header, {paddingTop: insets.top + 10}]}>
        <View style={styles.headerContent}>
          <View style={styles.headerIcon}>
            <Icon name="book-open" size={20} color="#fff" />
          </View>
          <View>
            <Text style={styles.headerTitle}>Tuyên truyền</Text>
            <Text style={styles.headerSubtitle}>
              Thông tin sức khỏe &amp; phòng bệnh
            </Text>
          </View>
        </View>
      </LinearGradient>
      <View style={styles.body} />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {flex: 1, backgroundColor: '#f8faf9'},
  header: {paddingHorizontal: 16, paddingBottom: 14},
  headerContent: {flexDirection: 'row', alignItems: 'center', gap: 10},
  headerIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: 'rgba(255,255,255,0.2)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitle: {fontSize: 17, fontWeight: '700', color: '#fff'},
  headerSubtitle: {fontSize: 11, color: 'rgba(255,255,255,0.8)', marginTop: 1},
  body: {flex: 1},
});

export default TuyenTruyenScreen;
