import React, {useState, useRef, useEffect, useCallback} from 'react';
import {
  View,
  Text,
  Image,
  TextInput,
  TouchableOpacity,
  FlatList,
  ScrollView,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  StatusBar,
} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {useNavigation, useFocusEffect} from '@react-navigation/native';
import LinearGradient from 'react-native-linear-gradient';
import Icon from 'react-native-vector-icons/Feather';
import BotIcon from 'react-native-vector-icons/MaterialCommunityIcons';
import Tts from 'react-native-tts';
import {LlamaService} from '../../../ai/LlamaService';
import {
  getSelectedModelId,
  getModelPath,
  isModelDownloaded,
  PRESET_MODELS,
  downloadModel,
  cancelDownload,
  setSelectedModel,
  deleteModel,
} from '../../../ai/LlamaModelManager';
import {
  getActiveSessionId,
  getSession,
  createSession,
  saveSession,
  setActiveSessionId,
} from '../../../ai/SessionManager';
import {
  findRelevantAnswers,
  buildReferenceMessage,
} from '../../../ai/knowledge/knowledgeRetrieval';

// Stitch-style navy palette for the chat surface (avatar / user bubble / send button)
const NAVY = '#1B2A4A';
const NAVY_DARK = '#12203B';

const DEFAULT_MODEL = PRESET_MODELS[0];

Tts.setDefaultLanguage('vi-VN');
Tts.setDefaultRate(0.5);
Tts.setDefaultPitch(1.0);

const stripThink = text => {
  let out = text.replace(/<think>[\s\S]*?<\/think>\n*/g, '');
  out = out.replace(/<think>[\s\S]*$/, '');
  return out.trimStart();
};

// Lightweight markdown parser: handles **bold** and *italic* inline spans.
const parseMd = text => {
  const parts = [];
  const re = /(\*\*(.+?)\*\*|\*([^*\n]+?)\*)/gs;
  let last = 0;
  let m;
  while ((m = re.exec(text)) !== null) {
    if (m.index > last) {
      parts.push({t: text.slice(last, m.index)});
    }
    if (m[2] !== undefined) {
      parts.push({t: m[2], bold: true});
    } else {
      parts.push({t: m[3], italic: true});
    }
    last = m.index + m[0].length;
  }
  if (last < text.length) {
    parts.push({t: text.slice(last)});
  }
  return parts;
};

const SYSTEM_PROMPT = `
Bạn là trợ lý tư vấn bệnh Tay Chân Miệng tại Việt Nam. Trả lời bằng tiếng Việt, ngắn gọn, dễ hiểu, tối đa 200 từ. Luôn đặt an toàn lên hàng đầu.
Nhiệm vụ & Nguyên tắc:
- Không chẩn đoán xác định, không kê đơn/liều lượng thuốc. 
- Chỉ dùng từ: "có thể là", "có dấu hiệu phù hợp với", "cần bác sĩ đánh giá".
- Nếu thiếu thông tin, hãy hỏi thêm triệu chứng.
- Nếu có phần "Thông tin y tế chính thức" được cung cấp bên dưới, PHẢI ưu tiên dựa vào đó để trả lời chính xác, không tự bịa số liệu khác.
Triệu chứng & Dấu hiệu:
- Thường gặp: Sốt, đau họng, loét miệng, biếng ăn, hồng ban/mụn nước ở lòng bàn tay/chân, mệt mỏi.
- Cần đi khám ngay: Sốt cao liên tục, ngủ li bì, giật mình, co giật, khó thở, nôn nhiều, không ăn uống được, mất nước.
Cấu trúc câu trả lời:
1. Nhận xét ngắn gọn thông tin người dùng.
2. Nêu khả năng/triệu chứng liên quan (dùng từ ngữ giảm nhẹ).
3. Hướng dẫn chăm sóc/theo dõi tại nhà.
4. Khuyến nghị đi khám ngay nếu có dấu hiệu nguy hiểm.
Ví dụ:
U: Con tôi sốt và có vài nốt ở lòng bàn tay.
A: Triệu chứng có thể phù hợp với bệnh Tay Chân Miệng, cần bác sĩ đánh giá thêm. Bạn nên theo dõi vết loét miệng, mụn nước ở bàn chân. Nếu trẻ sốt cao liên tục, giật mình, ngủ li bì hoặc khó thở, hãy đưa trẻ đến cơ sở y tế ngay.
/no_think
`;

