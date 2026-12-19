// Dynamic Data Loader — Supports all 15 BJT Books (eager core + lazy-loaded extended library)

const bookCache = new Map();

async function fetchJsonSafe(url) {
  try {
    const res = await fetch(url, { cache: 'no-store' });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

function normalizeDokkai(raw) {
  if (!raw) return { book_title: 'BJT 読解 (Quyển Vàng)', sections: [], allQuestions: [] };
  if (Array.isArray(raw.sections)) {
    const allQuestions = [];
    raw.sections.forEach((sec, sIdx) => {
      (sec.questions || []).forEach((q, qIdx) => {
        allQuestions.push({
          ...q,
          qKey: `dokkai_s${sIdx + 1}_q${q.id || qIdx + 1}`,
          sectionIndex: sIdx + 1,
          section: sec.name || sec.section || `Section ${sIdx + 1}`,
          source: raw.book_title || 'BJT 読解 (Quyển Vàng)'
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
    source: raw.book_title || 'BJT 読解 (Quyển Vàng)'
  }));
  return {
    book_title: raw.book_title || 'BJT 読解 (Quyển Vàng)',
    authors: raw.authors || '',
    publisher: raw.publisher || '',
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

export async function loadAllDatasets() {
  const manifest = await fetchJsonSafe('data/manifest.json') || { datasets: [], total_books: 15, total_audio_tracks: 334 };
  const [phone, email, keigo, dokkaiFull, keigoPractical] = await Promise.all([
    fetchJsonSafe('data/01_phone_35_units_full.json'),
    fetchJsonSafe('data/02_email_full.json'),
    fetchJsonSafe('data/03_keigo_guide_full.json'),
    fetchJsonSafe('data/04_bjt_dokkai_yellow_full.json'),
    fetchJsonSafe('data/quizzes/07_keigo_1min_quiz.json')
  ]);

  if (phone) bookCache.set('01_phone', phone);
  if (email) bookCache.set('02_email', email);
  if (keigo) bookCache.set('03_keigo_guide', keigo);
  if (keigoPractical) bookCache.set('07_keigo_1min_quiz', keigoPractical);
  const dokkaiRaw = dokkaiFull;
  if (dokkaiRaw) bookCache.set('04_dokkai_yellow', dokkaiRaw);

  const dokkai = normalizeDokkai(dokkaiRaw);

  return {
    manifest,
    phone: phone || { source: '電話応対 基礎編', total_units: 0, units: [] },
    email: email || { source: 'ビジネスメール', total_chapters: 0, chapters: [], idiom_groups_11: [] },
    keigo: keigo || { source: '敬語の指針', chapter1_philosophy: '', chapter2_5_types_system: '', chapter3_qas: [] },
    keigoPractical: keigoPractical || { questions: [] },
    dokkai,
    isDokkaiFull: Boolean(dokkaiFull)
  };
}
