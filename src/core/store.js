// Persistent Application Store + SM-2 SRS + Activity Telemetry + 1-Click JSON Backup
const STORAGE_KEY = 'bjt_studio_pro_v1';
const BACKUP_SCHEMA = 'bjt_studio_backup_v2';
const DAY_MS = 86400000;

const VALID_PALETTES = ['brilliant', 'linear', 'ginza'];
const PALETTE_META_COLOR = {
  brilliant: '#0B1324',
  linear: '#08090E',
  ginza: '#1C1917'
};

const defaultState = {
  themeSchemaVersion: 40,
  theme: 'light',
  palette: 'brilliant',
  fontScale: 1,
  sidebarCollapsed: false,
  examDate: '',            // 'YYYY-MM-DD'
  targetScore: 600,        // 530 (J1) - 800 (J1+)
  planTier: 'free',        // 'free' | 'pro' | 'b2b' (synced from Supabase subscriptions)
  ownerPreviewTier: null,  // null | 'free' | 'pro' (strictly honored ONLY when isAdminSession === true)
  isAdminSession: false,   // set by auth.js after verifying Gmail admin or localhost dev
  aiTrialsUsed: 0,         // Free tier gets 2 AI Coach trials
  placementResult: null,   // { score, band, weakestLabel, weakestSkill, accuracy, takenAt }
  userProfile: null,       // { id, email, name, avatarUrl }
  dokkaiAnswers: {},       // { [qKey]: { selected, correct, timestamp, pillar } }
  flaggedQuestions: {},    // { [qKey]: true }
  mistakeBank: {},         // { [qKey]: { ..., nextReviewAt, interval, easeFactor, reps } }
  bookmarks: {},           // { [id]: { ..., nextReviewAt, interval, easeFactor, reps } }
  masteredUnits: [],       // [1, 2, ...]
  examHistory: [],         // [{ date, mode, total, correct, estimatedScore, level, durationSec, pillarBreakdown }]
  notes: {},               // { [itemId]: "personal note" }
  lastSession: null,       // { route, params, title, subtitle, updatedAt }
  xp: 0,                   // Total earned XP from 3-min micro-lessons & mini-games
  dailyXpLog: {},          // { 'YYYY-MM-DD': xpEarnedToday }
  soundEnabled: true,      // Subtle Web Audio ping on correct/wrong
  gameTimerEnabled: true,  // Countdown timer toggle in Phone Sim & 60s Blitz
  questProgress: {},       // { [levelId]: { stars: 1..3, bestPct: 0..100, completedAt } }
  minigameStats: {         // Personal best scores across 7 interactive mini-games
    blitzBest: 0,
    phoneBest: 0,
    mannerBest: 0,
    emailBest: 0,
    roleplayBest: 0,
    chartBest: 0,
    voiceBest: 0
  },
  activityLog: {},         // { 'YYYY-MM-DD': count }
  pillarStats: {
    choukai: { correct: 0, total: 0 },
    choudokkai: { correct: 0, total: 0 },
    dokkai: { correct: 0, total: 0 },
    keigo: { correct: 0, total: 0 },
    phone_mail: { correct: 0, total: 0 }
  }
};

function todayKey(d = new Date()) {
  return d.toISOString().slice(0, 10);
}

export function ensureSrsFields(item) {
  if (!item) return item;
  return {
    ...item,
    nextReviewAt: typeof item.nextReviewAt === 'number' ? item.nextReviewAt : Date.now(),
    interval: typeof item.interval === 'number' ? item.interval : 0,
    easeFactor: typeof item.easeFactor === 'number' ? item.easeFactor : 2.5,
    reps: typeof item.reps === 'number' ? item.reps : 0
  };
}