const STATUS_TEXT = {
  checking: 'Đang kiểm tra...',
  load: 'Đang tải trợ lý AI...',
  warmup: 'Đang khởi động trợ lý AI...',
  error: 'Không tải được trợ lý AI. Vui lòng thử lại.',
};

const DEFAULT_TITLE = 'Cuộc trò chuyện mới';

const WELCOME_MSG = {
  id: 'welcome',
  role: 'assistant',
  content:
    'Xin chào! Tôi là **DiagAI**, trợ lý ảo chuyên về bệnh Tay Chân Miệng. Tôi có thể giúp bạn giải đáp thắc mắc về triệu chứng, cách chăm sóc và phòng ngừa bệnh tay chân miệng cho bé. Bạn cần tôi hỗ trợ gì không?',
};

const EMPTY_RESPONSE_FALLBACK =
  'Mình chưa nhận được đủ nội dung để trả lời. Bạn mô tả thêm triệu chứng hiện tại (sốt, loét miệng, mụn nước, ăn uống) để mình hỗ trợ chính xác hơn nhé.';

const MessageBubble = React.memo(
  ({item, isStreaming, isSpeaking, onSpeak, onStop}) => {
    const isUser = item.role === 'user';
    return (
      <View
        style={[
          styles.messageRow,
          isUser ? styles.messageRowUser : styles.messageRowAssistant,
        ]}>
        {!isUser && (
          <View style={styles.avatarContainer}>
            <View style={[styles.avatar, {backgroundColor: NAVY}]}>
              <BotIcon name="robot-happy" size={16} color="#fff" />
            </View>
          </View>
        )}
        <View style={styles.bubbleWrapper}>
          <View
            style={[
              styles.bubble,
              isUser ? styles.bubbleUser : styles.bubbleAssistant,
            ]}>
            {isUser ? (
              <Text style={[styles.bubbleText, styles.bubbleTextUser]}>
                {item.content}
              </Text>
            ) : (
              <Text style={styles.bubbleText}>
                {parseMd(item.content.replace(/^[-*] /gm, '• ')).map(
                  (part, i) => (
                    <Text
                      key={i}
                      style={
                        part.bold
                          ? styles.mdBold
                          : part.italic
                          ? styles.mdItalic
                          : undefined
                      }>
                      {part.t}
                    </Text>
                  ),
                )}
                {isStreaming && <Text style={styles.cursor}>▍</Text>}
              </Text>
            )}
          </View>
          {!isUser && !isStreaming && item.content.length > 0 && (
            <TouchableOpacity
              style={[styles.speakBtn, isSpeaking && styles.speakBtnActive]}
              onPress={() => (isSpeaking ? onStop() : onSpeak(item.content))}>
              <Icon
                name={isSpeaking ? 'volume-x' : 'volume-2'}
                size={13}
                color={isSpeaking ? '#e74c3c' : '#31a86f'}
              />
            </TouchableOpacity>
          )}
        </View>
      </View>
    );
  },
);

