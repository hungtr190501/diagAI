import React, {useState, useCallback} from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  Alert,
  TextInput,
  StatusBar,
  Modal,
} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {useFocusEffect} from '@react-navigation/native';
import LinearGradient from 'react-native-linear-gradient';
import Icon from 'react-native-vector-icons/Feather';
import {
  getSessions,
  createSession,
  deleteSession,
  renameSession,
  setActiveSessionId,
  getActiveSessionId,
} from '../../../ai/SessionManager';

const formatDate = ts => {
  const now = Date.now();
  const diff = now - ts;
  const day = 86400000;
  if (diff < day) return 'Hôm nay';
  if (diff < 2 * day) return 'Hôm qua';
  const d = new Date(ts);
  return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
};

const SessionListScreen = ({navigation}) => {
  const insets = useSafeAreaInsets();
  const [sessions, setSessions] = useState([]);
  const [activeId, setActiveId] = useState(null);
  const [renameModal, setRenameModal] = useState(null); // {id, title}
  const [renameText, setRenameText] = useState('');

  const refresh = useCallback(async () => {
    const [list, active] = await Promise.all([getSessions(), getActiveSessionId()]);
    setSessions(list);
    setActiveId(active);
  }, []);

  useFocusEffect(
    useCallback(() => {
      refresh();
    }, [refresh]),
  );

  const handleSelect = useCallback(async id => {
    await setActiveSessionId(id);
    navigation.goBack();
  }, [navigation]);

  const handleNew = useCallback(async () => {
    const session = await createSession();
    await setActiveSessionId(session.id);
    navigation.goBack();
  }, [navigation]);

  const handleLongPress = useCallback((id, title) => {
    Alert.alert(title, undefined, [
      {
        text: 'Đổi tên',
        onPress: () => {
          setRenameText(title);
          setRenameModal({id, title});
        },
      },
      {
        text: 'Xoá',
        style: 'destructive',
        onPress: () => {
          Alert.alert('Xoá cuộc trò chuyện?', 'Không thể hoàn tác.', [
            {text: 'Huỷ', style: 'cancel'},
            {
              text: 'Xoá',
              style: 'destructive',
              onPress: async () => {
                await deleteSession(id);
                refresh();
              },
            },
          ]);
        },
      },
      {text: 'Huỷ', style: 'cancel'},
    ]);
  }, [refresh]);

  const handleRenameConfirm = useCallback(async () => {
    if (!renameModal) return;
    const title = renameText.trim();
    if (title) {
      await renameSession(renameModal.id, title);
      await refresh();
    }
    setRenameModal(null);
  }, [renameModal, renameText, refresh]);

  const renderItem = ({item}) => {
    const isActive = item.id === activeId;
    return (
      <TouchableOpacity
        style={[styles.item, isActive && styles.itemActive]}
        onPress={() => handleSelect(item.id)}
        onLongPress={() => handleLongPress(item.id, item.title)}
        activeOpacity={0.7}>
        <View style={styles.itemIcon}>
          <Icon name="message-circle" size={18} color={isActive ? '#31a86f' : '#888'} />
        </View>
        <View style={styles.itemContent}>
          <Text style={[styles.itemTitle, isActive && styles.itemTitleActive]} numberOfLines={1}>
            {item.title}
          </Text>
          <Text style={styles.itemDate}>{formatDate(item.updatedAt)}</Text>
        </View>
        {isActive && (
          <View style={styles.activeDot} />
        )}
        <Icon name="chevron-right" size={16} color="rgba(0,0,0,0.2)" />
      </TouchableOpacity>
    );
  };

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#216f67" />
      <LinearGradient
        colors={['#216f67', '#31a86f']}
        style={[styles.header, {paddingTop: insets.top + 10}]}>
        <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
          <Icon name="arrow-left" size={20} color="#fff" />
        </TouchableOpacity>
        <View style={styles.headerText}>
          <Text style={styles.headerTitle}>Lịch sử tư vấn</Text>
          <Text style={styles.headerSubtitle}>{sessions.length} cuộc trò chuyện</Text>
        </View>
        <TouchableOpacity style={styles.newBtn} onPress={handleNew}>
          <Icon name="plus" size={20} color="#fff" />
        </TouchableOpacity>
      </LinearGradient>

      <FlatList
        data={sessions}
        keyExtractor={item => item.id}
        renderItem={renderItem}
        contentContainerStyle={[
          styles.listContent,
          {paddingBottom: insets.bottom + 16},
        ]}
        ListEmptyComponent={
          <View style={styles.emptyState}>
            <Icon name="message-circle" size={40} color="rgba(33,111,103,0.2)" />
            <Text style={styles.emptyText}>Chưa có cuộc trò chuyện nào</Text>
            <TouchableOpacity style={styles.emptyBtn} onPress={handleNew}>
              <LinearGradient colors={['#216f67', '#31a86f']} style={styles.emptyBtnGradient}>
                <Icon name="plus" size={16} color="#fff" />
                <Text style={styles.emptyBtnText}>Bắt đầu trò chuyện</Text>
              </LinearGradient>
            </TouchableOpacity>
          </View>
        }
      />

      {/* Rename modal */}
      <Modal
        visible={!!renameModal}
        transparent
        animationType="fade"
        onRequestClose={() => setRenameModal(null)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Đổi tên</Text>
            <TextInput
              style={styles.modalInput}
              value={renameText}
              onChangeText={setRenameText}
              autoFocus
              selectTextOnFocus
              returnKeyType="done"
              onSubmitEditing={handleRenameConfirm}
            />
            <View style={styles.modalBtns}>
              <TouchableOpacity
                style={styles.modalCancel}
                onPress={() => setRenameModal(null)}>
                <Text style={styles.modalCancelText}>Huỷ</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.modalConfirm} onPress={handleRenameConfirm}>
                <Text style={styles.modalConfirmText}>Lưu</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {flex: 1, backgroundColor: '#f8faf9'},
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingBottom: 14,
    gap: 10,
  },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: 'rgba(255,255,255,0.2)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerText: {flex: 1},
  headerTitle: {fontSize: 17, fontWeight: '700', color: '#fff'},
  headerSubtitle: {fontSize: 11, color: 'rgba(255,255,255,0.8)', marginTop: 1},
  newBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: 'rgba(255,255,255,0.2)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  listContent: {padding: 16},
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    borderRadius: 14,
    padding: 14,
    marginBottom: 8,
    gap: 12,
    shadowColor: '#000',
    shadowOffset: {width: 0, height: 1},
    shadowOpacity: 0.05,
    shadowRadius: 3,
    elevation: 1,
    borderWidth: 1.5,
    borderColor: 'transparent',
  },
  itemActive: {
    borderColor: '#31a86f',
    backgroundColor: '#f0faf5',
  },
  itemIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: 'rgba(49,168,111,0.08)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  itemContent: {flex: 1},
  itemTitle: {fontSize: 14.5, fontWeight: '600', color: '#1a2e25', marginBottom: 2},
  itemTitleActive: {color: '#216f67'},
  itemDate: {fontSize: 11.5, color: '#999'},
  activeDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#31a86f',
    marginRight: 4,
  },
  emptyState: {
    alignItems: 'center',
    paddingTop: 80,
    gap: 12,
  },
  emptyText: {fontSize: 14, color: 'rgba(33,111,103,0.5)', marginTop: 4},
  emptyBtn: {marginTop: 8},
  emptyBtnGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 12,
    paddingHorizontal: 20,
    paddingVertical: 11,
    gap: 8,
  },
  emptyBtnText: {color: '#fff', fontSize: 14, fontWeight: '600'},
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  modalCard: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 20,
    width: '100%',
  },
  modalTitle: {fontSize: 16, fontWeight: '700', color: '#1a2e25', marginBottom: 12},
  modalInput: {
    backgroundColor: '#f0f7f4',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 14,
    color: '#1a2e25',
    borderWidth: 1,
    borderColor: 'rgba(49,168,111,0.3)',
    marginBottom: 16,
  },
  modalBtns: {flexDirection: 'row', gap: 10, justifyContent: 'flex-end'},
  modalCancel: {
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 10,
    backgroundColor: '#f0f0f0',
  },
  modalCancelText: {fontSize: 14, color: '#666', fontWeight: '500'},
  modalConfirm: {
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 10,
    backgroundColor: '#31a86f',
  },
  modalConfirmText: {fontSize: 14, color: '#fff', fontWeight: '600'},
});

export default SessionListScreen;