// SM-2 algorithm: quality 1 (Again), 2 (Hard), 3 (Good), 4 (Easy)
function computeSm2(item, quality) {
  const s = ensureSrsFields(item);
  let { interval, easeFactor, reps } = s;
  if (quality === 1) {
    reps = 0;
    interval = 0;
    easeFactor = Math.max(1.3, easeFactor - 0.2);
    return { ...s, reps, interval, easeFactor, nextReviewAt: Date.now() + 10 * 60 * 1000 }; // 10 min
  }
  if (reps === 0) {
    interval = quality === 2 ? 1 : quality === 3 ? 1 : 3;
  } else if (reps === 1) {
    interval = quality === 2 ? 3 : quality === 3 ? 6 : 8;
  } else {
    const mult = quality === 2 ? 1.2 : quality === 3 ? easeFactor : easeFactor * 1.3;
    interval = Math.max(1, Math.round(interval * mult));
  }
  reps += 1;
  const qMap = { 2: 3, 3: 4, 4: 5 };
  const q5 = qMap[quality] || 4;
  easeFactor = Math.max(1.3, Math.round((easeFactor + (0.1 - (5 - q5) * (0.08 + (5 - q5) * 0.02))) * 100) / 100);
  return { ...s, reps, interval, easeFactor, nextReviewAt: Date.now() + interval * DAY_MS };
}

function mapPillarKey(pillar = '') {
  const p = String(pillar).toLowerCase();
  if (p.includes('聴解') || p.includes('part 1') || p.includes('nghe hiểu')) return 'choukai';
  if (p.includes('聴読解') || p.includes('part 2') || p.includes('nghe-đọc')) return 'choudokkai';
  if (p.includes('敬語') || p.includes('kính ngữ') || p.includes('マナー')) return 'keigo';
  if (p.includes('電話') || p.includes('điện thoại') || p.includes('mail') || p.includes('email')) return 'phone_mail';
  return 'dokkai';
}

let state = loadState();
const listeners = new Set();
let cloudSyncHook = null;
let cloudSyncTimer = null;

export function registerCloudSync(fn) {
  cloudSyncHook = typeof fn === 'function' ? fn : null;
}

function scheduleCloudPush() {
  if (!cloudSyncHook || !state.userProfile?.id) return;
  clearTimeout(cloudSyncTimer);
  cloudSyncTimer = setTimeout(() => {
    try { cloudSyncHook(state); } catch {}
  }, 1500);
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return structuredClone(defaultState);
    const parsed = JSON.parse(raw);
    const merged = {
      ...structuredClone(defaultState),
      ...parsed,
      pillarStats: { ...structuredClone(defaultState.pillarStats), ...(parsed.pillarStats || {}) }
    };
    // Migrate legacy browsers onto the new v40 3-theme system (Default: Brilliant × Tokyo)
    if ((merged.themeSchemaVersion || 0) < 40 || !VALID_PALETTES.includes(merged.palette)) {
      merged.palette = 'brilliant';
      merged.theme = 'light';
      merged.themeSchemaVersion = 40;
      try { localStorage.setItem(STORAGE_KEY, JSON.stringify(merged)); } catch {}
    }
    // Backwards-compatible SRS upgrade for legacy localStorage items
    for (const k of Object.keys(merged.mistakeBank || {})) {
      merged.mistakeBank[k] = ensureSrsFields(merged.mistakeBank[k]);
    }
    for (const k of Object.keys(merged.bookmarks || {})) {
      merged.bookmarks[k] = ensureSrsFields(merged.bookmarks[k]);
    }
    return merged;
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
  scheduleCloudPush();
}

