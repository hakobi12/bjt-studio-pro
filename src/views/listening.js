// Listening & Shadowing Studio — 334 Offline/CDN Audio Tracks + A-B Loop + Split-View Script Reader
import { ICONS } from '../core/icons.js';
import { loadBookByEntry } from '../core/dataLoader.js';
import { showToast } from '../core/store.js';

function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

const AUDIO_BASE_KEY = 'bjt_audio_base_url';

export function renderListening(container, data, params = {}) {
  const audioBooks = (data.manifest?.datasets || []).filter(b => (b.audio_tracks || 0) > 0);
  let selectedBookId = params.bookId && audioBooks.some(b => b.id === params.bookId)
    ? params.bookId
    : audioBooks[0]?.id;
  let loadedBook = null;
  let trackIdx = 0;
  let secIdx = 0;
  let searchScript = params.search || '';
  let loopA = null;
  let loopB = null;
  let playbackRate = 1.0;
  let audioEl = null;

  function getAudioUrl(relPath) {
    if (!relPath) return '';
    const isLocal = ['localhost', '127.0.0.1', ''].includes(window.location.hostname);
    const customBase = (localStorage.getItem(AUDIO_BASE_KEY) || '').trim().replace(/\/+$/, '');
    const defaultOnlineBase = 'https://raw.githubusercontent.com/hakobi12/bjt-audio-cdn/main';
    const encodePath = (p) => p.split('/').map(seg => encodeURIComponent(seg)).join('/');

    if (customBase) {
      const stripped = relPath.replace(/^\/?audio\//, '');
      return `${customBase}/${encodePath(stripped)}`;
    }
    if (isLocal) {
      return encodePath(relPath);
    }
    // Online (Vercel / GitHub Pages): stream directly from hakobi12/bjt-audio-cdn
    const stripped = relPath.replace(/^\/?audio\//, '');
    return `${defaultOnlineBase}/${encodePath(stripped)}`;
  }

  async function selectBook(id) {
    selectedBookId = id;
    trackIdx = 0;
    secIdx = 0;
    loopA = null;
    loopB = null;
    container.innerHTML = `<div class="empty-state">Đang tải dữ liệu sách & danh sách audio...</div>`;
    const entry = audioBooks.find(b => b.id === id);
    loadedBook = await loadBookByEntry(entry);
    draw();
  }

  function draw() {
    const entry = audioBooks.find(b => b.id === selectedBookId);
    const tracks = loadedBook?.audio_tracks || [];
    const docs = loadedBook?.documents || [];
    const sections = docs.flatMap(d => d.sections || []);
    const currentTrack = tracks[trackIdx] || '';
    const currentSec = sections[secIdx];
    const audioBase = localStorage.getItem(AUDIO_BASE_KEY) || '';

    let scriptHtml = currentSec ? esc(currentSec.content) : 'Chưa có nội dung văn bản cho sách này.';
    if (searchScript && currentSec) {
      const re = new RegExp(`(${searchScript.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'gi');
      scriptHtml = scriptHtml.replace(re, '<mark style="background:var(--gold-soft);color:var(--ink);padding:0 2px;border-radius:3px">$1</mark>');
    }

    container.innerHTML = `
      <div class="page-header">
        <div>
          <h1 class="page-title">Listening & Shadowing Studio (334 Tracks)</h1>
          <p class="page-desc">Luyện nghe Part 1–2 BJT với A-B Loop, chỉnh tốc độ 0.75x–1.5x & đọc Script song song.</p>
        </div>
        <button class="btn btn-sm" id="audio-cdn-btn">Cấu hình Audio URL</button>
      </div>

      <div class="tab-bar">
        ${audioBooks.map(b => `
          <button class="tab-btn ${b.id === selectedBookId ? 'active' : ''}" data-abook="${esc(b.id)}">
            ${esc(b.title.split('(')[0].trim())} (${b.audio_tracks})
          </button>
        `).join('')}
      </div>

      <div class="card" style="margin-bottom:18px;border-left:4px solid var(--indigo)">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;margin-bottom:10px">
          <div>
            <span class="pill pill-indigo">Track ${tracks.length ? trackIdx + 1 : 0} / ${tracks.length}</span>
            <strong style="margin-left:8px;font-size:14px">${esc(currentTrack.split('/').pop() || 'Chưa chọn track')}</strong>
          </div>
          <div style="display:flex;gap:6px;flex-wrap:wrap">
            <button class="btn btn-sm" id="ls-prev" ${trackIdx <= 0 ? 'disabled' : ''}>← Trước</button>
            <button class="btn btn-sm" id="ls-next" ${trackIdx >= tracks.length - 1 ? 'disabled' : ''}>Tiếp →</button>
            <button class="btn btn-sm" id="ls-rate">${playbackRate}x</button>
            <button class="btn btn-sm ${loopA !== null ? 'btn-primary' : ''}" id="ls-loop-a">A${loopA !== null ? ` (${loopA.toFixed(1)}s)` : ''}</button>
            <button class="btn btn-sm ${loopB !== null ? 'btn-vermilion' : ''}" id="ls-loop-b">B${loopB !== null ? ` (${loopB.toFixed(1)}s)` : ''}</button>
            ${loopA !== null || loopB !== null ? `<button class="btn btn-sm btn-ghost" id="ls-loop-clear">Tắt Loop</button>` : ''}
          </div>
        </div>
        <audio id="ls-audio-el" controls style="width:100%" src="${esc(getAudioUrl(currentTrack))}"></audio>
        <div id="ls-audio-warn" style="display:none;margin-top:8px;font-size:12.5px;color:var(--vermilion)">
          Không tải được file audio tại đường dẫn hiện tại. Khi chạy trên Vercel, hãy bấm <b>Cấu hình Audio URL</b> để trỏ tới kho audio R2/CDN (hoặc chạy local qua <code>python serve.py</code> để phát đủ 334 track offline).
        </div>
      </div>

      <div style="display:grid;grid-template-columns:280px minmax(0,1fr);gap:18px;align-items:start" class="listening-split">
        <div class="card" style="padding:10px;max-height:60vh;overflow-y:auto">
          <div class="stat-label" style="padding:6px 8px">Danh sách Audio (${tracks.length})</div>
          ${tracks.map((t, i) => `
            <button class="nav-item ${i === trackIdx ? 'active' : ''}" data-track="${i}" style="padding:7px 10px;font-size:13px">
              <span style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${i + 1}. ${esc(t.split('/').pop())}</span>
            </button>
          `).join('')}
        </div>

        <div class="card">
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;margin-bottom:12px">
            <div style="display:flex;gap:6px;flex-wrap:wrap">
              ${sections.map((s, i) => `
                <button class="tab-btn ${i === secIdx ? 'active' : ''}" data-sec="${i}" style="font-size:12px;padding:5px 10px">
                  ${esc(s.title.slice(0, 26))}
                </button>
              `).join('')}
            </div>
            <input class="search-input" id="ls-script-search" type="search" placeholder="Tìm trong sách..." value="${esc(searchScript)}" style="max-width:220px;padding:6px 10px">
          </div>
          <div class="jp-text" style="max-height:58vh;overflow-y:auto;padding-right:6px">${scriptHtml}</div>
        </div>
      </div>
    `;

    if (window.innerWidth <= 860) {
      const sp = container.querySelector('.listening-split');
      if (sp) sp.style.gridTemplateColumns = '1fr';
    }

    audioEl = container.querySelector('#ls-audio-el');
    if (audioEl) {
      audioEl.playbackRate = playbackRate;
      audioEl.addEventListener('error', () => {
        const w = container.querySelector('#ls-audio-warn');
        if (w) w.style.display = 'block';
      });
      audioEl.addEventListener('timeupdate', () => {
        if (loopA !== null && loopB !== null && loopB > loopA && audioEl.currentTime >= loopB) {
          audioEl.currentTime = loopA;
        }
      });
      audioEl.addEventListener('ended', () => {
        if (trackIdx < tracks.length - 1) {
          trackIdx++;
          loopA = null;
          loopB = null;
          draw();
          setTimeout(() => container.querySelector('#ls-audio-el')?.play().catch(() => {}), 80);
        }
      });
    }

    container.querySelector('#audio-cdn-btn').addEventListener('click', () => {
      const next = prompt('Nhập Audio Base URL (vd: https://pub-xxx.r2.dev — để trống để dùng local audio/):', audioBase);
      if (next !== null) {
        localStorage.setItem(AUDIO_BASE_KEY, next.trim());
        showToast('Đã cập nhật Audio Base URL');
        draw();
      }
    });

    container.querySelectorAll('[data-abook]').forEach(b => b.addEventListener('click', () => selectBook(b.dataset.abook)));
    container.querySelectorAll('[data-track]').forEach(b => b.addEventListener('click', () => {
      trackIdx = Number(b.dataset.track);
      loopA = null;
      loopB = null;
      draw();
      setTimeout(() => container.querySelector('#ls-audio-el')?.play().catch(() => {}), 60);
    }));
    container.querySelectorAll('[data-sec]').forEach(b => b.addEventListener('click', () => { secIdx = Number(b.dataset.sec); draw(); }));
    container.querySelector('#ls-script-search')?.addEventListener('input', e => { searchScript = e.target.value; draw(); });

    container.querySelector('#ls-prev')?.addEventListener('click', () => { if (trackIdx > 0) { trackIdx--; draw(); } });
    container.querySelector('#ls-next')?.addEventListener('click', () => { if (trackIdx < tracks.length - 1) { trackIdx++; draw(); } });
    container.querySelector('#ls-rate')?.addEventListener('click', () => {
      const rates = [0.75, 0.9, 1.0, 1.15, 1.3, 1.5];
      playbackRate = rates[(rates.indexOf(playbackRate) + 1) % rates.length];
      if (audioEl) audioEl.playbackRate = playbackRate;
      container.querySelector('#ls-rate').textContent = `${playbackRate}x`;
    });
    container.querySelector('#ls-loop-a')?.addEventListener('click', () => {
      if (audioEl) { loopA = audioEl.currentTime; showToast(`Đặt điểm A: ${loopA.toFixed(1)}s`); draw(); }
    });
    container.querySelector('#ls-loop-b')?.addEventListener('click', () => {
      if (audioEl) { loopB = audioEl.currentTime; showToast(`Đặt điểm B: ${loopB.toFixed(1)}s — Đang lặp A-B`); draw(); }
    });
    container.querySelector('#ls-loop-clear')?.addEventListener('click', () => { loopA = null; loopB = null; draw(); });
  }

  selectBook(selectedBookId);
}