const ConsultScreen = () => {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [modelStatus, setModelStatus] = useState('checking');
  const [isGenerating, setIsGenerating] = useState(false);
  const [speakingId, setSpeakingId] = useState(null);
  const [sessionTitle, setSessionTitle] = useState(DEFAULT_TITLE);

  const [downloadState, setDownloadState] = useState({
    status: 'idle',
    percent: 0,
    error: null,
  });
  const [redownloadState, setRedownloadState] = useState({
    active: false,
    percent: 0,
    error: null,
  });

  const flatListRef = useRef(null);
  const conversationRef = useRef([]);
  const streamingIdRef = useRef(null);
  const sessionIdRef = useRef(null);
  const cancelledRef = useRef(false);

  const loadSession = useCallback(async () => {
    const activeId = await getActiveSessionId();
    if (activeId && activeId === sessionIdRef.current) {
      return;
    }

    let session;
    if (activeId) {
      session = await getSession(activeId);
    }
    if (!session) {
      session = await createSession();
    }

    sessionIdRef.current = session.id;
    await setActiveSessionId(session.id);
    setSessionTitle(session.title || DEFAULT_TITLE);

    const saved = session.messages || [];
    setMessages(saved.length === 0 ? [WELCOME_MSG] : saved);
    conversationRef.current = session.history || [];
  }, []);

  const doInit = useCallback(async () => {
    cancelledRef.current = false;
    setModelStatus('checking');
    try {
      const selectedId = await getSelectedModelId();
      if (cancelledRef.current) {
        return;
      }
      if (!selectedId) {
        setModelStatus('no_model');
        return;
      }

      let preset = PRESET_MODELS.find(m => m.id === selectedId);
      if (!preset && !selectedId.startsWith('custom_')) {
        preset = PRESET_MODELS[0];
        await setSelectedModel(preset.id);
      }
      const filename = preset
        ? preset.filename
        : selectedId.startsWith('custom_')
        ? selectedId.slice(7)
        : selectedId;

      const modelPath = getModelPath(filename);
      const fileExists = await isModelDownloaded(filename);
      if (!fileExists) {
        setModelStatus('no_model');
        return;
      }

      if (!LlamaService.isReadyFor(modelPath)) {
        conversationRef.current = [];
        sessionIdRef.current = null;
        if (!cancelledRef.current) {
          setMessages([]);
        }

        await LlamaService.initialize(
          modelPath,
          status => {
            if (!cancelledRef.current) {
              setModelStatus(status);
            }
          },
          [
            {role: 'system', content: SYSTEM_PROMPT},
            {role: 'user', content: 'Xin chào'},
          ],
        );
      }

      if (cancelledRef.current) {
        return;
      }
      setModelStatus('ready');
      await loadSession();
    } catch (e) {
      console.error('[ConsultScreen]', e);
      if (!cancelledRef.current) {
        setModelStatus('error');
      }
    }
  }, [loadSession]);

  const handleRedownload = useCallback(async () => {
    const modelId = await getSelectedModelId();
    const model = PRESET_MODELS.find(m => m.id === modelId) ?? PRESET_MODELS[0];
    try {
      await LlamaService.release();
      await deleteModel(model.filename);
    } catch (_) {}
    setRedownloadState({active: true, percent: 0, error: null});
    setModelStatus('loading');
    downloadModel(
      model,
      ({percent}) => setRedownloadState(s => ({...s, percent})),
      async () => {
        setRedownloadState({active: false, percent: 100, error: null});
        cancelledRef.current = false;
        await doInit();
      },
      err =>
        setRedownloadState({
          active: false,
          percent: 0,
          error: err?.message ?? 'Lỗi tải xuống',
        }),
    );
  }, [doInit]);

  useFocusEffect(
    useCallback(() => {
      doInit();
      return () => {
        cancelledRef.current = true;
      };
    }, [doInit]),
  );

  const handleDownloadDefault = useCallback(() => {
    setDownloadState({status: 'downloading', percent: 0, error: null});
    downloadModel(
      DEFAULT_MODEL,
      ({percent}) =>
        setDownloadState(prev => ({...prev, percent: Math.round(percent)})),
      async () => {
        setDownloadState({status: 'idle', percent: 100, error: null});
        await setSelectedModel(DEFAULT_MODEL.id);
        doInit();
      },
      err =>
        setDownloadState({
          status: 'error',
          percent: 0,
          error: err?.message ?? 'Lỗi tải xuống',
        }),
    );
  }, [doInit]);

  const handleCancelDownload = useCallback(() => {
    cancelDownload(DEFAULT_MODEL.id);
    setDownloadState({status: 'idle', percent: 0, error: null});
  }, []);

  useEffect(() => {
    const finishSub = Tts.addEventListener('tts-finish', () =>
      setSpeakingId(null),
    );
    const cancelSub = Tts.addEventListener('tts-cancel', () =>
      setSpeakingId(null),
    );
    return () => {
      finishSub.remove();
      cancelSub.remove();
      Tts.stop();
    };
  }, []);

  const speakMessage = useCallback((id, text) => {
    Tts.stop();
    setSpeakingId(id);
    Tts.speak(text);
  }, []);

  const stopSpeaking = useCallback(() => {
    Tts.stop();
    setSpeakingId(null);
  }, []);

  const scrollToBottom = useCallback(() => {
    setTimeout(() => flatListRef.current?.scrollToEnd({animated: true}), 100);
  }, []);

  const handleNewSession = useCallback(async () => {
    if (isGenerating) {
      return;
    }
    sessionIdRef.current = null;
    const session = await createSession();
    sessionIdRef.current = session.id;
    setSessionTitle(DEFAULT_TITLE);
    setMessages([WELCOME_MSG]);
    conversationRef.current = [];
  }, [isGenerating]);

  const sendMessage = async () => {
    const text = input.trim();
    if (!text || isGenerating || modelStatus !== 'ready') {
      return;
    }

    setInput('');

    const userId = Date.now().toString();
    const assistantId = (Date.now() + 1).toString();
    streamingIdRef.current = assistantId;

    const userMsg = {id: userId, role: 'user', content: text};
    const assistantMsg = {id: assistantId, role: 'assistant', content: ''};

    const newMessages = [...messages, userMsg, assistantMsg];
    setMessages(newMessages);
    conversationRef.current = [
      ...conversationRef.current,
      {role: 'user', content: text},
    ];

    setIsGenerating(true);
    scrollToBottom();

    let fullResponse = '';

    // Retrieve the most relevant Q&A from the offline HFMD knowledge base
    // (Bộ Y tế/HCDC) for this specific message, and inject it as a short,
    // one-turn reference so the small on-device model answers accurately
    // instead of relying only on its own (unreliable) memorized knowledge.
    const relevantAnswers = findRelevantAnswers(text, 2);
    const referenceMsg = buildReferenceMessage(relevantAnswers);
    const promptMessages = [
      {role: 'system', content: SYSTEM_PROMPT},
      ...(referenceMsg ? [referenceMsg] : []),
      ...conversationRef.current,
    ];

    try {
      await LlamaService.complete(promptMessages, token => {
        fullResponse += token;
        const display = stripThink(fullResponse);
        setMessages(prev =>
          prev.map(m => (m.id === assistantId ? {...m, content: display} : m)),
        );
      });

      const strippedResponse = stripThink(fullResponse).trim();
      const safeResponse = strippedResponse || EMPTY_RESPONSE_FALLBACK;

      setMessages(prev =>
        prev.map(m =>
          m.id === assistantId ? {...m, content: safeResponse} : m,
        ),
      );

      conversationRef.current = [
        ...conversationRef.current,
        {role: 'assistant', content: safeResponse},
      ];

      let newTitle = sessionTitle;
      if (
        sessionTitle === DEFAULT_TITLE &&
        conversationRef.current.length === 2
      ) {
        newTitle = text.length > 35 ? text.slice(0, 35) + '…' : text;
        setSessionTitle(newTitle);
      }

      if (sessionIdRef.current) {
        const finalMessages = newMessages.map(m =>
          m.id === assistantId ? {...m, content: safeResponse} : m,
        );
        await saveSession({
          id: sessionIdRef.current,
          title: newTitle,
          messages: finalMessages,
          history: conversationRef.current,
          createdAt: Date.now(),
          updatedAt: Date.now(),
        });
      }
    } catch (e) {
      console.error('[ConsultScreen] completion error:', e);
      setMessages(prev =>
        prev.map(m =>
          m.id === assistantId
            ? {...m, content: 'Xin lỗi, có lỗi xảy ra. Vui lòng thử lại.'}
            : m,
        ),
      );
    } finally {
      streamingIdRef.current = null;
      setIsGenerating(false);
      scrollToBottom();
    }
  };

  const renderMessage = ({item}) => (
    <MessageBubble
      item={item}
      isStreaming={isGenerating && item.id === streamingIdRef.current}
      isSpeaking={speakingId === item.id}
      onSpeak={text => speakMessage(item.id, text)}
      onStop={stopSpeaking}
    />
  );

  const isLoading =
    modelStatus === 'checking' ||
    modelStatus === 'loading' ||
    modelStatus === 'load' ||
    modelStatus === 'warmup';

  const headerSubtitle =
    modelStatus === 'ready'
      ? 'Trợ lý AI · Hoạt động offline'
      : modelStatus === 'no_model'
      ? 'Chưa chọn trợ lý AI'
      : modelStatus === 'error'
      ? 'Lỗi tải trợ lý AI'
      : 'Đang khởi động...';

  return (
    <View
      style={[
        styles.container,
        {paddingBottom: Platform.OS === 'ios' ? 55 : 70},
      ]}>
      <StatusBar barStyle="dark-content" backgroundColor="#216f67" />

      <LinearGradient
        colors={['#216f67', '#31a86f']}
        style={[styles.header, {paddingTop: insets.top + 10}]}>
        <View style={styles.headerContent}>
          <View style={styles.headerIcon}>
            <Icon name="message-circle" size={20} color="#fff" />
          </View>
          <View style={styles.headerText}>
            <Text style={styles.headerTitle} numberOfLines={1}>
              {/* {sessionTitle} */}
              Trợ lý AI
            </Text>
            {/* <Text style={styles.headerSubtitle}>{headerSubtitle}</Text> */}
          </View>
          {messages.length > 0 && (
            <TouchableOpacity
              style={styles.headerBtn}
              onPress={handleNewSession}
              disabled={isGenerating}>
              <Icon name="plus" size={18} color="rgba(255,255,255,0.9)" />
            </TouchableOpacity>
          )}
          <TouchableOpacity
            style={styles.headerBtn}
            onPress={() => navigation.navigate('SessionListScreen')}>
            <Icon name="clock" size={18} color="rgba(255,255,255,0.9)" />
          </TouchableOpacity>
          {/* <TouchableOpacity
            style={styles.headerBtn}
            onPress={() => navigation.navigate('ModelManagerScreen')}>
            <Icon name="settings" size={18} color="rgba(255,255,255,0.9)" />
          </TouchableOpacity> */}
        </View>
      </LinearGradient>

      {isLoading && (
        <View style={styles.loadingBanner}>
          <ActivityIndicator size="small" color="#31a86f" />
          <View style={{flex: 1}}>
            <Text style={styles.loadingText}>
              {redownloadState.active
                ? `Đang tải model... ${redownloadState.percent}%`
                : STATUS_TEXT[modelStatus] ?? 'Đang khởi động...'}
            </Text>
            {redownloadState.active && (
              <View style={styles.redownloadTrack}>
                <View
                  style={[
                    styles.redownloadFill,
                    {width: `${redownloadState.percent}%`},
                  ]}
                />
              </View>
            )}
          </View>
        </View>
      )}

      {modelStatus === 'error' && (
        <View style={styles.errorBanner}>
          <Icon name="alert-circle" size={16} color="#e74c3c" />
          <Text style={styles.errorBannerText}>{STATUS_TEXT.error}</Text>
          {redownloadState.active ? (
            <View style={styles.redownloadProgress}>
              <ActivityIndicator size="small" color="#1a7fc1" />
              <Text style={styles.redownloadPct}>
                {redownloadState.percent}%
              </Text>
            </View>
          ) : (
            <TouchableOpacity
              style={styles.redownloadBtn}
              onPress={handleRedownload}>
              <Icon name="refresh-cw" size={12} color="#fff" />
              <Text style={styles.redownloadBtnTxt}>Tải lại</Text>
            </TouchableOpacity>
          )}
          {redownloadState.error ? (
            <Text style={styles.redownloadErr}>{redownloadState.error}</Text>
          ) : null}
        </View>
      )}

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 0}>
        {modelStatus === 'no_model' ? (
          <View style={styles.dimOverlayContainer}>
            {/* <BotIcon
              name="robot-outline"
              size={190}
              color="rgba(27,42,74,0.05)"
              style={styles.dimBgIcon}
            /> */}
            {/* <Text style={styles.dimHeadline}>Tải thư viện cho trợ lý AI</Text> */}
            <View style={styles.dimCard}>
              <View style={styles.downloadCardHeader}>
                <View style={styles.downloadCardIcon}>
                  <BotIcon name="robot-happy-outline" size={26} color="#fff" />
                </View>
                <View style={styles.downloadCardInfo}>
                  <Text style={styles.downloadCardTitle}>
                    {'Tải thư viện cho trợ lý AI'}
                  </Text>
                  {/* <Text style={styles.downloadCardDesc} numberOfLines={2}>
                    {DEFAULT_MODEL.description}
                  </Text> */}
                </View>
                <Text style={styles.downloadCardSize}>
                  {DEFAULT_MODEL.sizeLabel}
                </Text>
              </View>

              {/* Progress bar - always visible */}
              <View style={styles.downloadProgressTrack}>
                <View
                  style={[
                    styles.downloadProgressFill,
                    {width: `${downloadState.percent}%`},
                  ]}
                />
              </View>

              <View style={styles.downloadRow}>
                <Text style={styles.downloadPercentText}>
                  {downloadState.status === 'downloading'
                    ? `${downloadState.percent}%`
                    : downloadState.percent === 100
                    ? 'Hoàn tất'
                    : '0%'}
                </Text>
                {downloadState.status === 'downloading' ? (
                  <TouchableOpacity
                    style={styles.cancelDownloadBtn}
                    onPress={handleCancelDownload}>
                    <Icon name="x" size={13} color="#e74c3c" />
                    <Text style={styles.cancelDownloadText}>Huỷ</Text>
                  </TouchableOpacity>
                ) : (
                  <TouchableOpacity
                    style={styles.startDownloadBtn}
                    onPress={handleDownloadDefault}>
                    <Icon name="download" size={13} color="#fff" />
                    <Text style={styles.startDownloadText}>
                      {downloadState.status === 'error'
                        ? 'Thử lại'
                        : 'Tải xuống'}
                    </Text>
                  </TouchableOpacity>
                )}
              </View>

              {downloadState.error && (
                <Text style={styles.downloadErrorText}>
                  {downloadState.error}
                </Text>
              )}
            </View>
          </View>
        ) : messages.length <= 1 && modelStatus === 'ready' ? (
          /* Initial state: welcome bubble trên + icon bot giữa */
          <View style={styles.flex}>
            <View style={styles.welcomeBubbleWrap}>
              <MessageBubble
                item={WELCOME_MSG}
                isStreaming={false}
                isSpeaking={false}
                onSpeak={() => {}}
                onStop={() => {}}
              />
            </View>
            <View style={styles.emptyCenter}>
              <Image
                source={require('../../../asset/Image/11184177.gif')}
                style={styles.emptyGif}
                resizeMode="contain"
              />
            </View>
          </View>
        ) : (
          <FlatList
            ref={flatListRef}
            data={messages}
            keyExtractor={item => item.id}
            renderItem={renderMessage}
            contentContainerStyle={[
              styles.messageList,
              {paddingBottom: insets.bottom + 80},
            ]}
            onContentSizeChange={scrollToBottom}
            showsVerticalScrollIndicator={false}
            extraData={isGenerating}
          />
        )}

        {/* Câu hỏi gợi ý - sát trên input khi chưa chat */}
        {/* {modelStatus === 'ready' && messages.length <= 1 && (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.suggestionsBar}
            contentContainerStyle={styles.suggestionsBarContent}>
            {[
              {q: 'Cách chăm sóc trẻ tại nhà?', icon: 'shield-check-outline', tone: 'teal'},
              {q: 'Khi nào cần đưa trẻ đến bệnh viện?', icon: 'alert-circle-outline', tone: 'coral'},
              {q: 'Triệu chứng bệnh tay chân miệng là gì?', icon: 'clipboard-pulse-outline', tone: 'teal'},
            ].map((item, i) => (
              <TouchableOpacity
                key={i}
                style={[
                  styles.suggestionChip,
                  item.tone === 'teal' ? styles.suggestionChipTeal : styles.suggestionChipCoral,
                ]}
                onPress={() => setInput(item.q)}>
                <BotIcon
                  name={item.icon}
                  size={15}
                  color={item.tone === 'teal' ? '#0f8a72' : '#d9694a'}
                />
                <Text
                  style={[
                    styles.suggestionText,
                    item.tone === 'teal' ? styles.suggestionTextTeal : styles.suggestionTextCoral,
                  ]}>
                  {item.q}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        )} */}

        {/* Quick reply chips - khi đang chat */}
        {modelStatus === 'ready' && !isGenerating && (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.quickRepliesBar}
            contentContainerStyle={styles.quickRepliesContent}>
            {[
              {
                q: 'Bệnh tay chân miệng là gì?',
                icon: 'shield-check-outline',
                tone: 'teal',
              },
              {
                q: 'Cách phòng chống bệnh tay chân miệng',
                icon: 'shield-check-outline',
                tone: 'coral',
              },
              {
                q: 'Cách chăm sóc trẻ tại nhà?',
                icon: 'shield-check-outline',
                tone: 'teal',
              },
              {
                q: 'Khi nào cần đưa trẻ đến bệnh viện?',
                icon: 'alert-circle-outline',
                tone: 'coral',
              },
            ].map((item, i) => (
              <TouchableOpacity
                key={i}
                style={[
                  styles.suggestionChip,
                  styles.quickReplyChip,
                  item.tone === 'teal'
                    ? styles.suggestionChipTeal
                    : styles.suggestionChipCoral,
                ]}
                onPress={() => setInput(item.q)}>
                <BotIcon
                  name={item.icon}
                  size={15}
                  color={item.tone === 'teal' ? '#0f8a72' : '#d9694a'}
                />
                <Text
                  numberOfLines={1}
                  style={[
                    styles.suggestionText,
                    item.tone === 'teal'
                      ? styles.suggestionTextTeal
                      : styles.suggestionTextCoral,
                  ]}>
                  {item.q}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        )}

        <View style={[styles.inputBar, {paddingBottom: insets.bottom + 8}]}>
          <View style={styles.inputContainer}>
            <TextInput
              style={[
                styles.textInput,
                Platform.OS === 'ios' && {
                  alignSelf: 'center',
                },
              ]}
              value={input}
              onChangeText={setInput}
              placeholder={
                modelStatus !== 'ready'
                  ? 'Đang tải trợ lý...'
                  : 'Nhập tin nhắn...'
              }
              placeholderTextColor="rgba(27,42,74,0.4)"
              multiline
              maxLength={500}
              editable={modelStatus === 'ready' && !isGenerating}
              onSubmitEditing={sendMessage}
            />
            {isGenerating ? (
              <TouchableOpacity
                style={styles.stopButton}
                onPress={() => LlamaService.stopCompletion()}>
                <Icon name="square" size={18} color="#e74c3c" />
              </TouchableOpacity>
            ) : (
              <TouchableOpacity
                style={[
                  styles.sendButton,
                  (!input.trim() || modelStatus !== 'ready') &&
                    styles.sendButtonDisabled,
                ]}
                onPress={sendMessage}
                disabled={!input.trim() || modelStatus !== 'ready'}>
                <LinearGradient
                  colors={
                    input.trim() && modelStatus === 'ready'
                      ? [NAVY, NAVY_DARK]
                      : ['#ccc', '#ccc']
                  }
                  style={styles.sendGradient}>
                  <Icon name="send" size={16} color="#fff" />
                </LinearGradient>
              </TouchableOpacity>
            )}
          </View>
        </View>
      </KeyboardAvoidingView>
    </View>
  );
};

const styles = StyleSheet.create({
  flex: {flex: 1},
  container: {flex: 1, backgroundColor: '#f8faf9'},
  header: {paddingHorizontal: 16, paddingBottom: 14},
  headerContent: {flexDirection: 'row', alignItems: 'center', gap: 8},
  headerIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: 'rgba(255,255,255,0.2)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerText: {flex: 1},
  headerTitle: {fontSize: 18, fontWeight: '700', color: '#fff'},
  headerSubtitle: {fontSize: 10, color: 'rgba(255,255,255,0.8)', marginTop: 1},
  headerBtn: {
    width: 32,
    height: 32,
    borderRadius: 9,
    backgroundColor: 'rgba(255,255,255,0.18)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: '#eafaf2',
    paddingHorizontal: 16,
    paddingVertical: 10,
    gap: 10,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(49,168,111,0.15)',
  },
  loadingText: {fontSize: 13, color: '#216f67', lineHeight: 18},
  redownloadTrack: {
    height: 4,
    backgroundColor: '#c8e6c9',
    borderRadius: 2,
    marginTop: 5,
    overflow: 'hidden',
  },
  redownloadFill: {
    height: '100%',
    backgroundColor: '#31a86f',
    borderRadius: 2,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fdf0f0',
    paddingHorizontal: 16,
    paddingVertical: 10,
    gap: 8,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(231,76,60,0.15)',
  },
  errorBannerText: {flex: 1, fontSize: 13, color: '#e74c3c'},
  redownloadBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#1a7fc1',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  redownloadBtnTxt: {fontSize: 12, fontWeight: '700', color: '#fff'},
  redownloadProgress: {flexDirection: 'row', alignItems: 'center', gap: 5},
  redownloadPct: {fontSize: 12, color: '#1a7fc1', fontWeight: '600'},
  redownloadErr: {fontSize: 11, color: '#e74c3c', marginTop: 2},
  messageList: {paddingHorizontal: 12, paddingTop: 12},
  messageRow: {flexDirection: 'row', marginBottom: 12, alignItems: 'flex-end'},
  messageRowUser: {justifyContent: 'flex-end'},
  messageRowAssistant: {justifyContent: 'flex-start'},
  bubbleWrapper: {
    flexDirection: 'column',
    alignItems: 'flex-start',
    maxWidth: '78%',
  },
  avatarContainer: {marginRight: 6, marginBottom: 2},
  avatar: {
    width: 28,
    height: 28,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
  },
  bubble: {paddingHorizontal: 13, paddingVertical: 9, borderRadius: 16},
  speakBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    marginTop: 4,
    marginLeft: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 10,
    backgroundColor: 'rgba(49,168,111,0.08)',
    gap: 4,
  },
  speakBtnActive: {backgroundColor: 'rgba(231,76,60,0.08)'},
  bubbleUser: {backgroundColor: NAVY, borderBottomRightRadius: 4},
  bubbleAssistant: {
    backgroundColor: '#fff',
    borderBottomLeftRadius: 4,
    shadowColor: '#000',
    shadowOffset: {width: 0, height: 1},
    shadowOpacity: 0.06,
    shadowRadius: 3,
    elevation: 1,
  },
  bubbleText: {fontSize: 14.5, color: '#1a2e25', lineHeight: 21},
  bubbleTextUser: {color: '#fff'},
  mdBold: {fontWeight: '700'},
  mdItalic: {fontStyle: 'italic'},
  cursor: {color: '#31a86f', fontWeight: '700'},
  inputBar: {
    backgroundColor: '#fff',
    paddingTop: 10,
    paddingHorizontal: 12,
    // borderTopWidth: 1,
    // borderTopColor: 'rgba(33,111,103,0.1)',
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    backgroundColor: '#f2f4f8',
    borderRadius: 22,
    paddingHorizontal: 14,
    paddingVertical: 6,
    // borderWidth: 1,
    borderColor: 'rgba(27,42,74,0.15)',
  },
  quickRepliesBar: {
    backgroundColor: '#fff',
    paddingTop: 8,
    // paddingBottom: 8,
    height: 60,
    flexGrow: 0,
  },
  quickRepliesContent: {
    paddingHorizontal: 12,
    gap: 8,
    flexDirection: 'row',
    alignItems: 'center',
  },
  quickReplyChip: {
    marginBottom: 0,
  },
  textInput: {
    flex: 1,
    fontSize: 14.5,
    color: '#1a2e25',
    maxHeight: 100,
    paddingTop: 4,
    paddingBottom: 4,
    textAlignVertical: 'top',
  },
  sendButton: {marginLeft: 8, marginBottom: 2},
  sendButtonDisabled: {opacity: 0.5},
  sendGradient: {
    width: 34,
    height: 34,
    borderRadius: 17,
    justifyContent: 'center',
    alignItems: 'center',
  },
  stopButton: {
    marginLeft: 8,
    marginBottom: 2,
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#fdf0f0',
    justifyContent: 'center',
    alignItems: 'center',
  },
  welcomeBubbleWrap: {
    paddingHorizontal: 12,
    paddingTop: 12,
  },
  emptyCenter: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyIconWrap: {
    width: 56,
    height: 56,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
  },
  emptyGif: {
    width: 150,
    height: 150,
    borderRadius: 180,
  },
  suggestionsBar: {
    paddingBottom: 8,
    height: 50,
  },
  suggestionsBarContent: {
    paddingHorizontal: 12,
    gap: 8,
    flexDirection: 'row',
    alignItems: 'center',
  },
  suggestionChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderWidth: 1,
    alignSelf: 'flex-start',
  },
  suggestionChipTeal: {
    backgroundColor: '#E4F7F1',
    borderColor: 'rgba(15,138,114,0.25)',
  },
  suggestionChipCoral: {
    backgroundColor: '#FCEAE3',
    borderColor: 'rgba(217,105,74,0.25)',
  },
  suggestionText: {fontSize: 13, fontWeight: '600'},
  suggestionTextTeal: {color: '#0f8a72'},
  suggestionTextCoral: {color: '#d9694a'},

  // ===== "NO MODEL" DIMMED OVERLAY =====
  dimOverlayContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
    backgroundColor: '#eef1f6',
  },
  dimBgIcon: {position: 'absolute', top: '15%'},
  dimHeadline: {
    fontSize: 15,
    fontWeight: '700',
    color: NAVY,
    marginBottom: 18,
    textAlign: 'center',
  },
  dimCard: {
    width: '100%',
    backgroundColor: '#fff',
    borderRadius: 20,
    paddingVertical: 24,
    paddingHorizontal: 18,
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: {width: 0, height: 4},
    shadowOpacity: 0.1,
    shadowRadius: 10,
  },

  // ===== DOWNLOAD CARD INNER =====
  downloadCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 12,
  },
  downloadCardIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: NAVY,
    justifyContent: 'center',
    alignItems: 'center',
  },
  downloadCardInfo: {flex: 1},
  downloadCardTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#1a2e25',
    marginBottom: 2,
  },
  downloadCardDesc: {
    fontSize: 12,
    color: '#666',
    lineHeight: 16,
  },
  downloadCardSize: {
    fontSize: 12,
    fontWeight: '600',
    color: '#31a86f',
  },
  downloadProgressTrack: {
    height: 6,
    backgroundColor: 'rgba(27,42,74,0.1)',
    borderRadius: 3,
    overflow: 'hidden',
    marginBottom: 8,
  },
  downloadProgressFill: {
    height: '100%',
    backgroundColor: NAVY,
    borderRadius: 3,
  },
  downloadRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  downloadPercentText: {
    fontSize: 12,
    fontWeight: '600',
    color: NAVY,
  },
  startDownloadBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: NAVY,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  startDownloadText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#fff',
  },
  cancelDownloadBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(231,76,60,0.1)',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  cancelDownloadText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#e74c3c',
  },
  downloadErrorText: {
    fontSize: 11,
    color: '#e74c3c',
    marginTop: 6,
  },
});

export default ConsultScreen;
