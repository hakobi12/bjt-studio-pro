// Persistent Application Store (localStorage) + 1-Click JSON Backup Export/Import
const STORAGE_KEY = 'bjt_studio_pro_v1';
const BACKUP_SCHEMA = 'bjt_studio_backup_v2';

const defaultState = {
  theme: 'light',
  fontScale: 1,
  sidebarCollapsed: false,
  dokkaiAnswers: {},       // { [qKey]: { selected, correct, timestamp } }
  flaggedQuestions: {},    // { [qKey]: true }
  mistakeBank: {},         // { [qKey]: { ... } }
  bookmarks: {},           // { [id]: { ... } }
  masteredUnits: [],       // [1, 2, ...]
  examHistory: [],         // [{ date, mode, total, correct, estimatedScore, level, durationSec }]
  notes: {}                // { [itemId]: "personal note" }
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
    state.theme = theme === 'dark' ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', state.theme);
    saveState();
  },

  setFontScale(scale) {
    const clamped = Math.max(0.85, Math.min(1.3, Math.round(scale * 100) / 100));
    state.fontScale = clamped;
    document.documentElement.style.setProperty('--font-scale', String(clamped));
    saveState();
    return clamped;
  },

  toggleSidebarCollapsed() {
    state.sidebarCollapsed = !state.sidebarCollapsed;
    document.body.classList.toggle('sidebar-collapsed', state.sidebarCollapsed);
    saveState();
  },

  toggleFlagQuestion(qKey) {
    if (state.flaggedQuestions[qKey]) delete state.flaggedQuestions[qKey];
    else state.flaggedQuestions[qKey] = true;
    saveState();
    return Boolean(state.flaggedQuestions[qKey]);
  },

  setNote(itemId, text) {
    const trimmed = String(text || '').trim();
    if (!trimmed) delete state.notes[itemId];
    else state.notes[itemId] = trimmed;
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
    if (state.examHistory.length > 50) state.examHistory.pop();
    saveState();
  },

  resetDokkaiProgress() {
    state.dokkaiAnswers = {};
    saveState();
  },

  // 1-Click Export Backup JSON
  exportBackupJson() {
    const payload = {
      schema: BACKUP_SCHEMA,
      exportedAt: new Date().toISOString(),
      data: state
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `bjt_studio_backup_${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showToast('Đã xuất file Backup JSON thành công.');
  },

  // 1-Click Import Backup JSON with strict schema validation
  importBackupJson(rawText) {
    let parsed;
    try {
      parsed = JSON.parse(rawText);
    } catch {
      return { ok: false, error: 'File không phải định dạng JSON hợp lệ.' };
    }
    const candidate = parsed?.schema === BACKUP_SCHEMA && parsed?.data ? parsed.data : parsed;
    if (!candidate || typeof candidate !== 'object' || Array.isArray(candidate)) {
      return { ok: false, error: 'Cấu trúc file backup không đúng chuẩn BJT Studio.' };
    }
    const isPlainObj = v => v !== null && typeof v === 'object' && !Array.isArray(v);
    if (
      (candidate.dokkaiAnswers && !isPlainObj(candidate.dokkaiAnswers)) ||
      (candidate.mistakeBank && !isPlainObj(candidate.mistakeBank)) ||
      (candidate.bookmarks && !isPlainObj(candidate.bookmarks)) ||
      (candidate.masteredUnits && !Array.isArray(candidate.masteredUnits)) ||
      (candidate.examHistory && !Array.isArray(candidate.examHistory)) ||
      (candidate.notes && !isPlainObj(candidate.notes))
    ) {
      return { ok: false, error: 'Kiểu dữ liệu bên trong file backup không hợp lệ.' };
    }

    state = {
      ...structuredClone(defaultState),
      ...candidate,
      theme: candidate.theme === 'dark' ? 'dark' : 'light',
      fontScale: typeof candidate.fontScale === 'number' ? Math.max(0.85, Math.min(1.3, candidate.fontScale)) : 1,
      sidebarCollapsed: Boolean(candidate.sidebarCollapsed)
    };
    document.documentElement.setAttribute('data-theme', state.theme);
    document.documentElement.style.setProperty('--font-scale', String(state.fontScale));
    document.body.classList.toggle('sidebar-collapsed', state.sidebarCollapsed);
    saveState();
    return {
      ok: true,
      summary: `${Object.keys(state.dokkaiAnswers).length} câu đã làm, ${Object.keys(state.mistakeBank).length} Mistake Bank, ${state.examHistory.length} bài thi thử`
    };
  }
};

export function renderSkeleton(cards = 3) {
  return `
    <div style="display:flex;flex-direction:column;gap:16px">
      ${Array.from({ length: cards }).map(() => `
        <div class="skeleton-card">
          <div class="skeleton skeleton-line" style="width:32%"></div>
          <div class="skeleton skeleton-line" style="width:92%"></div>
          <div class="skeleton skeleton-line" style="width:78%;margin-bottom:0"></div>
        </div>
      `).join('')}
    </div>
  `;
}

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
  el._timer = setTimeout(() => el.classList.remove('show'), 2500);
}
