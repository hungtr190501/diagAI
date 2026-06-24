import React, {useState, useRef, useEffect, useCallback} from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  FlatList,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  StatusBar,
} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import LinearGradient from 'react-native-linear-gradient';
import Icon from 'react-native-vector-icons/Feather';
import Tts from 'react-native-tts';
import {LlamaService} from '../../../ai/LlamaService';

Tts.setDefaultLanguage('vi-VN');
Tts.setDefaultRate(0.5);
Tts.setDefaultPitch(1.0);

// Remove <think>...</think> blocks. While streaming, also hides partial unclosed block.
const stripThink = text => {
  let out = text.replace(/<think>[\s\S]*?<\/think>\n*/g, '');
  out = out.replace(/<think>[\s\S]*$/, '');
  return out.trimStart();
};

const SYSTEM_PROMPT =
  'Bạn là trợ lý y tế, hỗ trợ tư vấn sức khỏe về bệnh tay chân miệng (HFMD) và các bệnh da liễu thông thường. Trả lời bằng tiếng Việt, ngắn gọn, dễ hiểu. Nhắc người dùng đến gặp bác sĩ khi cần thiết. /no_think';

const STATUS_TEXT = {
  copy: 'Đang sao chép mô hình AI vào thiết bị...\n(Chỉ lần đầu, có thể mất vài phút)',
  load: 'Đang tải mô hình AI...',
  error: 'Không tải được mô hình. Vui lòng kiểm tra file model.',
};

