// Smart Book Reader — Reads all extended digitized BJT Books (05–15)
import { ICONS } from '../core/icons.js';
import { loadBookByEntry } from '../core/dataLoader.js';
import { speakJapanese } from '../core/audioPlayer.js';
import { store, showToast } from '../core/store.js';

function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

export function renderLibrary(container, data, params = {}) {
  const readerBooks = (data.manifest?.datasets || []).filter(b =>
    !['01_phone', '02_email', '03_keigo_guide', '04_dokkai_yellow'].includes(b.id)
  );
  let selectedId = params.bookId && readerBooks.some(b => b.id === params.bookId)
    ? params.bookId
    : readerBooks[0]?.id;
  let loadedBook = null;
  let activeSec = 0;
  let search = params.search || '';

  async function openBook(id) {
    selectedId = id;
    activeSec = 0;
    container.innerHTML = `<div class="empty-state">Đang tải nội dung sách...</div>`;
    const entry = readerBooks.find(b => b.id === id);
    loadedBook = await loadBookByEntry(entry);
    draw();
  }

  function getSections(book) {
    if (!book) return [];
    if (Array.isArray(book.sections)) return book.sections;
    if (Array.isArray(book.documents)) return book.documents.flatMap(d => d.sections || []);
    return [];
  }

  function draw() {
    const entry = readerBooks.find(b => b.id === selectedId);
    const sections = getSections(loadedBook);
    const cur = sections[activeSec] || sections[0];
    let bodyHtml = cur ? esc(cur.content) : 'Chưa có nội dung.';
    if (search && cur) {
      const re = new RegExp(`(${search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'gi');
      bodyHtml = bodyHtml.replace(re, '<mark style="background:var(--gold-soft);color:var(--ink);padding:0 2px;border-radius:3px">$1</mark>');
    }

    container.innerHTML = `
      <div class="page-header">
        <div>
          <h1 class="page-title">Thư viện Đọc sách Thông minh (Smart Reader)</h1>
          <p class="page-desc">Đọc, tra cứu, nghe TTS & bookmark toàn bộ 11 cuốn Kính ngữ, Tác phong, Sổ tay & Mẫu câu 500.</p>
        </div>
      </div>

      <div class="toolbar">
        <select class="search-input" id="lib-book-select" style="max-width:420px;font-weight:600">
          ${readerBooks.map(b => `<option value="${esc(b.id)}" ${b.id === selectedId ? 'selected' : ''}>${esc(b.title)} (${esc(b.level)})</option>`).join('')}
        </select>
        <input class="search-input" id="lib-search" type="search" placeholder="Tìm trong chương đang mở..." value="${esc(search)}">
      </div>

      <div style="display:grid;grid-template-columns:260px minmax(0,1fr);gap:18px;align-items:start" class="lib-split">
        <div class="card" style="padding:10px;max-height:66vh;overflow-y:auto">
          <div class="stat-label" style="padding:6px 8px">Mục lục (${sections.length} phần)</div>
          ${sections.map((s, i) => `
            <button class="nav-item ${i === activeSec ? 'active' : ''}" data-sec="${i}" style="padding:8px 10px;font-size:13px">
              <span style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(s.title)}</span>
              ${s.page_range ? `<span class="nav-badge">p.${s.page_range[0]}</span>` : ''}
            </button>
          `).join('')}
        </div>

        <div class="card">
          ${cur ? `
            <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px;flex-wrap:wrap;margin-bottom:14px;padding-bottom:12px;border-bottom:1px solid var(--border)">
              <div>
                <div style="display:flex;gap:6px;margin-bottom:6px">
                  <span class="pill pill-indigo">${esc(entry?.pillar || '')}</span>
                  ${cur.page_range ? `<span class="pill">Trang ${cur.page_range[0]}–${cur.page_range[1]}</span>` : ''}
                </div>
                <h2 style="margin:0;font-family:var(--font-serif);font-size:19px">${esc(cur.title)}</h2>
              </div>
              <div style="display:flex;gap:6px">
                <button class="btn btn-sm" id="lib-tts-btn">${ICONS.audio} Đọc TTS</button>
                <button class="btn btn-sm" id="lib-bm-btn">${ICONS.bookmark} Lưu Bookmark</button>
              </div>
            </div>
            <div class="jp-text">${bodyHtml}</div>
          ` : `<div class="empty-state">Không có nội dung.</div>`}
        </div>
      </div>
    `;

    if (window.innerWidth <= 860) {
      const sp = container.querySelector('.lib-split');
      if (sp) sp.style.gridTemplateColumns = '1fr';
    }

    container.querySelector('#lib-book-select').addEventListener('change', e => openBook(e.target.value));
    container.querySelector('#lib-search').addEventListener('input', e => { search = e.target.value; draw(); });
    container.querySelectorAll('[data-sec]').forEach(b => b.addEventListener('click', () => { activeSec = Number(b.dataset.sec); draw(); }));

    container.querySelector('#lib-tts-btn')?.addEventListener('click', () => {
      if (cur) speakJapanese(cur.content.slice(0, 700), cur.title);
    });

    container.querySelector('#lib-bm-btn')?.addEventListener('click', () => {
      if (!cur) return;
      store.toggleBookmark({
        id: `lib_${selectedId}_${activeSec}`,
        type: 'book',
        title: `${entry?.title} — ${cur.title}`,
        front: cur.title,
        back: cur.content.slice(0, 400),
        source: entry?.title
      });
      showToast('Đã lưu mục này vào Bookmarks');
    });
  }

  openBook(selectedId);
}
