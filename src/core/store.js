// Persistent Application Store (localStorage)
const STORAGE_KEY = 'bjt_studio_pro_v1';

const defaultState = {
  theme: 'light',
  fontScale: 1,
  dokkaiAnswers: {},       // { [qKey]: { selected, correct, timestamp } }
  mistakeBank: {},         // { [qKey]: { qKey, source, section, question, options, answer, answer_text, explanation, wrongCount, lastWrongAt } }
  bookmarks: {},           // { [id]: { id, type, title, front, back, source } }
  masteredUnits: [],       // [1, 2, ...] for Phone 35 Units
  examHistory: []          // [{ date, mode, total, correct, estimatedScore, level, durationSec }]
};

let state = loadState();
const listeners = new Set();

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return structuredClone(defaultState);
    return { ...structuredClone(defaultState), ...JSON.parse(raw) };
  } catch {
    return structuredClone(defaultState);
  }
}

function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (err) {
    console.warn('Could not persist BJT Studio state:', err);
  }
  listeners.forEach(fn => fn(state));
}

export const store = {
  getState: () => state,
  subscribe: (fn) => {
    listeners.add(fn);
    return () => listeners.delete(fn);
  },

  setTheme(theme) {
    state.theme = theme;
    document.documentElement.setAttribute('data-theme', theme);
    saveState();
  },

  setFontScale(scale) {
    state.fontScale = scale;
    document.documentElement.style.setProperty('--font-scale', String(scale));
    saveState();
  },

  recordDokkaiAnswer(qKey, selected, questionObj) {
    const isCorrect = Number(selected) === Number(questionObj.answer);
    state.dokkaiAnswers[qKey] = { selected, correct: isCorrect, timestamp: Date.now() };

    if (!isCorrect) {
      const existing = state.mistakeBank[qKey];
      state.mistakeBank[qKey] = {
        qKey,
        source: questionObj.source || 'BJT 読解 (Quyển Vàng)',
        section: questionObj.section || 'Section 1',
        question: questionObj.question,
        passage: questionObj.passage || '',
        options: questionObj.options,
        answer: questionObj.answer,
        answer_text: questionObj.answer_text || questionObj.options[(questionObj.answer || 1) - 1],
        explanation: questionObj.explanation || '',
        wrongCount: (existing?.wrongCount || 0) + 1,
        lastWrongAt: Date.now()
      };
    }
    saveState();
    return isCorrect;
  },

  removeMistake(qKey) {
    delete state.mistakeBank[qKey];
    saveState();
  },

  clearMistakes() {
    state.mistakeBank = {};
    saveState();
  },

  toggleBookmark(item) {
    if (state.bookmarks[item.id]) {
      delete state.bookmarks[item.id];
      saveState();
      return false;
    }
    state.bookmarks[item.id] = { ...item, savedAt: Date.now() };
    saveState();
    return true;
  },

  toggleMasteredUnit(unitNo) {
    const idx = state.masteredUnits.indexOf(unitNo);
    if (idx >= 0) state.masteredUnits.splice(idx, 1);
    else state.masteredUnits.push(unitNo);
    saveState();
  },

  addExamResult(result) {
    state.examHistory.unshift({ ...result, date: Date.now() });
    if (state.examHistory.length > 30) state.examHistory.pop();
    saveState();
  },

  resetDokkaiProgress() {
    state.dokkaiAnswers = {};
    saveState();
  }
};

export function showToast(message) {
  let el = document.getElementById('bjt-toast');
  if (!el) {
    el = document.createElement('div');
    el.id = 'bjt-toast';
    el.className = 'toast';
    document.body.appendChild(el);
  }
  el.textContent = message;
  el.classList.add('show');
  clearTimeout(el._timer);
  el._timer = setTimeout(() => el.classList.remove('show'), 2400);
}
