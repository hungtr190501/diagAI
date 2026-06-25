import AsyncStorage from '@react-native-async-storage/async-storage';

const SESSIONS_INDEX_KEY = '@chat_sessions';
const SESSION_PREFIX = '@session_';
const ACTIVE_SESSION_KEY = '@active_session';

const sessionKey = id => `${SESSION_PREFIX}${id}`;

export async function getSessions() {
  const raw = await AsyncStorage.getItem(SESSIONS_INDEX_KEY);
  if (!raw) return [];
  try {
    return JSON.parse(raw);
  } catch {
    return [];
  }
}

export async function getSession(id) {
  const raw = await AsyncStorage.getItem(sessionKey(id));
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export async function createSession() {
  const id = Date.now().toString();
  const now = Date.now();
  const session = {
    id,
    title: 'Cuộc trò chuyện mới',
    messages: [],
    history: [],
    createdAt: now,
    updatedAt: now,
  };
  await saveSession(session);
  await setActiveSessionId(id);
  return session;
}

export async function saveSession(session) {
  const updated = {...session, updatedAt: Date.now()};
  await AsyncStorage.setItem(sessionKey(updated.id), JSON.stringify(updated));

  const index = await getSessions();
  const filtered = index.filter(s => s.id !== updated.id);
  const newIndex = [
    {id: updated.id, title: updated.title, updatedAt: updated.updatedAt},
    ...filtered,
  ];
  await AsyncStorage.setItem(SESSIONS_INDEX_KEY, JSON.stringify(newIndex));
}

export async function deleteSession(id) {
  await AsyncStorage.removeItem(sessionKey(id));
  const index = await getSessions();
  const newIndex = index.filter(s => s.id !== id);
  await AsyncStorage.setItem(SESSIONS_INDEX_KEY, JSON.stringify(newIndex));

  const active = await getActiveSessionId();
  if (active === id) {
    await AsyncStorage.removeItem(ACTIVE_SESSION_KEY);
  }
}

export async function renameSession(id, title) {
  const session = await getSession(id);
  if (!session) return;
  await saveSession({...session, title});
}

export async function getActiveSessionId() {
  return AsyncStorage.getItem(ACTIVE_SESSION_KEY);
}

export async function setActiveSessionId(id) {
  return AsyncStorage.setItem(ACTIVE_SESSION_KEY, id);
}
