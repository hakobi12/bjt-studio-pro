// Listening & Shadowing Studio — 100% Vietnamese UI + Synced Visual Sheets + 3-Tier Script + Voice Memo + Offline Cache
import { ICONS } from '../core/icons.js';
import { loadBookByEntry, loadQuizById } from '../core/dataLoader.js';
import { renderSkeleton, showToast, store } from '../core/store.js';
import { reflowJapanese, formatExplanationHtml } from '../core/formatJp.js';
import { bindLightboxImages } from '../core/lightbox.js';

function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

const AUDIO_BASE_KEY = 'bjt_audio_base_url';
const AUDIO_CACHE_NAME = 'bjt-audio-v1';
const KEIGO_TRAP_RE = /(?:お[ぁ-ん一-龥]{1,6}(?:になり|いたし|ください|願い|待ち|掛け|越し)|ご[一-龥]{1,4}(?:いただき|ください|連絡|確認|案内|査収|承知|存じ)|させて(?:いただき|もらい)|申し(?:上げ|訳)|恐れ入り|かしこまり|承知|拝見|伺(?:い|っ|う)|参(?:り|っ|る)|ございま|存じ(?:ます|上げ)|いかがでしょう|よろしいでしょう)/g;

export function renderListening(container, data, params = {}, navigate) {
  const audioBooks = (data.manifest?.datasets || []).filter(b => (b.audio_tracks || 0) > 0);
  let selectedBookId = params.bookId && audioBooks.some(b => b.id === params.bookId)
    ? params.bookId
    : audioBooks[0]?.id;
  let loadedBook = null;
  let trackQuizMap = new Map();
  let showFullSection = false;
  let previewScript = false;
  const trackAnswers = {};
  let trackIdx = 0;
  let secIdx = 0;
  let scriptTier = 'full'; // blind | keywords | full
  let searchScript = params.search || '';
  let loopA = null;
  let loopB = null;
  let playbackRate = 1.0;
  let stickyBarEl = null;

  let mediaRecorder = null;
  let isRecording = false;
  let memoUrl = null;
  let cacheStatusText = '';

  function removeStickyBar() {
    if (stickyBarEl) { stickyBarEl.remove(); stickyBarEl = null; }
  }

  function getCdnUrl(relPath) {
    if (!relPath) return '';
    if (/^https?:\/\//i.test(relPath)) return relPath;
    const isLocal = ['localhost', '127.0.0.1', ''].includes(window.location.hostname);
    const customBase = (localStorage.getItem(AUDIO_BASE_KEY) || '').trim().replace(/\/+$/, '');
    const defaultOnlineBase = 'https://raw.githubusercontent.com/hakobi12/bjt-audio-cdn/main';
    const encodePath = p => p.split('/').map(seg => encodeURIComponent(seg)).join('/');
    if (customBase) return `${customBase}/${encodePath(relPath.replace(/^\/?audio\//, ''))}`;
    if (isLocal) return encodePath(relPath.startsWith('audio/') ? relPath : `audio/${relPath}`);
    return `${defaultOnlineBase}/${encodePath(relPath.replace(/^\/?audio\//, ''))}`;
  }

  async function refreshCacheStatus() {
    if (!('caches' in window)) { cacheStatusText = 'Trình duyệt không hỗ trợ lưu offline'; return; }
    try {
      const cache = await caches.open(AUDIO_CACHE_NAME);
      const keys = await cache.keys();
      const est = navigator.storage?.estimate ? await navigator.storage.estimate() : null;
      const usedMb = est?.usage ? (est.usage / (1024 * 1024)).toFixed(1) : '?';
      cacheStatusText = `Đã lưu offline: ${keys.length} bài (${usedMb} MB)`;
      const el = container.querySelector('#cache-status-badge');
      if (el) el.textContent = cacheStatusText;
    } catch {
      cacheStatusText = '';
    }
  }

  async function cacheCurrentBookAudio(tracks) {
    if (!('caches' in window)) { showToast('Trình duyệt không hỗ trợ lưu âm thanh offline.'); return; }
    const cache = await caches.open(AUDIO_CACHE_NAME);
    let done = 0;
    showToast(`Bắt đầu tải ${tracks.length} bài nghe vào bộ nhớ offline...`);
    for (const t of tracks) {
      const url = getCdnUrl(t);
      try {
        const hit = await cache.match(url);
        if (!hit) await cache.add(url);
        done++;
        const el = container.querySelector('#cache-status-badge');
        if (el && (done % 5 === 0 || done === tracks.length)) {
          el.textContent = `Đang lưu offline: ${done}/${tracks.length} bài...`;
        }
      } catch { /* skip */ }
    }
    showToast(`Đã lưu offline ${done}/${tracks.length} bài nghe.`);
    refreshCacheStatus();
  }

  async function clearAudioCache() {
    if (!('caches' in window)) return;
    await caches.delete(AUDIO_CACHE_NAME);
    showToast('Đã xóa bộ nhớ đệm âm thanh offline.');
    refreshCacheStatus();
  }

  async function toggleVoiceMemo() {
    if (isRecording && mediaRecorder) {
      mediaRecorder.stop();
      isRecording = false;
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      showToast('Trình duyệt không hỗ trợ ghi âm.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const chunks = [];
      mediaRecorder = new MediaRecorder(stream);
      mediaRecorder.ondataavailable = e => { if (e.data.size > 0) chunks.push(e.data); };
      mediaRecorder.onstop = () => {
        stream.getTracks().forEach(t => t.stop());
        if (memoUrl) URL.revokeObjectURL(memoUrl);
        memoUrl = URL.createObjectURL(new Blob(chunks, { type: 'audio/webm' }));
        showToast('Đã ghi âm xong! Bấm phát bên trên để nghe đối chiếu giọng Shadowing.');
        draw();
      };
      mediaRecorder.start();
      isRecording = true;
      showToast('Đang ghi âm Shadowing... Bấm lại nút để dừng.');
      const btn = stickyBarEl?.querySelector('#ls-memo-btn');
      if (btn) { btn.className = 'btn btn-sm btn-vermilion'; btn.textContent = 'Dừng ghi âm'; }
    } catch {
      showToast('Chưa cấp quyền micro để ghi âm Shadowing.');
    }
  }

  const BOOK_QUIZ_MAP = {
    '09_bjt_official_mock': '09_mock_quiz',
    '11_bjt_practice_cd': '11_practice_quiz'
  };

  async function selectBook(id) {
    selectedBookId = id;
    trackIdx = 0;
    secIdx = 0;
    loopA = null;
    loopB = null;
    showFullSection = false;
    previewScript = false;
    trackQuizMap = new Map();
    container.innerHTML = renderSkeleton(3);
    const entry = audioBooks.find(b => b.id === id);
    const quizId = BOOK_QUIZ_MAP[id];
    const [bookData, quizData] = await Promise.all([
      loadBookByEntry(entry),
      quizId ? loadQuizById(data.manifest, quizId) : Promise.resolve(null)
    ]);
    loadedBook = bookData;
    if (quizData?.questions) {
      quizData.questions.forEach(q => {
        if (q.audio_track) trackQuizMap.set(q.audio_track, q);
      });
    }
    draw();
  }

  function renderStickyBar(tracks, currentTrack, trackLabel) {
    removeStickyBar();
    stickyBarEl = document.createElement('div');
    stickyBarEl.className = 'sticky-audio-bar';
    stickyBarEl.innerHTML = `
      <div style="display:flex;align-items:center;gap:8px;min-width:150px;max-width:230px">
        <span class="pill pill-indigo tabular">${tracks.length ? trackIdx + 1 : 0}/${tracks.length}</span>
        <span style="font-size:12px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(trackLabel || currentTrack.split('/').pop() || 'Chưa chọn bài')}</span>
      </div>
      <audio id="ls-audio-el" controls style="flex:1;min-width:190px;height:36px" src="${esc(getCdnUrl(currentTrack))}"></audio>
      <div style="display:flex;gap:5px;flex-wrap:wrap">
        <button class="btn btn-sm" id="ls-prev" title="Bài trước" ${trackIdx <= 0 ? 'disabled' : ''}>←</button>
        <button class="btn btn-sm" id="ls-next" title="Bài tiếp theo" ${trackIdx >= tracks.length - 1 ? 'disabled' : ''}>→</button>
        <button class="btn btn-sm tabular" id="ls-rate" title="Đổi tốc độ phát">${playbackRate}x</button>
        <button class="btn btn-sm ${loopA !== null ? 'btn-primary' : ''}" id="ls-loop-a">A${loopA !== null ? ` ${loopA.toFixed(0)}s` : ''}</button>
        <button class="btn btn-sm ${loopB !== null ? 'btn-ocher' : ''}" id="ls-loop-b">B${loopB !== null ? ` ${loopB.toFixed(0)}s` : ''}</button>
        ${loopA !== null || loopB !== null ? `<button class="btn btn-sm btn-ghost" id="ls-loop-clear">Tắt lặp</button>` : ''}
        <button class="btn btn-sm ${isRecording ? 'btn-vermilion' : ''}" id="ls-memo-btn">${isRecording ? 'Dừng ghi' : 'Thu Shadowing'}</button>
      </div>
    `;
    document.body.appendChild(stickyBarEl);

    const audioEl = stickyBarEl.querySelector('#ls-audio-el');
    if (audioEl) {
      audioEl.playbackRate = playbackRate;
      audioEl.addEventListener('timeupdate', () => {
        if (loopA !== null && loopB !== null && loopB > loopA && audioEl.currentTime >= loopB) audioEl.currentTime = loopA;
      });
      audioEl.addEventListener('ended', () => {
        if (trackIdx < tracks.length - 1) {
          trackIdx++; loopA = null; loopB = null; showFullSection = false; previewScript = false; draw();
          setTimeout(() => stickyBarEl?.querySelector('#ls-audio-el')?.play().catch(() => {}), 80);
        }
      });
    }

    stickyBarEl.querySelector('#ls-prev')?.addEventListener('click', () => { if (trackIdx > 0) { trackIdx--; loopA = null; loopB = null; showFullSection = false; previewScript = false; draw(); } });
    stickyBarEl.querySelector('#ls-next')?.addEventListener('click', () => { if (trackIdx < tracks.length - 1) { trackIdx++; loopA = null; loopB = null; showFullSection = false; previewScript = false; draw(); } });
    stickyBarEl.querySelector('#ls-rate')?.addEventListener('click', () => {
      const rates = [0.75, 0.9, 1.0, 1.15, 1.3, 1.5];
      playbackRate = rates[(rates.indexOf(playbackRate) + 1) % rates.length];
      if (audioEl) audioEl.playbackRate = playbackRate;
      stickyBarEl.querySelector('#ls-rate').textContent = `${playbackRate}x`;
    });
    stickyBarEl.querySelector('#ls-loop-a')?.addEventListener('click', () => {
      if (audioEl) { loopA = audioEl.currentTime; showToast(`Đã đặt điểm A tại ${loopA.toFixed(1)}s`); renderStickyBar(tracks, currentTrack, trackLabel); }
    });
    stickyBarEl.querySelector('#ls-loop-b')?.addEventListener('click', () => {
      if (audioEl) { loopB = audioEl.currentTime; showToast(`Đã đặt điểm B tại ${loopB.toFixed(1)}s — đang lặp đoạn A-B`); renderStickyBar(tracks, currentTrack, trackLabel); }
    });
    stickyBarEl.querySelector('#ls-loop-clear')?.addEventListener('click', () => { loopA = null; loopB = null; renderStickyBar(tracks, currentTrack, trackLabel); });
    stickyBarEl.querySelector('#ls-memo-btn')?.addEventListener('click', toggleVoiceMemo);
  }

  function renderSingleTrackScript(q) {
    const qKey = q.qKey || q.id;
    const chosen = trackAnswers[qKey];
    const answered = chosen !== undefined;
    const isCorrect = answered && Number(chosen) === Number(q.answer);
    const combinedRaw = [q.question, q.script, ...(q.options || [])].filter(Boolean).join('\n');

    if (scriptTier === 'blind') {
      return `
        <div style="padding:18px 14px;border-radius:10px;background:var(--bg-subtle);border:1px solid var(--border);text-align:center">
          <div style="margin-bottom:10px">Đang bật chế độ <b>Nghe mù (ẩn chữ)</b> để tập trung 100% vào âm thanh.</div>
          ${(q.options || []).length ? `
            <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:8px;max-width:340px;margin:0 auto 12px">
              ${(q.options || []).map((_, oi) => {
                const n = oi + 1;
                let cls = 'option-btn';
                if (answered) {
                  if (n === Number(q.answer)) cls += ' correct';
                  else if (n === Number(chosen)) cls += ' wrong';
                }
                return `<button class="${cls}" data-ls-opt="${n}" ${answered ? 'disabled' : ''} style="justify-content:center;padding:10px 6px"><span class="option-num">${n}</span></button>`;
              }).join('')}
            </div>
          ` : ''}
          ${answered ? `
            <div style="font-weight:700;margin-bottom:10px;color:${isCorrect ? 'var(--matcha)' : 'var(--vermilion)'}">
              ${isCorrect ? 'Chính xác!' : `Chưa đúng — Đáp án đúng là ${q.answer}.`}
            </div>
            <div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap">
              <button class="btn btn-sm btn-primary" id="ls-reveal-full-btn">Mở lời thoại &amp; giải thích</button>
              <button class="btn btn-sm" id="ls-retry-q">Làm lại câu này</button>
            </div>
          ` : `
            <button class="btn btn-sm" id="reveal-kw-btn">Hiện từ khóa &amp; bẫy kính ngữ</button>
          `}
        </div>
      `;
    }

    if (scriptTier === 'keywords') {
      const matches = [...new Set(combinedRaw.match(KEIGO_TRAP_RE) || [])];
      if (!matches.length) return `<div class="empty-state">Không phát hiện cụm kính ngữ nổi bật ở bài nghe này. Chuyển sang <b>Lời thoại</b> để làm bài &amp; xem đầy đủ.</div>`;
      return `
        <div class="stat-label" style="margin-bottom:10px">Từ khóa &amp; bẫy kính ngữ trong bài này (${matches.length} cụm)</div>
        <div style="display:flex;flex-wrap:wrap;gap:8px">
          ${matches.map(m => `<span class="pill pill-ocher" style="font-family:var(--font-jp);font-size:14px;padding:4px 12px">${esc(m)}</span>`).join('')}
        </div>
      `;
    }

    const hl = (txt) => {
      let html = esc(reflowJapanese(txt || ''));
      if (searchScript) {
        const re = new RegExp(`(${searchScript.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'gi');
        html = html.replace(re, '<mark style="background:var(--ocher-soft);color:var(--ink);padding:0 2px;border-radius:3px">$1</mark>');
      }
      return html;
    };

    const showScript = Boolean(q.script && (answered || previewScript));

    return `
      <div style="display:flex;flex-direction:column;gap:12px">
        ${q.question ? `
          <div style="padding:10px 12px;border-radius:8px;background:var(--bg-subtle);border-left:3px solid var(--indigo)">
            <div style="font-size:11px;font-weight:700;color:var(--indigo);margin-bottom:4px">CÂU HỎI (質問)</div>
            <div class="jp-prose" style="font-size:calc(14.5px * var(--font-scale))">${hl(q.question)}</div>
          </div>
        ` : ''}

        ${(q.options || []).length ? `
          <div>
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:6px;flex-wrap:wrap">
              <div style="font-size:11px;font-weight:700;color:var(--muted)">
                ${answered ? 'KẾT QUẢ BÀI NGHE' : 'CHỌN ĐÁP ÁN TRƯỚC KHI XEM LỜI THOẠI'}
              </div>
              ${answered ? `<button class="btn btn-sm btn-ghost" id="ls-retry-q">Làm lại câu này</button>` : ''}
            </div>
            <div class="option-list" style="margin-top:0">
              ${(q.options || []).map((opt, oi) => {
                const n = oi + 1;
                let cls = 'option-btn';
                if (answered) {
                  if (n === Number(q.answer)) cls += ' correct';
                  else if (n === Number(chosen)) cls += ' wrong';
                }
                return `
                  <button class="${cls}" data-ls-opt="${n}" ${answered ? 'disabled' : ''}>
                    <span class="option-num">${n}</span>
                    <span style="flex:1">${hl(opt)}</span>
                    ${answered && n === Number(q.answer) ? `<span class="pill pill-matcha" style="flex-shrink:0">Đáp án đúng</span>` : ''}
                  </button>
                `;
              }).join('')}
            </div>
          </div>
        ` : ''}

        ${!answered && !previewScript ? `
          <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;padding:9px 12px;border-radius:8px;background:var(--bg-subtle);border:1px solid var(--border);font-size:12.5px;color:var(--muted)">
            <span>Nghe audio và bấm chọn phương án 1–4 trước. Chọn xong sẽ hiện đáp án, lời thoại đầy đủ và giải thích.</span>
            ${q.script ? `<button class="btn btn-sm btn-ghost" id="ls-preview-script">Mở xem lời thoại trước</button>` : ''}
          </div>
        ` : ''}

        ${answered ? `
          <div class="explanation-box" style="margin-top:0;border-left-color:${isCorrect ? 'var(--matcha)' : 'var(--vermilion)'}">
            <div style="font-weight:700;margin-bottom:${q.explanation ? '6px' : '0'};color:${isCorrect ? 'var(--matcha)' : 'var(--vermilion)'}">
              ${isCorrect ? 'Chính xác!' : `Chưa đúng — Đáp án đúng: ${q.answer}. ${esc(q.answer_text || (q.options || [])[Number(q.answer) - 1] || '')}`}
            </div>
            ${q.explanation ? `<div>${formatExplanationHtml(q.explanation, searchScript)}</div>` : ''}
          </div>
        ` : ''}

        ${showScript ? `
          <div style="padding:12px 14px;border-radius:8px;background:var(--bg-subtle);border:1px solid var(--border)">
            <div style="font-size:11px;font-weight:700;color:var(--muted);margin-bottom:6px">LỜI THOẠI BĂNG ĐỌC (スクリプト)</div>
            <div class="jp-prose" style="font-size:calc(14.8px * var(--font-scale))">${hl(q.script)}</div>
          </div>
        ` : ''}
      </div>
    `;
  }

  function formatScriptByTier(rawText) {
    if (!rawText) return '<div class="empty-state" style="padding:28px 16px">Cuốn này học trực tiếp qua hình biểu đồ phía trên kết hợp âm thanh gốc.</div>';
    if (scriptTier === 'blind') {
      return `<div class="empty-state" style="padding:36px 16px"><div>Đang bật chế độ <b>Nghe mù (ẩn chữ)</b> để tập trung 100% vào âm thanh.</div><button class="btn btn-sm" id="reveal-kw-btn">Hiện từ khóa &amp; bẫy kính ngữ</button></div>`;
    }
    if (scriptTier === 'keywords') {
      const matches = [...new Set(rawText.match(KEIGO_TRAP_RE) || [])];
      if (!matches.length) return `<div class="empty-state">Không phát hiện cụm kính ngữ nổi bật ở phần này. Chuyển sang <b>Hiện toàn bộ lời thoại</b> để xem đầy đủ.</div>`;
      return `
        <div class="stat-label" style="margin-bottom:10px">Từ khóa &amp; bẫy kính ngữ trong phần này (${matches.length} cụm)</div>
        <div style="display:flex;flex-wrap:wrap;gap:8px">
          ${matches.map(m => `<span class="pill pill-ocher" style="font-family:var(--font-jp);font-size:14px;padding:4px 12px">${esc(m)}</span>`).join('')}
        </div>
      `;
    }
    let html = esc(reflowJapanese(rawText));
    if (searchScript) {
      const re = new RegExp(`(${searchScript.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'gi');
      html = html.replace(re, '<mark style="background:var(--ocher-soft);color:var(--ink);padding:0 2px;border-radius:3px">$1</mark>');
    }
    return html;
  }

  function draw() {
    const tracks = loadedBook?.audio_tracks || [];
    const docs = loadedBook?.documents || [];
    let sections = docs.flatMap(d => d.sections || []);
    // Filter out non-script visual/front-matter OCR noise in Book 09 (keep only real scripts p.66+)
    if (selectedBookId === '09_bjt_official_mock') {
      const cleanSecs = sections.filter(s => (s.page_range?.[0] || 0) >= 66 && (s.content || '').length > 800);
      if (cleanSecs.length) sections = cleanSecs;
    }
    if (secIdx >= sections.length) secIdx = 0;
    const currentTrack = tracks[trackIdx] || '';
    const tMeta = loadedBook?.track_meta?.[currentTrack] || null;
    const matchedQ = trackQuizMap.get(currentTrack) || null;
    const hasQuizBank = trackQuizMap.size > 0;
    const isIntroTrack = Boolean(hasQuizBank && !matchedQ && !showFullSection);
    const imgUrl = tMeta?.image_url || matchedQ?.image_url || '';
    const useSingleTrack = Boolean(matchedQ && !showFullSection);
    const currentSec = sections[secIdx];
    const audioBase = localStorage.getItem(AUDIO_BASE_KEY) || '';

    const dokkaiCount = data.dokkai?.allQuestions?.length || 90;
    container.innerHTML = `
      <div class="tab-bar parent-switcher-strip" style="margin-bottom:10px">
        <button class="tab-btn" data-go-skill="reading">Đọc hiểu (${dokkaiCount})</button>
        <button class="tab-btn" data-go-skill="listening_mix">Nghe &amp; Đề tổng hợp (309)</button>
        <button class="tab-btn" data-go-skill="phone">Kính ngữ &amp; Điện thoại (225)</button>
        <button class="tab-btn active">Shadowing (334)</button>
      </div>
      <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:10px">
        <select class="search-input" id="ls-book-select" style="flex:1;min-width:220px;max-width:420px;font-weight:600" aria-label="Chọn bộ đĩa nghe">
          ${audioBooks.map(b => `
            <option value="${esc(b.id)}" ${b.id === selectedBookId ? 'selected' : ''}>
              ${esc(b.title.split('(')[0].trim())} (${b.audio_tracks} bài)
            </option>
          `).join('')}
        </select>

        <details style="position:relative">
          <summary class="btn btn-sm" style="list-style:none;cursor:pointer">${ICONS.settings} Tùy chọn offline</summary>
          <div class="card" style="position:absolute;right:0;top:calc(100% + 6px);z-index:30;width:250px;padding:12px;display:flex;flex-direction:column;gap:8px;box-shadow:var(--shadow-hover)">
            <div style="font-size:12px;color:var(--muted)" id="cache-status-badge">${esc(cacheStatusText || 'Hỗ trợ lưu offline')}</div>
            <button class="btn btn-sm btn-primary" id="cache-book-btn">${ICONS.download} Lưu offline bộ đĩa này</button>
            <button class="btn btn-sm btn-ghost" id="clear-cache-btn">${ICONS.trash} Xóa cache âm thanh</button>
            <button class="btn btn-sm" id="audio-cdn-btn">Đổi nguồn âm thanh</button>
          </div>
        </details>
      </div>

      ${memoUrl ? `
        <div class="card" style="margin-bottom:10px;padding:10px 12px;display:flex;align-items:center;gap:10px;flex-wrap:wrap;border-left:3px solid var(--matcha)">
          <span class="pill pill-matcha">Bản thu Shadowing</span>
          <audio controls src="${memoUrl}" style="flex:1;min-width:200px;height:32px"></audio>
          <button class="btn btn-sm btn-ghost" id="ls-memo-clear">${ICONS.trash} Xóa</button>
        </div>
      ` : ''}

      <div class="split-pane" style="grid-template-columns:255px minmax(0,1fr)">
        <div class="card split-pane-col" style="padding:8px">
          <div class="stat-label" style="padding:4px 8px">Danh sách bài nghe (${tracks.length})</div>
          ${tracks.map((t, i) => {
            const m = loadedBook?.track_meta?.[t];
            const disp = m?.label || t.split('/').pop().replace(/\.mp3$/i, '').replace(/^.*?(_\d+|CD\d+-\d+)$/i, 'Track$1');
            return `
              <button class="nav-item ${i === trackIdx ? 'active' : ''}" data-track="${i}" style="padding:6px 8px;font-size:12.5px">
                <span class="tabular" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${i + 1}. ${esc(disp)}</span>
              </button>
            `;
          }).join('')}
        </div>

        <div class="card split-pane-col" style="padding:14px">
          ${imgUrl ? `
            <div style="margin-bottom:12px">
              <div class="visual-frame">
                <img data-zoomable data-caption="${esc(tMeta?.label || matchedQ?.part || `Bài ${trackIdx + 1}`)}" src="${esc(getCdnUrl(imgUrl))}" alt="Hình đề bài nghe hiểu" onerror="const wrap=this.closest('.visual-frame')?.parentElement;if(wrap)wrap.style.display='none';">
                <div class="visual-zoom-hint">${ICONS.search} Bấm vào ảnh để phóng to</div>
              </div>
            </div>
          ` : ''}

          ${isIntroTrack ? `
            <div style="padding:18px 16px;border-radius:10px;background:var(--bg-subtle);border:1px solid var(--border);display:flex;flex-direction:column;gap:10px">
              <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
                <span class="pill pill-indigo">練習</span>
                <strong style="font-size:15px">Bài nghe hướng dẫn / làm mẫu (練習)</strong>
              </div>
              <p style="margin:0;font-size:13.5px;line-height:1.6;color:var(--ink-2)">
                Nghe âm thanh kết hợp xem hình phía trên để nắm dạng đề. Chọn bài tiếp theo trong danh sách bên trái để bắt đầu làm bài.
              </p>
              <div style="display:flex;gap:8px;flex-wrap:wrap">
                ${trackIdx < tracks.length - 1 ? `<button class="btn btn-primary btn-sm" id="ls-next-from-intro">Chuyển sang bài tiếp theo →</button>` : ''}
                ${sections.length ? `<button class="btn btn-sm" id="ls-open-full-sec">Mở lời thoại cả chương</button>` : ''}
              </div>
            </div>
          ` : (useSingleTrack || sections.length) ? `
            <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:10px;padding-bottom:8px;border-bottom:1px solid var(--border)">
              <div style="display:flex;gap:5px;flex-wrap:wrap">
                <button class="tab-btn ${scriptTier === 'blind' ? 'active' : ''}" data-tier="blind">Ẩn chữ</button>
                <button class="tab-btn ${scriptTier === 'keywords' ? 'active' : ''}" data-tier="keywords">Từ khóa kính ngữ</button>
                <button class="tab-btn ${scriptTier === 'full' ? 'active' : ''}" data-tier="full">Lời thoại</button>
              </div>
              <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center">
                ${matchedQ ? `
                  <button class="btn btn-sm btn-ghost" id="ls-toggle-scope" title="Chuyển giữa đúng 1 bài hiện tại và toàn bộ chương">
                    ${showFullSection ? 'Chỉ xem bài này' : 'Xem cả chương'}
                  </button>
                ` : (hasQuizBank && showFullSection ? `
                  <button class="btn btn-sm btn-ghost" id="ls-toggle-scope">Ẩn lời thoại cả chương</button>
                ` : '')}
                ${!useSingleTrack && sections.length > 1 ? `
                  <select class="search-input" id="ls-sec-select" style="padding:4px 8px;font-size:12.5px;max-width:190px" aria-label="Chọn phần lời thoại">
                    ${sections.map((s, i) => `<option value="${i}" ${i === secIdx ? 'selected' : ''}>${esc(s.title.slice(0, 26))}</option>`).join('')}
                  </select>
                ` : ''}
                <input class="search-input" id="ls-script-search" type="search" placeholder="Tìm trong lời thoại..." value="${esc(searchScript)}" style="max-width:170px;padding:4px 8px;font-size:12.5px">
              </div>
            </div>
            ${useSingleTrack
              ? renderSingleTrackScript(matchedQ)
              : `<div class="jp-text">${formatScriptByTier(currentSec?.content)}</div>`
            }
          ` : ''}
        </div>
      </div>
    `;

    bindLightboxImages(container);
    renderStickyBar(tracks, currentTrack, tMeta?.label);
    refreshCacheStatus();

    container.querySelectorAll('[data-go-skill]').forEach(btn => {
      btn.addEventListener('click', () => navigate?.('practice', { skill: btn.dataset.goSkill }));
    });
    container.querySelector('#ls-book-select')?.addEventListener('change', e => selectBook(e.target.value));
    container.querySelector('#cache-book-btn')?.addEventListener('click', () => cacheCurrentBookAudio(tracks));
    container.querySelector('#clear-cache-btn')?.addEventListener('click', clearAudioCache);
    container.querySelector('#audio-cdn-btn')?.addEventListener('click', () => {
      const next = prompt('Nhập địa chỉ nguồn âm thanh tùy chỉnh (để trống để dùng CDN mặc định):', audioBase);
      if (next !== null) { localStorage.setItem(AUDIO_BASE_KEY, next.trim()); showToast('Đã cập nhật nguồn âm thanh.'); draw(); }
    });
    container.querySelector('#ls-memo-clear')?.addEventListener('click', () => {
      if (memoUrl) URL.revokeObjectURL(memoUrl);
      memoUrl = null;
      draw();
    });
    container.querySelector('#reveal-kw-btn')?.addEventListener('click', () => { scriptTier = 'keywords'; draw(); });
    container.querySelector('#ls-reveal-full-btn')?.addEventListener('click', () => { scriptTier = 'full'; draw(); });
    container.querySelector('#ls-toggle-scope')?.addEventListener('click', () => { showFullSection = !showFullSection; draw(); });
    container.querySelector('#ls-open-full-sec')?.addEventListener('click', () => { showFullSection = true; draw(); });
    container.querySelector('#ls-next-from-intro')?.addEventListener('click', () => {
      if (trackIdx < tracks.length - 1) {
        trackIdx++; loopA = null; loopB = null; showFullSection = false; previewScript = false; draw();
        setTimeout(() => stickyBarEl?.querySelector('#ls-audio-el')?.play().catch(() => {}), 60);
      }
    });
    container.querySelector('#ls-preview-script')?.addEventListener('click', () => { previewScript = true; draw(); });
    container.querySelector('#ls-retry-q')?.addEventListener('click', () => {
      if (!matchedQ) return;
      delete trackAnswers[matchedQ.qKey || matchedQ.id];
      previewScript = false;
      draw();
    });
    container.querySelectorAll('[data-ls-opt]').forEach(b => b.addEventListener('click', () => {
      if (!matchedQ) return;
      const qKey = matchedQ.qKey || matchedQ.id;
      const chosen = Number(b.dataset.lsOpt);
      trackAnswers[qKey] = chosen;
      const ok = store.recordDokkaiAnswer(qKey, chosen, matchedQ);
      if (!ok) showToast('Chưa đúng — Đã lưu vào Sổ tay ôn tập.');
      draw();
    }));
    container.querySelectorAll('[data-tier]').forEach(b => b.addEventListener('click', () => { scriptTier = b.dataset.tier; draw(); }));
    container.querySelectorAll('[data-track]').forEach(b => b.addEventListener('click', () => {
      trackIdx = Number(b.dataset.track); loopA = null; loopB = null; showFullSection = false; previewScript = false; draw();
      setTimeout(() => stickyBarEl?.querySelector('#ls-audio-el')?.play().catch(() => {}), 60);
    }));
    container.querySelector('#ls-sec-select')?.addEventListener('change', e => { secIdx = Number(e.target.value); draw(); });
    container.querySelector('#ls-script-search')?.addEventListener('input', e => { searchScript = e.target.value; draw(); });
  }

  selectBook(selectedBookId);
  return () => {
    removeStickyBar();
    if (memoUrl) URL.revokeObjectURL(memoUrl);
  };
}
