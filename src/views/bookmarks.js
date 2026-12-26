// Bookmarks Hub — Học theo Bookmark (Câu hỏi, Mẫu câu/Unit, Bài đọc) + Ôn Flashcard SRS
import { ICONS } from '../core/icons.js';
import { store, showToast } from '../core/store.js';
import { speakJapanese } from '../core/audioPlayer.js';
import { reflowJapanese } from '../core/formatJp.js';

function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function getItemType(item) {
  const t = item.type;
  if (t === 'practice' || t === 'dokkai' || t === 'question') return 'question';
  if (t === 'book' || t === 'reading') return 'reading';
  if (t === 'unit' || t === 'phrase') return t;
  if (item.options || item.answer) return 'question';
  return 'reading';
}

const TYPE_LABEL = {
  question: 'Câu hỏi',
  unit: 'Unit / Giao tiếp',
  phrase: 'Mẫu câu / Kính ngữ',
  reading: 'Bài đọc / Sách'
};

export function renderBookmarks(container, data, navigate) {
  let filterType = 'all'; // all | question | unit_phrase | reading
  let viewMode = 'list';  // list | flashcard
  let cardIdx = 0;
  let flipped = false;

  function getFiltered() {
    const all = Object.entries(store.getState().bookmarks || {}).map(([id, item]) => ({
      id,
      ...item,
      _type: getItemType(item)
    }));
    all.sort((a, b) => (b.savedAt || 0) - (a.savedAt || 0));
    if (filterType === 'all') return all;
    if (filterType === 'unit_phrase') return all.filter(x => x._type === 'unit' || x._type === 'phrase');
    return all.filter(x => x._type === filterType);
  }

  function openSource(item) {
    if (item.route) {
      navigate(item.route, item.params || {});
      return;
    }
    if (item._type === 'question') {
      navigate('practice');
    } else {
      navigate('knowledge', { tab: 'manner' });
    }
  }

  function draw() {
    const all = Object.values(store.getState().bookmarks || {});
    const list = getFiltered();
    if (cardIdx >= list.length) cardIdx = 0;
    const dueCount = list.filter(x => (x.nextReviewAt || 0) <= Date.now()).length;

    const countBy = (fn) => all.filter(fn).length;

    container.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:flex-end;flex-wrap:wrap;gap:12px;margin-bottom:14px">
        <div>
          <h1 class="page-title">Bookmark của tôi (${all.length})</h1>
          <p class="page-subtitle">Gom toàn bộ câu hỏi hay, mẫu câu điện thoại/kính ngữ và chương sách bạn đã đánh dấu để ôn tập lại bất cứ lúc nào.</p>
        </div>
        <div class="tab-bar">
          <button class="tab-btn ${viewMode === 'list' ? 'active' : ''}" data-mode="list">${ICONS.list} Danh sách</button>
          <button class="tab-btn ${viewMode === 'flashcard' ? 'active' : ''}" data-mode="flashcard">${ICONS.bookmarkFilled} Ôn Flashcard ${dueCount ? `(${dueCount})` : ''}</button>
        </div>
      </div>

      <div class="tab-bar" style="margin-bottom:14px">
        <button class="tab-btn ${filterType === 'all' ? 'active' : ''}" data-filter="all">Tất cả (${all.length})</button>
        <button class="tab-btn ${filterType === 'question' ? 'active' : ''}" data-filter="question">Câu hỏi (${countBy(x => getItemType(x) === 'question')})</button>
        <button class="tab-btn ${filterType === 'unit_phrase' ? 'active' : ''}" data-filter="unit_phrase">Mẫu câu & Giao tiếp (${countBy(x => ['unit', 'phrase'].includes(getItemType(x)))})</button>
        <button class="tab-btn ${filterType === 'reading' ? 'active' : ''}" data-filter="reading">Bài đọc & Sách (${countBy(x => getItemType(x) === 'reading')})</button>
      </div>

      ${!list.length ? `
        <div class="card empty-state" style="padding:28px;text-align:center">
          <div style="margin-bottom:8px;color:var(--ink-2)">Chưa có mục nào được lưu trong nhóm này.</div>
          <div class="muted" style="font-size:13px;margin-bottom:14px">Hãy bấm biểu tượng Bookmark khi học Điện thoại, Kính ngữ, Email, Đọc sách hoặc làm Bài tập để gom vào đây.</div>
          <div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap">
            <button class="btn btn-sm btn-primary" id="bm-go-roadmap">${ICONS.map} Xem Lộ trình học</button>
            <button class="btn btn-sm" id="bm-go-practice">${ICONS.check} Làm bài tập</button>
          </div>
        </div>
      ` : viewMode === 'flashcard' ? renderFlashcard(list[cardIdx], list.length) : `
        <div style="display:flex;flex-direction:column;gap:10px">
          ${list.map((item, idx) => `
            <article class="card bm-card-item">
              <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px;flex-wrap:wrap">
                <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap">
                  <span class="pill pill-indigo">${esc(TYPE_LABEL[item._type] || 'Đã lưu')}</span>
                  ${item.source ? `<span class="pill">${esc(item.source)}</span>` : ''}
                  ${item.level ? `<span class="pill">${esc(item.level)}</span>` : ''}
                </div>
                <div style="display:flex;gap:6px;flex-wrap:wrap">
                  ${item.jp || item.question ? `<button class="btn btn-sm btn-ghost" data-speak="${idx}" title="Nghe đọc mẫu">${ICONS.audio}</button>` : ''}
                  <button class="btn btn-sm" data-open="${idx}">Mở bài gốc</button>
                  <button class="btn btn-sm btn-ghost" data-remove="${esc(item.id)}" title="Bỏ lưu">${ICONS.trash}</button>
                </div>
              </div>

              <div class="jp-prompt" style="margin:8px 0 6px;font-weight:600">
                ${esc(reflowJapanese(item.question || item.jp || (!/^[0-9a-z_]+ #\d+$/i.test(item.title || '') ? item.title : '') || item.front || 'Mục đã đánh dấu'))}
              </div>

              ${item.passage ? `<div class="muted" style="font-size:13px;line-height:1.5;margin-bottom:6px">${esc(reflowJapanese(item.passage.slice(0, 180)))}${item.passage.length > 180 ? '...' : ''}</div>` : ''}
              ${item.vi || item.answer_text || item.explanation ? `
                <div style="font-size:13.5px;color:var(--ink-2);line-height:1.55;background:var(--surface-2);padding:8px 10px;border-radius:var(--r-sm)">
                  ${item.answer_text ? `<div><strong>Đáp án:</strong> ${esc(item.answer_text)}</div>` : ''}
                  ${item.vi ? `<div>${esc(item.vi)}</div>` : ''}
                  ${item.explanation ? `<div style="margin-top:4px">${esc(reflowJapanese(item.explanation))}</div>` : ''}
                </div>
              ` : ''}
            </article>
          `).join('')}
        </div>
      `}
    `;

    container.querySelector('#bm-go-roadmap')?.addEventListener('click', () => navigate('roadmap'));
    container.querySelector('#bm-go-practice')?.addEventListener('click', () => navigate('practice'));

    container.querySelectorAll('[data-mode]').forEach(btn => {
      btn.addEventListener('click', () => { viewMode = btn.dataset.mode; flipped = false; draw(); });
    });
    container.querySelectorAll('[data-filter]').forEach(btn => {
      btn.addEventListener('click', () => { filterType = btn.dataset.filter; cardIdx = 0; flipped = false; draw(); });
    });

    container.querySelectorAll('[data-speak]').forEach(btn => {
      btn.addEventListener('click', () => {
        const it = list[Number(btn.dataset.speak)];
        speakJapanese(it?.jp || it?.question || it?.title || '');
      });
    });

    container.querySelectorAll('[data-open]').forEach(btn => {
      btn.addEventListener('click', () => openSource(list[Number(btn.dataset.open)]));
    });

    container.querySelectorAll('[data-remove]').forEach(btn => {
      btn.addEventListener('click', () => {
        store.toggleBookmark({ id: btn.dataset.remove });
        showToast('Đã bỏ khỏi Bookmark');
        draw();
      });
    });

    // Flashcard bindings
    container.querySelector('#bm-flip')?.addEventListener('click', () => { flipped = !flipped; draw(); });
    container.querySelector('#bm-fc-speak')?.addEventListener('click', () => {
      const it = list[cardIdx];
      speakJapanese(it?.jp || it?.question || it?.title || '');
    });
    container.querySelector('#bm-fc-prev')?.addEventListener('click', () => {
      cardIdx = (cardIdx - 1 + list.length) % list.length;
      flipped = false;
      draw();
    });
    container.querySelector('#bm-fc-next')?.addEventListener('click', () => {
      cardIdx = (cardIdx + 1) % list.length;
      flipped = false;
      draw();
    });
    container.querySelectorAll('[data-srs]').forEach(btn => {
      btn.addEventListener('click', () => {
        const it = list[cardIdx];
        if (!it) return;
        store.reviewSrsItem('bookmarks', it.id, Number(btn.dataset.srs));
        showToast('Đã cập nhật lịch ôn Bookmark');
        cardIdx = (cardIdx + 1) % list.length;
        flipped = false;
        draw();
      });
    });
  }

  function renderFlashcard(item, total) {
    if (!item) return '';
    return `
      <div class="card bm-flashcard">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;flex-wrap:wrap;gap:8px">
          <div style="display:flex;gap:6px;align-items:center">
            <span class="pill pill-indigo">Thẻ ${cardIdx + 1} / ${total}</span>
            <span class="pill">${esc(TYPE_LABEL[item._type] || 'Bookmark')}</span>
          </div>
          <div style="display:flex;gap:6px">
            <button class="btn btn-sm btn-ghost" id="bm-fc-speak">${ICONS.audio} Nghe</button>
            <button class="btn btn-sm" id="bm-fc-prev">← Trước</button>
            <button class="btn btn-sm" id="bm-fc-next">Sau →</button>
          </div>
        </div>

        <div class="jp-prompt" style="font-size:17px;font-weight:600;line-height:1.7;padding:16px;background:var(--surface-2);border-radius:var(--r-md);margin-bottom:12px">
          ${esc(reflowJapanese(item.title || item.question || item.jp || ''))}
          ${item.passage ? `<div style="margin-top:8px;font-size:14px;font-weight:400;color:var(--ink-2)">${esc(reflowJapanese(item.passage))}</div>` : ''}
        </div>

        ${!flipped ? `
          <div style="text-align:center;padding:10px 0">
            <button class="btn btn-primary" id="bm-flip">Lật xem đáp án & ghi chú</button>
          </div>
        ` : `
          <div style="border-top:1px solid var(--border);padding-top:12px">
            ${item.answer_text ? `<div style="margin-bottom:6px;color:var(--matcha);font-weight:700">Đáp án: ${esc(item.answer_text)}</div>` : ''}
            ${item.vi ? `<div style="margin-bottom:6px;font-size:14px">${esc(item.vi)}</div>` : ''}
            ${item.explanation ? `<div style="font-size:13.5px;color:var(--ink-2);line-height:1.6">${esc(reflowJapanese(item.explanation))}</div>` : ''}
            <div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:center;margin-top:14px">
              <button class="btn btn-sm" data-srs="1" style="border-color:var(--vermilion);color:var(--vermilion)">Quên (10 phút)</button>
              <button class="btn btn-sm" data-srs="2">Khó (1 ngày)</button>
              <button class="btn btn-sm btn-primary" data-srs="3">Nhớ (3–6 ngày)</button>
              <button class="btn btn-sm" data-srs="4" style="border-color:var(--matcha);color:var(--matcha)">Dễ (8+ ngày)</button>
            </div>
          </div>
        `}
      </div>
    `;
  }

  draw();
}
