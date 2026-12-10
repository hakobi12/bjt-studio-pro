// Listening & Shadowing Studio — 3-Tier Script + Voice Memo Shadowing + Smart Offline Audio Cache
import { ICONS } from '../core/icons.js';
import { loadBookByEntry } from '../core/dataLoader.js';
import { renderSkeleton, showToast } from '../core/store.js';
import { reflowJapanese } from '../core/formatJp.js';

function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

const AUDIO_BASE_KEY = 'bjt_audio_base_url';
const AUDIO_CACHE_NAME = 'bjt-audio-v1';
const KEIGO_TRAP_RE = /(?:お[ぁ-ん一-龥]{1,6}(?:になり|いたし|ください|願い|待ち|掛け|越し)|ご[一-龥]{1,4}(?:いただき|ください|連絡|確認|案内|査収|承知|存じ)|させて(?:いただき|もらい)|申し(?:上げ|訳)|恐れ入り|かしこまり|承知|拝見|伺(?:い|っ|う)|参(?:り|っ|る)|ございま|存じ(?:ます|上げ)|いかがでしょう|よろしいでしょう)/g;

export function renderListening(container, data, params = {}) {
  const audioBooks = (data.manifest?.datasets || []).filter(b => (b.audio_tracks || 0) > 0);
  let selectedBookId = params.bookId && audioBooks.some(b => b.id === params.bookId)
    ? params.bookId
    : audioBooks[0]?.id;
  let loadedBook = null;
  let trackIdx = 0;
  let secIdx = 0;
  let scriptTier = 'full'; // blind | keywords | full
  let searchScript = params.search || '';
  let loopA = null;
  let loopB = null;
  let playbackRate = 1.0;
  let stickyBarEl = null;

  // Voice Memo Shadowing state (MediaRecorder API)
  let mediaRecorder = null;
  let isRecording = false;
  let memoUrl = null;
  let cacheStatusText = '';

  function removeStickyBar() {
    if (stickyBarEl) { stickyBarEl.remove(); stickyBarEl = null; }
  }

  function getAudioUrl(relPath) {
    if (!relPath) return '';
    const isLocal = ['localhost', '127.0.0.1', ''].includes(window.location.hostname);
    const customBase = (localStorage.getItem(AUDIO_BASE_KEY) || '').trim().replace(/\/+$/, '');
    const defaultOnlineBase = 'https://raw.githubusercontent.com/hakobi12/bjt-audio-cdn/main';
    const encodePath = p => p.split('/').map(seg => encodeURIComponent(seg)).join('/');
    if (customBase) return `${customBase}/${encodePath(relPath.replace(/^\/?audio\//, ''))}`;
    if (isLocal) return encodePath(relPath);
    return `${defaultOnlineBase}/${encodePath(relPath.replace(/^\/?audio\//, ''))}`;
  }

  async function refreshCacheStatus() {
    if (!('caches' in window)) { cacheStatusText = 'Trình duyệt không hỗ trợ Cache Storage.'; return; }
    try {
      const cache = await caches.open(AUDIO_CACHE_NAME);
      const keys = await cache.keys();
      const bookSlug = selectedBookId;
      const matched = keys.filter(r => r.url.includes(bookSlug.slice(0, 10))).length;
      const est = navigator.storage?.estimate ? await navigator.storage.estimate() : null;
      const usedMb = est?.usage ? (est.usage / (1024 * 1024)).toFixed(1) : '?';
      cacheStatusText = `Đã lưu offline: ${keys.length} tracks (${usedMb} MB dùng tổng)`;
      const el = container.querySelector('#cache-status-badge');
      if (el) el.textContent = cacheStatusText;
    } catch {
      cacheStatusText = '';
    }
  }

  async function cacheCurrentBookAudio(tracks) {
    if (!('caches' in window)) { showToast('Trình duyệt không hỗ trợ lưu offline.'); return; }
    const cache = await caches.open(AUDIO_CACHE_NAME);
    let done = 0;
    showToast(`Bắt đầu tải ${tracks.length} track vào bộ nhớ offline...`);
    for (const t of tracks) {
      const url = getAudioUrl(t);
      try {
        const hit = await cache.match(url);
        if (!hit) await cache.add(url);
        done++;
        const el = container.querySelector('#cache-status-badge');
        if (el && (done % 5 === 0 || done === tracks.length)) {
          el.textContent = `Đang lưu offline: ${done}/${tracks.length} tracks...`;
        }
      } catch { /* skip failed track */ }
    }
    showToast(`Đã lưu offline ${done}/${tracks.length} track!`);
    refreshCacheStatus();
  }

  async function clearAudioCache() {
    if (!('caches' in window)) return;
    await caches.delete(AUDIO_CACHE_NAME);
    showToast('Đã xóa toàn bộ bộ nhớ đệm audio offline.');
    refreshCacheStatus();
  }

  async function toggleVoiceMemo() {
    if (isRecording && mediaRecorder) {
      mediaRecorder.stop();
      isRecording = false;
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      showToast('Trình duyệt không hỗ trợ ghi âm MediaRecorder.');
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
        showToast('Đã thu giọng Shadowing! Bấm phát bên dưới để đối chiếu.');
        draw();
      };
      mediaRecorder.start();
      isRecording = true;
      showToast('Đang thu âm giọng Shadowing... Bấm lại để dừng.');
      const btn = stickyBarEl?.querySelector('#ls-memo-btn');
      if (btn) { btn.className = 'btn btn-sm btn-vermilion'; btn.textContent = 'Dừng thu'; }
    } catch {
      showToast('Chưa cấp quyền Micro để thu âm Shadowing.');
    }
  }

  async function selectBook(id) {
    selectedBookId = id;
    trackIdx = 0;
    secIdx = 0;
    loopA = null;
    loopB = null;
    container.innerHTML = renderSkeleton(3);
    const entry = audioBooks.find(b => b.id === id);
    loadedBook = await loadBookByEntry(entry);
    draw();
  }

  function renderStickyBar(tracks, currentTrack) {
    removeStickyBar();
    stickyBarEl = document.createElement('div');
    stickyBarEl.className = 'sticky-audio-bar';
    stickyBarEl.innerHTML = `
      <div style="display:flex;align-items:center;gap:8px;min-width:160px;max-width:220px">
        <span class="pill pill-indigo">${tracks.length ? trackIdx + 1 : 0}/${tracks.length}</span>
        <span style="font-size:12px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(currentTrack.split('/').pop() || 'Chưa chọn')}</span>
      </div>
      <audio id="ls-audio-el" controls style="flex:1;min-width:200px;height:36px" src="${esc(getAudioUrl(currentTrack))}"></audio>
      <div style="display:flex;gap:5px;flex-wrap:wrap">
        <button class="btn btn-sm" id="ls-prev" ${trackIdx <= 0 ? 'disabled' : ''}>←</button>
        <button class="btn btn-sm" id="ls-next" ${trackIdx >= tracks.length - 1 ? 'disabled' : ''}>→</button>
        <button class="btn btn-sm tabular" id="ls-rate">${playbackRate}x</button>
        <button class="btn btn-sm ${loopA !== null ? 'btn-primary' : ''}" id="ls-loop-a">A${loopA !== null ? ` ${loopA.toFixed(0)}s` : ''}</button>
        <button class="btn btn-sm ${loopB !== null ? 'btn-ocher' : ''}" id="ls-loop-b">B${loopB !== null ? ` ${loopB.toFixed(0)}s` : ''}</button>
        ${loopA !== null || loopB !== null ? `<button class="btn btn-sm btn-ghost" id="ls-loop-clear">Xóa Loop</button>` : ''}
        <button class="btn btn-sm ${isRecording ? 'btn-vermilion' : ''}" id="ls-memo-btn">${isRecording ? 'Dừng thu' : 'Thu Shadowing'}</button>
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
          trackIdx++; loopA = null; loopB = null; draw();
          setTimeout(() => stickyBarEl?.querySelector('#ls-audio-el')?.play().catch(() => {}), 80);
        }
      });
    }

    stickyBarEl.querySelector('#ls-prev')?.addEventListener('click', () => { if (trackIdx > 0) { trackIdx--; draw(); } });
    stickyBarEl.querySelector('#ls-next')?.addEventListener('click', () => { if (trackIdx < tracks.length - 1) { trackIdx++; draw(); } });
    stickyBarEl.querySelector('#ls-rate')?.addEventListener('click', () => {
      const rates = [0.75, 0.9, 1.0, 1.15, 1.3, 1.5];
      playbackRate = rates[(rates.indexOf(playbackRate) + 1) % rates.length];
      if (audioEl) audioEl.playbackRate = playbackRate;
      stickyBarEl.querySelector('#ls-rate').textContent = `${playbackRate}x`;
    });
    stickyBarEl.querySelector('#ls-loop-a')?.addEventListener('click', () => {
      if (audioEl) { loopA = audioEl.currentTime; showToast(`Điểm A: ${loopA.toFixed(1)}s`); renderStickyBar(tracks, currentTrack); }
    });
    stickyBarEl.querySelector('#ls-loop-b')?.addEventListener('click', () => {
      if (audioEl) { loopB = audioEl.currentTime; showToast(`Điểm B: ${loopB.toFixed(1)}s — Đang lặp A-B`); renderStickyBar(tracks, currentTrack); }
    });
    stickyBarEl.querySelector('#ls-loop-clear')?.addEventListener('click', () => { loopA = null; loopB = null; renderStickyBar(tracks, currentTrack); });
    stickyBarEl.querySelector('#ls-memo-btn')?.addEventListener('click', toggleVoiceMemo);
  }

  function formatScriptByTier(rawText) {
    if (!rawText) return 'Chưa có nội dung văn bản cho sách này.';
    if (scriptTier === 'blind') {
      return `<div class="empty-state" style="padding:36px 16px"><div>Chế độ <b>Blind Listening</b> đang bật — tập trung nghe 100% không nhìn chữ.</div><button class="btn btn-sm" id="reveal-kw-btn">Hiện từ khóa & bẫy kính ngữ</button></div>`;
    }
    if (scriptTier === 'keywords') {
      const matches = [...new Set(rawText.match(KEIGO_TRAP_RE) || [])];
      if (!matches.length) return `<div class="empty-state">Không phát hiện cụm bẫy kính ngữ nổi bật ở mục này. Chuyển sang <b>Full Script</b> để đọc chi tiết.</div>`;
      return `
        <div class="stat-label" style="margin-bottom:10px">Từ khóa & Bẫy kính ngữ xuất hiện trong phần này (${matches.length} cụm)</div>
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
    const sections = docs.flatMap(d => d.sections || []);
    const currentTrack = tracks[trackIdx] || '';
    const currentSec = sections[secIdx];
    const audioBase = localStorage.getItem(AUDIO_BASE_KEY) || '';

    container.innerHTML = `
      <div class="page-header">
        <div>
          <h1 class="page-title">Listening & Shadowing Studio (334 Tracks)</h1>
          <p class="page-desc">Ẩn script 3 nấc (Blind → Từ khóa/Bẫy kính ngữ → Full), thu giọng Shadowing & lưu offline từng bộ đĩa.</p>
        </div>
        <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center">
          <span class="pill" id="cache-status-badge">${esc(cacheStatusText || 'Cache offline sẵn sàng')}</span>
          <button class="btn btn-sm btn-primary" id="cache-book-btn">${ICONS.download} Lưu offline bộ này</button>
          <button class="btn btn-sm btn-ghost" id="clear-cache-btn">${ICONS.trash} Xóa cache</button>
          <button class="btn btn-sm" id="audio-cdn-btn">Audio URL</button>
        </div>
      </div>

      <div class="tab-bar">
        ${audioBooks.map(b => `
          <button class="tab-btn ${b.id === selectedBookId ? 'active' : ''}" data-abook="${esc(b.id)}">
            ${esc(b.title.split('(')[0].trim())} (${b.audio_tracks})
          </button>
        `).join('')}
      </div>

      ${memoUrl ? `
        <div class="card" style="margin-bottom:16px;display:flex;align-items:center;gap:12px;flex-wrap:wrap;border-left:3px solid var(--matcha)">
          <span class="pill pill-matcha">Bản thu Shadowing của bạn</span>
          <audio controls src="${memoUrl}" style="flex:1;min-width:220px;height:34px"></audio>
          <button class="btn btn-sm btn-ghost" id="ls-memo-clear">${ICONS.trash} Xóa</button>
        </div>
      ` : ''}

      <div class="split-pane" style="grid-template-columns:270px minmax(0,1fr)">
        <div class="card split-pane-col" style="padding:10px">
          <div class="stat-label" style="padding:6px 8px">Danh sách Audio (${tracks.length})</div>
          ${tracks.map((t, i) => `
            <button class="nav-item ${i === trackIdx ? 'active' : ''}" data-track="${i}" style="padding:7px 10px;font-size:12.5px">
              <span class="tabular" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${i + 1}. ${esc(t.split('/').pop())}</span>
            </button>
          `).join('')}
        </div>

        <div class="card split-pane-col">
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:12px;padding-bottom:10px;border-bottom:1px solid var(--border)">
            <div style="display:flex;gap:6px;flex-wrap:wrap">
              <button class="tab-btn ${scriptTier === 'blind' ? 'active' : ''}" data-tier="blind">1. Blind (Ẩn)</button>
              <button class="tab-btn ${scriptTier === 'keywords' ? 'active' : ''}" data-tier="keywords">2. Từ khóa & Bẫy kính ngữ</button>
              <button class="tab-btn ${scriptTier === 'full' ? 'active' : ''}" data-tier="full">3. Full Script</button>
            </div>
            <input class="search-input" id="ls-script-search" type="search" placeholder="Tìm trong script..." value="${esc(searchScript)}" style="max-width:200px;padding:5px 10px">
          </div>

          <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:12px">
            ${sections.map((s, i) => `
              <button class="tab-btn ${i === secIdx ? 'active' : ''}" data-sec="${i}" style="font-size:11.5px;padding:4px 9px">${esc(s.title.slice(0, 24))}</button>
            `).join('')}
          </div>

          <div class="jp-text">${formatScriptByTier(currentSec?.content)}</div>
        </div>
      </div>
    `;

    renderStickyBar(tracks, currentTrack);
    refreshCacheStatus();

    container.querySelector('#cache-book-btn').addEventListener('click', () => cacheCurrentBookAudio(tracks));
    container.querySelector('#clear-cache-btn').addEventListener('click', clearAudioCache);
    container.querySelector('#audio-cdn-btn').addEventListener('click', () => {
      const next = prompt('Nhập Audio Base URL (để trống để tự dùng bjt-audio-cdn / local):', audioBase);
      if (next !== null) { localStorage.setItem(AUDIO_BASE_KEY, next.trim()); showToast('Đã cập nhật Audio Base URL.'); draw(); }
    });
    container.querySelector('#ls-memo-clear')?.addEventListener('click', () => {
      if (memoUrl) URL.revokeObjectURL(memoUrl);
      memoUrl = null;
      draw();
    });
    container.querySelector('#reveal-kw-btn')?.addEventListener('click', () => { scriptTier = 'keywords'; draw(); });
    container.querySelectorAll('[data-tier]').forEach(b => b.addEventListener('click', () => { scriptTier = b.dataset.tier; draw(); }));
    container.querySelectorAll('[data-abook]').forEach(b => b.addEventListener('click', () => selectBook(b.dataset.abook)));
    container.querySelectorAll('[data-track]').forEach(b => b.addEventListener('click', () => {
      trackIdx = Number(b.dataset.track); loopA = null; loopB = null; draw();
      setTimeout(() => stickyBarEl?.querySelector('#ls-audio-el')?.play().catch(() => {}), 60);
    }));
    container.querySelectorAll('[data-sec]').forEach(b => b.addEventListener('click', () => { secIdx = Number(b.dataset.sec); draw(); }));
    container.querySelector('#ls-script-search')?.addEventListener('input', e => { searchScript = e.target.value; draw(); });
  }

  selectBook(selectedBookId);
  return () => {
    removeStickyBar();
    if (memoUrl) URL.revokeObjectURL(memoUrl);
  };
}
