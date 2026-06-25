import React, {useState, useEffect, useCallback} from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  TextInput,
  Alert,
  ActivityIndicator,
  StatusBar,
} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import LinearGradient from 'react-native-linear-gradient';
import Icon from 'react-native-vector-icons/Feather';
import {
  PRESET_MODELS,
  getDownloadedModels,
  getSelectedModelId,
  setSelectedModel,
  isModelDownloaded,
  downloadModel,
  cancelDownload,
  deleteModel,
  cleanPartialDownloads,
  getModelPath,
} from '../../../ai/LlamaModelManager';
import {LlamaService} from '../../../ai/LlamaService';

const fmtBytes = bytes => {
  if (bytes >= 1e9) return (bytes / 1e9).toFixed(2) + ' GB';
  if (bytes >= 1e6) return (bytes / 1e6).toFixed(0) + ' MB';
  return (bytes / 1024).toFixed(0) + ' KB';
};

const ModelManagerScreen = ({navigation}) => {
  const insets = useSafeAreaInsets();
  const [downloadedFiles, setDownloadedFiles] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  // downloadStates: {[modelId]: {status:'idle'|'downloading'|'done'|'error', percent, error}}
  const [downloadStates, setDownloadStates] = useState({});
  const [customUrl, setCustomUrl] = useState('');
  const [customName, setCustomName] = useState('');
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [checkState, setCheckState] = useState({status: 'idle', info: ''});

  const refresh = useCallback(async () => {
    setIsRefreshing(true);
    try {
      await cleanPartialDownloads();
      const files = await getDownloadedModels();
      setDownloadedFiles(files);
      const sel = await getSelectedModelId();
      setSelectedId(sel);
    } finally {
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const setProgress = (modelId, patch) => {
    setDownloadStates(prev => ({
      ...prev,
      [modelId]: {...(prev[modelId] ?? {}), ...patch},
    }));
  };

  const handleDownload = useCallback(model => {
    setDownloadStates(prev => ({
      ...prev,
      [model.id]: {status: 'downloading', percent: 0, filename: model.filename},
    }));

    downloadModel(
      model,
      ({percent}) => setProgress(model.id, {percent}),
      () => {
        setProgress(model.id, {status: 'done', percent: 100});
        refresh();
      },
      err => {
        setProgress(model.id, {status: 'error', error: err?.message});
      },
    );
  }, [refresh]);

  const handleCancel = useCallback(modelId => {
    cancelDownload(modelId);
    setProgress(modelId, {status: 'idle', percent: 0});
  }, []);

  const handleDelete = useCallback((filename, modelId) => {
    Alert.alert('Xoá model?', filename, [
      {text: 'Huỷ', style: 'cancel'},
      {
        text: 'Xoá',
        style: 'destructive',
        onPress: async () => {
          await deleteModel(filename);
          if (selectedId === modelId) {
            await setSelectedModel('');
            setSelectedId('');
            await LlamaService.release();
          }
          refresh();
        },
      },
    ]);
  }, [selectedId, refresh]);

  const handleSelect = useCallback(async modelId => {
    await setSelectedModel(modelId);
    setSelectedId(modelId);
    await LlamaService.release();
    navigation.goBack();
  }, [navigation]);

  const handleCheck = useCallback(async () => {
    const url = customUrl.trim();
    if (!url) return;
    setCheckState({status: 'checking', info: ''});
    try {
      const res = await fetch(url, {method: 'HEAD'});
      const len = res.headers.get('content-length');
      let sizeStr = '';
      if (len) {
        const bytes = parseInt(len, 10);
        if (bytes >= 1e9) sizeStr = ` · ${(bytes / 1e9).toFixed(1)} GB`;
        else if (bytes >= 1e6) sizeStr = ` · ${(bytes / 1e6).toFixed(0)} MB`;
        else sizeStr = ` · ${(bytes / 1024).toFixed(0)} KB`;
      }
      if (res.ok) {
        setCheckState({status: 'ok', info: `HTTP ${res.status}${sizeStr}`});
      } else {
        setCheckState({status: 'error', info: `HTTP ${res.status}`});
      }
    } catch (e) {
      setCheckState({status: 'error', info: e?.message ?? 'Không kết nối được'});
    }
  }, [customUrl]);

  const handleCustomDownload = useCallback(() => {
    const url = customUrl.trim();
    const name = customName.trim();
    if (!url) return;

    const filename = name || url.split('/').pop().split('?')[0];
    if (!filename.endsWith('.gguf')) {
      Alert.alert('Lỗi', 'Chỉ hỗ trợ file .gguf');
      return;
    }

    const model = {id: `custom_${Date.now()}`, filename, url};
    setCustomUrl('');
    setCustomName('');
    handleDownload(model);
  }, [customUrl, customName, handleDownload]);

  // Build unified model list: presets + any extra downloaded files not in presets
  const presetFilenames = new Set(PRESET_MODELS.map(m => m.filename));
  const presetIds = new Set(PRESET_MODELS.map(m => m.id));
  const extraDownloaded = downloadedFiles.filter(f => !presetFilenames.has(f.filename));

  // Custom downloads in progress/error (not presets, not yet in downloadedFiles)
  const customInProgress = Object.entries(downloadStates)
    .filter(([id, s]) =>
      !presetIds.has(id) &&
      (s.status === 'downloading' || s.status === 'error') &&
      !extraDownloaded.some(f => f.filename === s.filename),
    )
    .map(([id, s]) => ({id, ...s}));

  // Real storage from filesystem (not estimated sizeLabels)
  const totalBytes = downloadedFiles.reduce((sum, f) => sum + (f.size || 0), 0);
  const storageLabel = totalBytes > 0 ? fmtBytes(totalBytes) : null;

  const renderPreset = ({item}) => {
    const state = downloadStates[item.id] ?? {};
    const downloaded = downloadedFiles.some(f => f.filename === item.filename);
    const isSelected = selectedId === item.id;
    const isDownloading = state.status === 'downloading';

    return (
      <View style={[styles.card, isSelected && styles.cardSelected]}>
        <View style={styles.cardTop}>
          <View style={styles.cardInfo}>
            <View style={styles.cardNameRow}>
              <Text style={styles.cardName}>{item.name}</Text>
              {isSelected && (
                <View style={styles.activeBadge}>
                  <Text style={styles.activeBadgeText}>Đang dùng</Text>
                </View>
              )}
            </View>
            <Text style={styles.cardDesc}>{item.description}</Text>
            <Text style={styles.cardSize}>{item.sizeLabel}</Text>
          </View>

          <View style={styles.cardActions}>
            {isDownloading ? (
              <TouchableOpacity
                style={[styles.actionBtn, styles.cancelBtn]}
                onPress={() => handleCancel(item.id)}>
                <Icon name="x" size={14} color="#e74c3c" />
              </TouchableOpacity>
            ) : downloaded ? (
              <>
                {!isSelected && (
                  <TouchableOpacity
                    style={[styles.actionBtn, styles.selectBtn]}
                    onPress={() => handleSelect(item.id)}>
                    <Icon name="check" size={14} color="#fff" />
                  </TouchableOpacity>
                )}
                <TouchableOpacity
                  style={[styles.actionBtn, styles.deleteBtn]}
                  onPress={() => handleDelete(item.filename, item.id)}>
                  <Icon name="trash-2" size={14} color="#e74c3c" />
                </TouchableOpacity>
              </>
            ) : (
              <TouchableOpacity
                style={[styles.actionBtn, styles.downloadBtn]}
                onPress={() => handleDownload(item)}>
                <Icon name="download" size={14} color="#fff" />
              </TouchableOpacity>
            )}
          </View>
        </View>

        {isDownloading && (
          <View style={styles.progressContainer}>
            <View style={styles.progressTrack}>
              <View
                style={[styles.progressFill, {width: `${state.percent ?? 0}%`}]}
              />
            </View>
            <Text style={styles.progressText}>{state.percent ?? 0}%</Text>
          </View>
        )}

        {state.status === 'error' && (
          <Text style={styles.errorText}>Lỗi: {state.error}</Text>
        )}
      </View>
    );
  };

  const renderExtra = ({item}) => {
    const customId = `custom_${item.filename}`;
    const isSelected = selectedId === customId;
    return (
      <View style={[styles.card, isSelected && styles.cardSelected]}>
        <View style={styles.cardTop}>
          <View style={styles.cardInfo}>
            <View style={styles.cardNameRow}>
              <Text style={styles.cardName}>{item.filename}</Text>
              {isSelected && (
                <View style={styles.activeBadge}>
                  <Text style={styles.activeBadgeText}>Đang dùng</Text>
                </View>
              )}
            </View>
            <Text style={styles.cardSize}>{item.sizeLabel}</Text>
          </View>
          <View style={styles.cardActions}>
            {!isSelected && (
              <TouchableOpacity
                style={[styles.actionBtn, styles.selectBtn]}
                onPress={() => handleSelect(customId)}>
                <Icon name="check" size={14} color="#fff" />
              </TouchableOpacity>
            )}
            <TouchableOpacity
              style={[styles.actionBtn, styles.deleteBtn]}
              onPress={() => handleDelete(item.filename, customId)}>
              <Icon name="trash-2" size={14} color="#e74c3c" />
            </TouchableOpacity>
          </View>
        </View>
      </View>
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
        <View>
          <Text style={styles.headerTitle}>Chọn trợ lý AI</Text>
          <Text style={styles.headerSubtitle}>
            {storageLabel ? `Đang dùng: ${storageLabel}` : 'Tải từ HuggingFace · Dùng offline'}
          </Text>
        </View>
      </LinearGradient>

      <FlatList
        data={PRESET_MODELS}
        keyExtractor={i => i.id}
        renderItem={renderPreset}
        refreshing={isRefreshing}
        onRefresh={refresh}
        contentContainerStyle={[
          styles.listContent,
          {paddingBottom: insets.bottom + 16},
        ]}
        ListHeaderComponent={
          <Text style={styles.sectionTitle}>Trợ lý AI có sẵn</Text>
        }
        ListFooterComponent={
          <View>
            {customInProgress.length > 0 && (
              <>
                <Text style={styles.sectionTitle}>Đang tải</Text>
                {customInProgress.map(item => (
                  <View key={item.id} style={styles.card}>
                    <View style={styles.cardTop}>
                      <View style={styles.cardInfo}>
                        <Text style={styles.cardName}>{item.filename}</Text>
                      </View>
                      <View style={styles.cardActions}>
                        {item.status === 'downloading' && (
                          <TouchableOpacity
                            style={[styles.actionBtn, styles.cancelBtn]}
                            onPress={() => handleCancel(item.id)}>
                            <Icon name="x" size={14} color="#e74c3c" />
                          </TouchableOpacity>
                        )}
                      </View>
                    </View>
                    {item.status === 'downloading' && (
                      <View style={styles.progressContainer}>
                        <View style={styles.progressTrack}>
                          <View style={[styles.progressFill, {width: `${item.percent ?? 0}%`}]} />
                        </View>
                        <Text style={styles.progressText}>{item.percent ?? 0}%</Text>
                      </View>
                    )}
                    {item.status === 'error' && (
                      <Text style={styles.errorText}>Lỗi: {item.error}</Text>
                    )}
                  </View>
                ))}
              </>
            )}

            {extraDownloaded.length > 0 && (
              <>
                <Text style={styles.sectionTitle}>Model khác đã tải</Text>
                {extraDownloaded.map(item => (
                  <View key={item.filename}>
                    {renderExtra({item})}
                  </View>
                ))}
              </>
            )}

            {/* Custom URL */}
            <Text style={styles.sectionTitle}>Cài thêm từ đường dẫn (nâng cao)</Text>
            <View style={styles.customCard}>
              <TextInput
                style={styles.urlInput}
                placeholder="https://huggingface.co/.../model.gguf"
                placeholderTextColor="rgba(33,111,103,0.4)"
                value={customUrl}
                onChangeText={text => {
                  setCustomUrl(text);
                  setCheckState({status: 'idle', info: ''});
                }}
                autoCapitalize="none"
                autoCorrect={false}
              />
              <TextInput
                style={[styles.urlInput, {marginTop: 8}]}
                placeholder="Tên file (để trống = lấy từ URL)"
                placeholderTextColor="rgba(33,111,103,0.4)"
                value={customName}
                onChangeText={setCustomName}
                autoCapitalize="none"
                autoCorrect={false}
              />
              <View style={styles.urlBtnRow}>
                <TouchableOpacity
                  style={[styles.checkUrlBtn, !customUrl.trim() && {opacity: 0.4}]}
                  onPress={handleCheck}
                  disabled={!customUrl.trim() || checkState.status === 'checking'}>
                  {checkState.status === 'checking' ? (
                    <ActivityIndicator size="small" color="#216f67" />
                  ) : (
                    <>
                      <Icon name="check" size={15} color="#216f67" />
                      <Text style={styles.checkUrlText}>Kiểm tra</Text>
                    </>
                  )}
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.downloadUrlBtn, !customUrl.trim() && {opacity: 0.4}]}
                  onPress={handleCustomDownload}
                  disabled={!customUrl.trim()}>
                  <LinearGradient
                    colors={['#216f67', '#31a86f']}
                    style={styles.downloadUrlGradient}>
                    <Icon name="download" size={15} color="#fff" />
                    <Text style={styles.downloadUrlText}>Tải xuống</Text>
                  </LinearGradient>
                </TouchableOpacity>
              </View>
              {checkState.status !== 'idle' && checkState.status !== 'checking' && (
                <View style={[styles.checkResult, checkState.status === 'ok' ? styles.checkOk : styles.checkErr]}>
                  <Icon
                    name={checkState.status === 'ok' ? 'check-circle' : 'x-circle'}
                    size={13}
                    color={checkState.status === 'ok' ? '#31a86f' : '#e74c3c'}
                  />
                  <Text style={[styles.checkResultText, {color: checkState.status === 'ok' ? '#31a86f' : '#e74c3c'}]}>
                    {checkState.info}
                  </Text>
                </View>
              )}
            </View>
          </View>
        }
      />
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
    gap: 12,
  },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: 'rgba(255,255,255,0.2)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitle: {fontSize: 17, fontWeight: '700', color: '#fff'},
  headerSubtitle: {fontSize: 11, color: 'rgba(255,255,255,0.8)', marginTop: 1},
  listContent: {padding: 16},
  sectionTitle: {
    fontSize: 12,
    fontWeight: '600',
    color: 'rgba(33,111,103,0.6)',
    letterSpacing: 0.5,
    textTransform: 'uppercase',
    marginTop: 16,
    marginBottom: 8,
  },
  card: {
    backgroundColor: '#fff',
    borderRadius: 14,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1.5,
    borderColor: 'transparent',
    shadowColor: '#000',
    shadowOffset: {width: 0, height: 1},
    shadowOpacity: 0.06,
    shadowRadius: 4,
    elevation: 2,
  },
  cardSelected: {
    borderColor: '#31a86f',
    backgroundColor: '#f0faf5',
  },
  cardTop: {flexDirection: 'row', alignItems: 'flex-start'},
  cardInfo: {flex: 1},
  cardNameRow: {flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap'},
  cardName: {fontSize: 15, fontWeight: '600', color: '#1a2e25'},
  cardDesc: {fontSize: 12.5, color: '#666', marginTop: 3},
  cardSize: {fontSize: 12, color: '#31a86f', marginTop: 4, fontWeight: '500'},
  activeBadge: {
    backgroundColor: '#31a86f',
    borderRadius: 6,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  activeBadgeText: {fontSize: 10, color: '#fff', fontWeight: '600'},
  cardActions: {flexDirection: 'row', gap: 8, marginLeft: 8},
  actionBtn: {
    width: 32,
    height: 32,
    borderRadius: 9,
    justifyContent: 'center',
    alignItems: 'center',
  },
  downloadBtn: {backgroundColor: '#31a86f'},
  selectBtn: {backgroundColor: '#31a86f'},
  deleteBtn: {backgroundColor: 'rgba(231,76,60,0.1)'},
  cancelBtn: {backgroundColor: 'rgba(231,76,60,0.1)'},
  progressContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 10,
    gap: 8,
  },
  progressTrack: {
    flex: 1,
    height: 4,
    backgroundColor: 'rgba(49,168,111,0.15)',
    borderRadius: 2,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: '#31a86f',
    borderRadius: 2,
  },
  progressText: {fontSize: 11, color: '#31a86f', fontWeight: '600', minWidth: 32},
  errorText: {fontSize: 12, color: '#e74c3c', marginTop: 6},
  customCard: {
    backgroundColor: '#fff',
    borderRadius: 14,
    padding: 14,
    marginBottom: 10,
    shadowColor: '#000',
    shadowOffset: {width: 0, height: 1},
    shadowOpacity: 0.06,
    shadowRadius: 4,
    elevation: 2,
  },
  urlInput: {
    backgroundColor: '#f0f7f4',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 13,
    color: '#1a2e25',
    borderWidth: 1,
    borderColor: 'rgba(49,168,111,0.2)',
  },
  urlBtnRow: {flexDirection: 'row', gap: 8, marginTop: 10},
  checkUrlBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 10,
    paddingVertical: 10,
    gap: 6,
    borderWidth: 1.5,
    borderColor: '#216f67',
  },
  checkUrlText: {color: '#216f67', fontSize: 14, fontWeight: '600'},
  downloadUrlBtn: {flex: 1},
  downloadUrlGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 10,
    paddingVertical: 10,
    gap: 6,
  },
  downloadUrlText: {color: '#fff', fontSize: 14, fontWeight: '600'},
  checkResult: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  checkOk: {backgroundColor: 'rgba(49,168,111,0.1)'},
  checkErr: {backgroundColor: 'rgba(231,76,60,0.1)'},
  checkResultText: {fontSize: 12, fontWeight: '500'},
});

export default ModelManagerScreen;