export const store = {
  getState: () => state,
  subscribe: (fn) => {
    listeners.add(fn);
    return () => listeners.delete(fn);
  },

  logActivity(count = 1) {
    const k = todayKey();
    state.activityLog[k] = (state.activityLog[k] || 0) + count;
    saveState();
  },

  setGoal({ examDate, targetScore }) {
    if (examDate !== undefined) state.examDate = examDate;
    if (targetScore !== undefined) state.targetScore = Math.max(400, Math.min(800, Number(targetScore) || 600));
    saveState();
  },

  setTheme(theme) {
    state.theme = theme === 'dark' ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', state.theme);
    saveState();
  },

  setPalette(palette) {
    state.palette = VALID_PALETTES.includes(palette) ? palette : 'brilliant';
    state.themeSchemaVersion = 40;
    // Smart mode sync: Linear is dark-first, Brilliant & Ginza are light-first
    state.theme = state.palette === 'linear' ? 'dark' : 'light';
    document.documentElement.setAttribute('data-palette', state.palette);
    document.documentElement.setAttribute('data-theme', state.theme);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', PALETTE_META_COLOR[state.palette] || '#0B1324');
    saveState();
    return state.palette;
  },

  isPro() {
    const isLocal = typeof window !== 'undefined' && ['localhost', '127.0.0.1', ''].includes(window.location.hostname);
    if (state.isAdminSession || isLocal) {
      if (state.ownerPreviewTier === 'pro') return true;
      if (state.ownerPreviewTier === 'free') return false;
    }
    return state.planTier === 'pro' || state.planTier === 'b2b';
  },

  setAdminSession(isAdmin) {
    state.isAdminSession = Boolean(isAdmin);
    if (!state.isAdminSession) {
      state.ownerPreviewTier = null;
    }
    saveState();
  },

  setPlanTier(tier) {
    state.planTier = (tier === 'pro' || tier === 'b2b') ? tier : 'free';
    saveState();
    return state.planTier;
  },

  setOwnerPreviewTier(tier) {
    const isLocal = typeof window !== 'undefined' && ['localhost', '127.0.0.1', ''].includes(window.location.hostname);
    if (!state.isAdminSession && !isLocal) return null;
    state.ownerPreviewTier = tier === 'pro' || tier === 'free' ? tier : null;
    saveState();
    return state.ownerPreviewTier;
  },

  setUserProfile(profile) {
    state.userProfile = profile || null;
    saveState();
  },

  setPlacementResult(result) {
    state.placementResult = result ? { ...result, takenAt: Date.now() } : null;
    saveState();
  },

  recordPillarHit(pillar, isCorrect) {
    const pk = mapPillarKey(pillar);
    if (!state.pillarStats) state.pillarStats = {};
    if (!state.pillarStats[pk]) state.pillarStats[pk] = { correct: 0, total: 0 };
    state.pillarStats[pk].total += 1;
    if (isCorrect) state.pillarStats[pk].correct += 1;
    saveState();
  },

  consumeAiTrial() {
    state.aiTrialsUsed = (state.aiTrialsUsed || 0) + 1;
    saveState();
    return state.aiTrialsUsed;
  },

  mergeCloudState(remoteData) {
    if (!remoteData || typeof remoteData !== 'object') return;
    const mergedXp = Math.max(state.xp || 0, remoteData.xp || 0);
    state = {
      ...state,
      ...remoteData,
      xp: mergedXp,
      userProfile: state.userProfile,
      planTier: state.planTier,
      ownerPreviewTier: state.ownerPreviewTier,
      dokkaiAnswers: { ...(remoteData.dokkaiAnswers || {}), ...(state.dokkaiAnswers || {}) },
      mistakeBank: { ...(remoteData.mistakeBank || {}), ...(state.mistakeBank || {}) },
      bookmarks: { ...(remoteData.bookmarks || {}), ...(state.bookmarks || {}) },
      questProgress: { ...(remoteData.questProgress || {}), ...(state.questProgress || {}) },
      minigameStats: { ...(remoteData.minigameStats || {}), ...(state.minigameStats || {}) },
      activityLog: { ...(remoteData.activityLog || {}), ...(state.activityLog || {}) }
    };
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch {}
    listeners.forEach(fn => fn(state));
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

  toggleSound() {
    state.soundEnabled = !state.soundEnabled;
    saveState();
    return state.soundEnabled;
  },

  toggleGameTimer() {
    state.gameTimerEnabled = !state.gameTimerEnabled;
    saveState();
    return state.gameTimerEnabled;
  },

  getTodayXp() {
    return (state.dailyXpLog && state.dailyXpLog[todayKey()]) || 0;
  },

  getStreakDays() {
    const log = state.activityLog || {};
    let streak = 0;
    const d = new Date();
    // Count today if active, otherwise start checking from yesterday
    const todayActive = (log[todayKey(d)] || 0) > 0;
    if (!todayActive) d.setDate(d.getDate() - 1);
    while (true) {
      const k = todayKey(d);
      if ((log[k] || 0) > 0) {
        streak += 1;
        d.setDate(d.getDate() - 1);
      } else {
        break;
      }
    }
    return streak;
  },

  addDailyXp(amount = 5) {
    const add = Math.max(0, Number(amount) || 0);
    if (!add) return 0;
    const k = todayKey();
    if (!state.dailyXpLog) state.dailyXpLog = {};
    state.xp = (state.xp || 0) + add;
    state.dailyXpLog[k] = (state.dailyXpLog[k] || 0) + add;
    saveState();
    return state.dailyXpLog[k];
  },

  recordMinigameScore(gameKey, score, xpEarned = 15) {
    if (!state.minigameStats) state.minigameStats = { blitzBest: 0, phoneBest: 0, mannerBest: 0, emailBest: 0 };
    const prevBest = state.minigameStats[gameKey] || 0;
    const isNewBest = score > prevBest;
    if (isNewBest) state.minigameStats[gameKey] = score;
    const k = todayKey();
    if (!state.dailyXpLog) state.dailyXpLog = {};
    state.xp = (state.xp || 0) + xpEarned;
    state.dailyXpLog[k] = (state.dailyXpLog[k] || 0) + xpEarned;
    state.activityLog[k] = (state.activityLog[k] || 0) + Math.max(2, Math.round(xpEarned / 5));
    saveState();
    return { isNewBest, best: state.minigameStats[gameKey], xpEarned };
  },

  recordQuestResult(levelId, correct, total) {
    const pct = total > 0 ? Math.round((correct / total) * 100) : 0;
    const stars = pct >= 90 ? 3 : pct >= 65 ? 2 : 1;
    const earnedXp = correct * 15 + (stars === 3 ? 25 : stars === 2 ? 15 : 5);
    const prev = state.questProgress?.[levelId];
    if (!state.questProgress) state.questProgress = {};
    state.questProgress[levelId] = {
      stars: Math.max(prev?.stars || 0, stars),
      bestPct: Math.max(prev?.bestPct || 0, pct),
      completedAt: Date.now()
    };
    const k = todayKey();
    if (!state.dailyXpLog) state.dailyXpLog = {};
    state.xp = (state.xp || 0) + earnedXp;
    state.dailyXpLog[k] = (state.dailyXpLog[k] || 0) + earnedXp;
    state.activityLog[k] = (state.activityLog[k] || 0) + Math.max(3, total);
    saveState();
    return { pct, stars, earnedXp };
  },

  setLastSession(session) {
    if (!session || !session.route) return;
    state.lastSession = {
      route: session.route,
      params: session.params || {},
      title: String(session.title || 'Bài học gần nhất'),
      subtitle: String(session.subtitle || ''),
      updatedAt: Date.now()
    };
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {}
  },

  recordPillarAttempt(pillarLabel, isCorrect) {
    const pk = mapPillarKey(pillarLabel);
    if (!state.pillarStats[pk]) state.pillarStats[pk] = { correct: 0, total: 0 };
    state.pillarStats[pk].total += 1;
    if (isCorrect) state.pillarStats[pk].correct += 1;
    state.activityLog[todayKey()] = (state.activityLog[todayKey()] || 0) + 1;
  },

  recordDokkaiAnswer(qKey, selected, questionObj) {
    const isCorrect = Number(selected) === Number(questionObj.answer);
    state.dokkaiAnswers[qKey] = { selected, correct: isCorrect, timestamp: Date.now() };
    this.recordPillarAttempt(questionObj.pillar || questionObj.section || 'dokkai', isCorrect);

    if (isCorrect) {
      const k = todayKey();
      if (!state.dailyXpLog) state.dailyXpLog = {};
      state.xp = (state.xp || 0) + 5;
      state.dailyXpLog[k] = (state.dailyXpLog[k] || 0) + 5;
    } else {
      const existing = state.mistakeBank[qKey];
      state.mistakeBank[qKey] = ensureSrsFields({
        ...(existing || {}),
        qKey,
        source: questionObj.source || questionObj.book_id || 'Đọc hiểu Thương mại',
        section: questionObj.section || questionObj.part || 'Section 1',
        pillar: questionObj.pillar || 'Đọc hiểu (Part 3)',
        tags: Array.isArray(questionObj.tags) ? questionObj.tags : [],
        difficulty: questionObj.difficulty || '',
        question: questionObj.question,
        passage: questionObj.passage || '',
        options: questionObj.options,
        answer: questionObj.answer,
        answer_text: questionObj.answer_text || (questionObj.options || [])[(questionObj.answer || 1) - 1] || '',
        explanation: questionObj.explanation || '',
        wrongCount: (existing?.wrongCount || 0) + 1,
        lastWrongAt: Date.now(),
        nextReviewAt: Date.now(),
        reps: 0,
        interval: 0
      });
    }
    saveState();
    return isCorrect;
  },

  reviewSrsItem(bucket, key, quality) {
    const map = bucket === 'bookmarks' ? state.bookmarks : state.mistakeBank;
    if (!map[key]) return null;
    map[key] = computeSm2(map[key], quality);
    state.activityLog[todayKey()] = (state.activityLog[todayKey()] || 0) + 1;
    saveState();
    return map[key];
  },

  getDueSrsItems() {
    const now = Date.now();
    const due = [];
    for (const [key, item] of Object.entries(state.mistakeBank || {})) {
      const s = ensureSrsFields(item);
      if (s.nextReviewAt <= now) due.push({ bucket: 'mistakeBank', key, ...s });
    }
    for (const [key, item] of Object.entries(state.bookmarks || {})) {
      const s = ensureSrsFields(item);
      if (s.nextReviewAt <= now) due.push({ bucket: 'bookmarks', key, ...s });
    }
    return due.sort((a, b) => a.nextReviewAt - b.nextReviewAt);
  },

  removeMistake(qKey) {
    delete state.mistakeBank[qKey];
    saveState();
  },

  clearMistakes() {
    state.mistakeBank = {};
    saveState();
  },

  isBookmarked(id) {
    return Boolean(state.bookmarks && state.bookmarks[id]);
  },

  recordAnswer(qKey, isCorrect, questionObj = {}) {
    const selected = isCorrect ? Number(questionObj.answer || 1) : 0;
    return this.recordDokkaiAnswer(qKey, selected, questionObj);
  },

  toggleBookmark(item) {
    const front = item.front || item.jp || item.title || '';
    const back = item.back || item.note || item.vi || '';
    if (state.bookmarks[item.id]) {
      delete state.bookmarks[item.id];
      saveState();
      return false;
    }
    state.bookmarks[item.id] = ensureSrsFields({ ...item, front, back, savedAt: Date.now(), nextReviewAt: Date.now() });
    saveState();
    return true;
  },

  toggleMasteredUnit(unitNo) {
    const idx = state.masteredUnits.indexOf(unitNo);
    if (idx >= 0) state.masteredUnits.splice(idx, 1);
    else state.masteredUnits.push(unitNo);
    state.activityLog[todayKey()] = (state.activityLog[todayKey()] || 0) + 1;
    saveState();
  },

  addExamResult(result) {
    state.examHistory.unshift({ ...result, date: Date.now() });
    if (state.examHistory.length > 50) state.examHistory.pop();
    state.activityLog[todayKey()] = (state.activityLog[todayKey()] || 0) + Math.max(5, Math.round((result.total || 10) / 2));
    saveState();
  },

  resetDokkaiProgress() {
    state.dokkaiAnswers = {};
    saveState();
  },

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
    a.download = `bjt_studio_backup_${todayKey()}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showToast('Đã xuất file Backup JSON thành công.');
  },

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
      pillarStats: { ...structuredClone(defaultState.pillarStats), ...(candidate.pillarStats || {}) },
      theme: candidate.theme === 'dark' ? 'dark' : 'light',
      palette: VALID_PALETTES.includes(candidate.palette) ? candidate.palette : 'brilliant',
      themeSchemaVersion: 40,
      fontScale: typeof candidate.fontScale === 'number' ? Math.max(0.85, Math.min(1.3, candidate.fontScale)) : 1,
      sidebarCollapsed: Boolean(candidate.sidebarCollapsed)
    };
    for (const k of Object.keys(state.mistakeBank || {})) state.mistakeBank[k] = ensureSrsFields(state.mistakeBank[k]);
    for (const k of Object.keys(state.bookmarks || {})) state.bookmarks[k] = ensureSrsFields(state.bookmarks[k]);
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

export function setFocusTheater(active) {
  document.body.classList.toggle('focus-theater', Boolean(active));
}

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
