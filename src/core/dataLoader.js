// Dynamic Data Loader v44 — Instant 8.4 KB Shell Boot + Smart Caching + Background Prefetch

const bookCache = new Map();
let corePromise = null;

async function fetchJsonSafe(url) {
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

function normalizeDokkai(raw) {
  if (!raw) return { book_title: 'Đọc hiểu Thương mại (Part 3)', sections: [], allQuestions: [] };
  if (Array.isArray(raw.sections)) {
    const allQuestions = [];
    raw.sections.forEach((sec, sIdx) => {
      (sec.questions || []).forEach((q, qIdx) => {
        allQuestions.push({
          ...q,
          qKey: `dokkai_s${sIdx + 1}_q${q.id || qIdx + 1}`,
          sectionIndex: sIdx + 1,
          section: sec.name || sec.section || `Section ${sIdx + 1}`,
          source: 'Đọc hiểu Thương mại (Part 3)'
        });
      });
    });
    return { ...raw, allQuestions };
  }
  const secName = raw.section || 'セクション1：文法語彙問題';
  const qs = (raw.questions || []).map((q, idx) => ({
    ...q,
    qKey: `dokkai_s1_q${q.id || idx + 1}`,
    sectionIndex: 1,
    section: secName,
    source: 'Đọc hiểu Thương mại (Part 3)'
  }));
  return {
    book_title: 'Đọc hiểu Thương mại (Part 3)',
    sections: [{ name: secName, questions: qs }],
    allQuestions: qs
  };
}

export async function loadBookByEntry(entry) {
  if (!entry || !entry.file) return null;
  if (bookCache.has(entry.id)) return bookCache.get(entry.id);
  const data = await fetchJsonSafe(entry.file);
  if (data) bookCache.set(entry.id, data);
  return data;
}

export async function loadQuizById(manifest, quizId) {
  const entry = (manifest?.quizzes || []).find(q => q.id === quizId);
  if (!entry) return null;
  return loadBookByEntry(entry);
}

export async function loadAllQuizzes(manifest) {
  const entries = manifest?.quizzes || [];
  const results = await Promise.all(
    entries.map(async entry => ({
      entry,
      data: await loadBookByEntry(entry)
    }))
  );
  return results.filter(r => r.data);
}

export async function loadAllBooksForSearch(manifest) {
  const datasets = manifest?.datasets || [];
  const results = await Promise.all(
    datasets.map(async entry => ({
      entry,
      data: await loadBookByEntry(entry)
    }))
  );
  return results.filter(r => r.data);
}

// Fast 8.4 KB initial boot so Dashboard ("Hôm nay") renders instantly (< 0.1s)
export async function loadInitialShellData() {
  const manifest = await fetchJsonSafe('data/manifest.json') || { datasets: [], quizzes: [], total_books: 12, total_audio_tracks: 334 };
  return {
    manifest,
    phone: { source: 'Đối ứng Điện thoại Doanh nghiệp', total_units: 0, units: [] },
    email: { source: 'Kỹ năng Viết Email Thương mại', total_chapters: 0, chapters: [], idiom_groups_11: [] },
    keigo: { source: 'Chuẩn mực Kính ngữ Doanh nghiệp', chapter1_philosophy: '', chapter2_5_types_system: '', chapter3_qas: [] },
    keigoPractical: { questions: [] },
    dokkai: normalizeDokkai(null),
    isDokkaiFull: false,
    coreLoaded: false
  };
}

// Singleton background hydrator for core datasets (~810 KB, loaded once lazily/in idle)
export function ensureCoreDatasets(appData) {
  if (!appData || appData.coreLoaded) return Promise.resolve(appData);
  if (corePromise) return corePromise;

  corePromise = (async () => {
    const [phone, email, keigo, dokkaiFull, keigoPractical] = await Promise.all([
      fetchJsonSafe('data/01_phone_35_units_full.json'),
      fetchJsonSafe('data/02_email_full.json'),
      fetchJsonSafe('data/03_keigo_guide_full.json'),
      fetchJsonSafe('data/04_bjt_dokkai_yellow_full.json'),
      fetchJsonSafe('data/quizzes/07_keigo_1min_quiz.json')
    ]);

    if (phone) { bookCache.set('01_phone', phone); appData.phone = phone; }
    if (email) { bookCache.set('02_email', email); appData.email = email; }
    if (keigo) { bookCache.set('03_keigo_guide', keigo); appData.keigo = keigo; }
    if (keigoPractical) { bookCache.set('07_keigo_1min_quiz', keigoPractical); appData.keigoPractical = keigoPractical; }
    if (dokkaiFull) {
      bookCache.set('04_dokkai_yellow', dokkaiFull);
      appData.dokkai = normalizeDokkai(dokkaiFull);
      appData.isDokkaiFull = true;
    }
    appData.coreLoaded = true;
    corePromise = null;
    return appData;
  })();

  return corePromise;
}

export async function loadAllDatasets() {
  const data = await loadInitialShellData();
  await ensureCoreDatasets(data);
  return data;
}