const MessageBubble = React.memo(({item, isStreaming, isSpeaking, onSpeak, onStop}) => {
  const isUser = item.role === 'user';
  return (
    <View
      style={[
        styles.messageRow,
        isUser ? styles.messageRowUser : styles.messageRowAssistant,
      ]}>
      {!isUser && (
        <View style={styles.avatarContainer}>
          <LinearGradient colors={['#216f67', '#31a86f']} style={styles.avatar}>
            <Icon name="cpu" size={14} color="#fff" />
          </LinearGradient>
        </View>
      )}
      <View style={styles.bubbleWrapper}>
        <View
          style={[
            styles.bubble,
            isUser ? styles.bubbleUser : styles.bubbleAssistant,
          ]}>
          <Text style={[styles.bubbleText, isUser && styles.bubbleTextUser]}>
            {item.content}
            {isStreaming && !isUser && <Text style={styles.cursor}>▍</Text>}
          </Text>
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
});

const ConsultScreen = () => {
  const insets = useSafeAreaInsets();
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [modelStatus, setModelStatus] = useState(
    LlamaService.isReady() ? 'ready' : null,
  );
  const [isGenerating, setIsGenerating] = useState(false);
  const [speakingId, setSpeakingId] = useState(null);
  const flatListRef = useRef(null);
  const conversationRef = useRef([]);
  const streamingIdRef = useRef(null);

  useEffect(() => {
    if (LlamaService.isReady()) return;
    LlamaService.initialize(status => setModelStatus(status))
      .then(() => setModelStatus('ready'))
      .catch(e => {
        console.error('[ConsultScreen]', e);
        setModelStatus('error');
      });
  }, []);

  useEffect(() => {
    const finishSub = Tts.addEventListener('tts-finish', () => setSpeakingId(null));
    const cancelSub = Tts.addEventListener('tts-cancel', () => setSpeakingId(null));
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

  const sendMessage = async () => {
    const text = input.trim();
    if (!text || isGenerating || modelStatus !== 'ready') return;

    setInput('');

    const userId = Date.now().toString();
    const assistantId = (Date.now() + 1).toString();
    streamingIdRef.current = assistantId;

    const userMsg = {id: userId, role: 'user', content: text};
    const assistantMsg = {id: assistantId, role: 'assistant', content: ''};

    setMessages(prev => [...prev, userMsg, assistantMsg]);
    conversationRef.current = [
      ...conversationRef.current,
      {role: 'user', content: text},
    ];

    setIsGenerating(true);
    scrollToBottom();

    let fullResponse = '';

    try {
      const apiMessages = [
        {role: 'system', content: SYSTEM_PROMPT},
        ...conversationRef.current,
      ];

      await LlamaService.complete(apiMessages, token => {
        fullResponse += token;
        const display = stripThink(fullResponse);
        setMessages(prev =>
          prev.map(m => (m.id === assistantId ? {...m, content: display} : m)),
        );
      });

      conversationRef.current = [
        ...conversationRef.current,
        {role: 'assistant', content: fullResponse},
      ];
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

  const stopGeneration = () => {
    LlamaService.stopCompletion();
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

  const isLoading = modelStatus === 'copy' || modelStatus === 'load';

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#216f67" />

      {/* Header */}
      <LinearGradient
        colors={['#216f67', '#31a86f']}
        style={[styles.header, {paddingTop: insets.top + 10}]}>
        <View style={styles.headerContent}>
          <View style={styles.headerIcon}>
            <Icon name="message-circle" size={20} color="#fff" />
          </View>
          <View>
            <Text style={styles.headerTitle}>Tư vấn AI</Text>
            <Text style={styles.headerSubtitle}>
              {modelStatus === 'ready'
                ? 'Chạy trực tiếp trên thiết bị, không cần kết nối mạng'
                : modelStatus === 'error'
                ? 'Lỗi tải mô hình'
                : 'Đang khởi động...'}
            </Text>
          </View>
        </View>
      </LinearGradient>

      {/* Loading overlay */}
      {isLoading && (
        <View style={styles.loadingBanner}>
          <ActivityIndicator size="small" color="#31a86f" />
          <Text style={styles.loadingText}>{STATUS_TEXT[modelStatus]}</Text>
        </View>
      )}

      {modelStatus === 'error' && (
        <View style={styles.errorBanner}>
          <Icon name="alert-circle" size={16} color="#e74c3c" />
          <Text style={styles.errorText}>{STATUS_TEXT.error}</Text>
        </View>
      )}

      {/* Messages */}
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={0}>
        {messages.length === 0 && modelStatus === 'ready' ? (
          <View style={styles.emptyState}>
            <LinearGradient
              colors={['#216f67', '#31a86f']}
              style={styles.emptyIcon}>
              <Icon name="message-circle" size={28} color="#fff" />
            </LinearGradient>
            <Text style={styles.emptyTitle}>Hỏi về sức khỏe</Text>
            <Text style={styles.emptySubtitle}>
              Tôi có thể hỗ trợ tư vấn về bệnh tay chân miệng và các bệnh da
              liễu thông thường.
            </Text>
            <View style={styles.suggestions}>
              {[
                'Triệu chứng bệnh tay chân miệng là gì?',
                'Cách phòng ngừa HFMD cho trẻ?',
                'Khi nào cần đưa trẻ đến bệnh viện?',
              ].map((q, i) => (
                <TouchableOpacity
                  key={i}
                  style={styles.suggestionChip}
                  onPress={() => {
                    setInput(q);
                  }}>
                  <Text style={styles.suggestionText}>{q}</Text>
                </TouchableOpacity>
              ))}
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

        {/* Input bar */}
        <View style={[styles.inputBar, {paddingBottom: insets.bottom + 8}]}>
          <View style={styles.inputContainer}>
            <TextInput
              style={styles.textInput}
              value={input}
              onChangeText={setInput}
              placeholder={
                modelStatus !== 'ready'
                  ? 'Đang tải mô hình...'
                  : 'Nhập câu hỏi...'
              }
              placeholderTextColor="rgba(33,111,103,0.45)"
              multiline
              maxLength={500}
              editable={modelStatus === 'ready' && !isGenerating}
              onSubmitEditing={sendMessage}
            />
            {isGenerating ? (
              <TouchableOpacity
                style={styles.stopButton}
                onPress={stopGeneration}>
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
                      ? ['#216f67', '#31a86f']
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
  container: {flex: 1, backgroundColor: '#f8faf9', paddingBottom: 70},
  header: {
    paddingHorizontal: 16,
    paddingBottom: 14,
  },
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
  loadingText: {
    flex: 1,
    fontSize: 13,
    color: '#216f67',
    lineHeight: 18,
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
  errorText: {flex: 1, fontSize: 13, color: '#e74c3c'},
  messageList: {paddingHorizontal: 12, paddingTop: 12},
  messageRow: {
    flexDirection: 'row',
    marginBottom: 12,
    alignItems: 'flex-end',
  },
  messageRowUser: {justifyContent: 'flex-end'},
  messageRowAssistant: {justifyContent: 'flex-start'},
  bubbleWrapper: {flexDirection: 'column', alignItems: 'flex-start', maxWidth: '78%'},
  avatarContainer: {marginRight: 6, marginBottom: 2},
  avatar: {
    width: 28,
    height: 28,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
  },
  bubble: {
    paddingHorizontal: 13,
    paddingVertical: 9,
    borderRadius: 16,
  },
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
  speakBtnActive: {
    backgroundColor: 'rgba(231,76,60,0.08)',
  },
  bubbleUser: {
    backgroundColor: '#31a86f',
    borderBottomRightRadius: 4,
  },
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
  cursor: {color: '#31a86f', fontWeight: '700'},
  inputBar: {
    backgroundColor: '#fff',
    paddingTop: 10,
    paddingHorizontal: 12,
    borderTopWidth: 1,
    borderTopColor: 'rgba(33,111,103,0.1)',
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    backgroundColor: '#f0f7f4',
    borderRadius: 22,
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: 'rgba(49,168,111,0.2)',
  },
  textInput: {
    flex: 1,
    fontSize: 14.5,
    color: '#1a2e25',
    maxHeight: 100,
    paddingTop: 4,
    paddingBottom: 4,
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
  emptyState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 28,
    paddingBottom: 60,
  },
  emptyIcon: {
    width: 64,
    height: 64,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1a2e25',
    marginBottom: 8,
  },
  emptySubtitle: {
    fontSize: 14,
    color: '#666',
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 24,
  },
  suggestions: {gap: 8, width: '100%'},
  suggestionChip: {
    backgroundColor: '#fff',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: 'rgba(49,168,111,0.25)',
  },
  suggestionText: {fontSize: 13.5, color: '#216f67'},
});

export default ConsultScreen;
