import knowledgeBase from './hfmdQnA.json';

// The on-device LLM (Qwen3-1.7B, n_ctx = 1024 tokens) has no built-in
// knowledge of the Ministry of Health / HCDC Q&A booklet on hand-foot-mouth
// disease. Instead of dumping the whole 29-question document into every
// prompt (it would blow the tiny context window), we do lightweight,
// fully-offline keyword retrieval: find the 1-2 most relevant Q&A entries
// for the user's current message and inject only those as a short
// "reference" system message. This is a minimal RAG (retrieval-augmented
// generation) pipeline that needs no embedding model — just string
// matching, which is enough for a fixed, 29-entry knowledge base.

const STOPWORDS = new Set([
  'la',
  'gi',
  'co',
  'duoc',
  'va',
  'cua',
  'cho',
  'khi',
  'nhu',
  'the',
  'nao',
  'sao',
  'ma',
  'cac',
  'nhung',
  'trong',
  'voi',
  'de',
  'nay',
  'do',
  'khong',
  'se',
  'sau',
  'tren',
  'hay',
  'con',
  'vi',
  'nen',
  'phai',
  'mot',
  'bi',
  'dang',
  'da',
  'toi',
  'ban',
  'minh',
  'oi',
  'nhe',
  'vay',
  'di',
  'lai',
  'neu',
  'thi',
  'tu',
  'ra',
  've',
  'theo',
  'giu',
  'luon',
  'rat',
  'qua',
  'hon',
  'chi',
  'nhat',
  'moi',
  'tai',
  'em',
  'be',
  'ho',
  'ay',
  'ta',
  // domain-generic — every entry is about this disease, so these words
  // don't help distinguish *which* question the user is asking.
  'benh',
  'tay',
  'chan',
  'mieng',
  'tre',
  'con',
]);

const stripDiacritics = str =>
  str
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D');

const tokenize = text =>
  stripDiacritics(text.toLowerCase())
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter(w => w.length > 1 && !STOPWORDS.has(w));

// Pre-index the knowledge base once at module load.
const INDEX = knowledgeBase.map(entry => ({
  ...entry,
  _tokens: new Set(tokenize(`${entry.question} ${entry.keywords.join(' ')}`)),
  _keywordsNorm: entry.keywords.map(k => stripDiacritics(k.toLowerCase())),
}));

/**
 * Find the entries most relevant to a user's free-text question.
 * @param {string} query
 * @param {number} topK max number of entries to return (default 2)
 * @param {number} minScore minimum score required to be considered relevant
 * @returns {Array<{id, section, question, answer}>}
 */
export function findRelevantAnswers(query, topK = 2, minScore = 3) {
  if (!query || !query.trim()) {
    return [];
  }

  const qNorm = stripDiacritics(query.toLowerCase());
  const qTokens = new Set(tokenize(query));
  if (qTokens.size === 0) {
    return [];
  }

  const scored = INDEX.map(entry => {
    let score = 0;
    for (const tok of entry._tokens) {
      if (qTokens.has(tok)) {
        score += 1;
      }
    }
    // Phrase match bonus: a multi-word keyword found verbatim in the
    // query is a much stronger signal than isolated token overlap.
    for (const kwNorm of entry._keywordsNorm) {
      if (kwNorm.includes(' ') && qNorm.includes(kwNorm)) {
        score += 3;
      }
    }
    return {entry, score};
  });

  return scored
    .filter(s => s.score >= minScore)
    .sort((a, b) => b.score - a.score)
    .slice(0, topK)
    .map(s => ({
      id: s.entry.id,
      section: s.entry.section,
      question: s.entry.question,
      answer: s.entry.answer,
    }));
}

const REFERENCE_INSTRUCTION =
  'Thông tin y tế chính thức sau đây (tổng hợp từ Bộ Y tế/HCDC) liên quan đến câu hỏi của người dùng. Hãy ưu tiên dựa vào đây để trả lời chính xác, ngắn gọn, không tự bịa thêm số liệu khác:';

/**
 * Build an extra system-role message carrying retrieved reference Q&A,
 * to be inserted right before the conversation history for this turn only
 * (not persisted in session history, so it doesn't eat into the tiny
 * context window on every subsequent turn).
 */
export function buildReferenceMessage(entries) {
  if (!entries || entries.length === 0) {
    return null;
  }
  const body = entries.map(e => `- ${e.question} ${e.answer}`).join('\n');
  return {role: 'system', content: `${REFERENCE_INSTRUCTION}\n${body}`};
}
