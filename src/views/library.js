// Smart Book Reader — Washi Editorial 2.0 with Skeleton Loading & 68ch Measure
import { ICONS } from '../core/icons.js';
import { loadBookByEntry } from '../core/dataLoader.js';
import { speakJapanese } from '../core/audioPlayer.js';
import { store, renderSkeleton, showToast } from '../core/store.js';
import { attachSelectionPopover } from '../core/selectionPopover.js';
import { reflowJapanese } from '../core/formatJp.js';

function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

export function renderLibrary(container, data, params = {}, openOmniSearch) {
  const detachPop = attachSelectionPopover(container, openOmniSearch, 'Smart Reader');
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
    container.innerHTML = renderSkeleton(3);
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
    const cleanText = cur ? reflowJapanese(cur.content.replace(/\[p\.\d+\]\n?/g, '\n')) : '';
    let bodyHtml = esc(cleanText);
    if (search && cur) {
      const re = new RegExp(`(${search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'gi');
      bodyHtml = bodyHtml.replace(re, '<mark style="background:var(--ocher-soft);color:var(--ink);padding:0 2px;border-radius:3px">$1</mark>');
    }

    container.innerHTML = `
      <div class="page-header">
        <div>
          <h1 class="page-title">Thư viện Đọc sách (${readerBooks.length} đầu sách mở rộng)</h1>
          <p class="page-desc">Trình đọc dễ nhìn theo chuẩn khổ chữ, bôi đen tra cứu nhanh, nghe giọng Nhật tự nhiên và đánh dấu trang.</p>
        </div>
      </div>

      <div class="toolbar">
        <select class="search-input" id="lib-book-select" style="max-width:440px;font-weight:600">
          ${readerBooks.map(b => `<option value="${esc(b.id)}" ${b.id === selectedId ? 'selected' : ''}>${esc(b.title)} (${esc(b.level)})</option>`).join('')}
        </select>
        <input class="search-input" id="lib-search" type="search" placeholder="Tìm trong chương đang mở..." value="${esc(search)}">
      </div>

      ${!sections.length
        ? `<div class="empty-state">
            <div>${loadedBook?.reocr_reason ? esc(loadedBook.reocr_reason) : 'Cuốn sách này chưa có nội dung văn bản.'}</div>
            <button class="btn btn-primary btn-sm" id="lib-switch-first">Mở sách khác (Luyện tập Kính ngữ)</button>
          </div>`
        : `<div class="split-pane" style="grid-template-columns:270px minmax(0,1fr)">
            <div class="card split-pane-col" style="padding:10px">
              <div class="stat-label" style="padding:6px 8px">Mục lục (${sections.length} phần)</div>
              ${sections.map((s, i) => `
                <button class="nav-item ${i === activeSec ? 'active' : ''}" data-sec="${i}" style="padding:8px 10px;font-size:13px">
                  <span style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(s.title)}</span>
                  ${s.page_range ? `<span class="nav-badge">p.${s.page_range[0]}</span>` : ''}
                </button>
              `).join('')}
            </div>

            <div class="card split-pane-col">
              <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px;flex-wrap:wrap;margin-bottom:14px;padding-bottom:12px;border-bottom:1px solid var(--border)">
                <div>
                  <div style="display:flex;gap:6px;margin-bottom:6px">
                    <span class="pill pill-indigo">${esc(entry?.pillar || '')}</span>
                    ${cur.page_range ? `<span class="pill">Trang ${cur.page_range[0]}–${cur.page_range[1]}</span>` : ''}
                  </div>
                  <h2 style="margin:0;font-family:var(--font-serif);font-size:19px">${esc(cur.title)}</h2>
                </div>
                <div style="display:flex;gap:6px;flex-wrap:wrap">
                  <button class="btn btn-sm" id="lib-tts-btn">${ICONS.audio} Đọc giọng Nhật</button>
                  <button class="btn btn-sm" id="lib-bm-btn">${ICONS.bookmark} Đánh dấu trang</button>
                </div>
              </div>
              <div class="jp-text">${bodyHtml}</div>
            </div>
          </div>`
      }
    `;

    container.querySelector('#lib-book-select').addEventListener('change', e => openBook(e.target.value));
    container.querySelector('#lib-search').addEventListener('input', e => { search = e.target.value; draw(); });
    container.querySelector('#lib-switch-first')?.addEventListener('click', () => openBook(readerBooks[0].id));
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
      showToast('Đã đánh dấu mục này vào danh sách lưu.');
    });
  }

  openBook(selectedId);
  return () => detachPop();
}
