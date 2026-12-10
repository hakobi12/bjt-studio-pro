// Mistake Bank & SM-2 SRS Review Queue + Bookmarks + Anki CSV Export
import { ICONS } from '../core/icons.js';
import { store, showToast } from '../core/store.js';
import { exportMistakesToAnki, exportBookmarksToAnki } from '../core/ankiExport.js';

function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function fmtNextReview(ts) {
  if (!ts || ts <= Date.now()) return 'Đến hạn ngay';
  const days = Math.ceil((ts - Date.now()) / 86400000);
  return days <= 1 ? 'Ngày mai' : `${days} ngày nữa`;
}

export function renderMistakes(container, _data, navigate, params = {}) {
  let tab = params.tab || 'srs'; // srs | mistakes | bookmarks
  let srsRevealed = false;
  const revealed = new Set();

  function onKey(e) {
    if (tab !== 'srs') return;
    if (['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) return;
    const due = store.getDueSrsItems();
    const cur = due[0];
    if (!cur) return;
    if (e.code === 'Space' && !srsRevealed) {
      e.preventDefault();
      srsRevealed = true;
      draw();
      return;
    }
    if (srsRevealed && ['1', '2', '3', '4'].includes(e.key)) {
      e.preventDefault();
      rateCurrent(cur, Number(e.key));
    }
  }

  function rateCurrent(cur, quality) {
    const res = store.reviewSrsItem(cur.bucket, cur.key, quality);
    const labels = { 1: 'Quên (10 phút nữa)', 2: `Khó (${res?.interval || 1} ngày)`, 3: `Tốt (${res?.interval || 1} ngày)`, 4: `Dễ (${res?.interval || 3} ngày)` };
    showToast(`SRS SM-2: ${labels[quality]}`);
    srsRevealed = false;
    draw();
  }

  document.addEventListener('keydown', onKey);

  function draw() {
    const st = store.getState();
    const due = store.getDueSrsItems();
    const mistakes = Object.values(st.mistakeBank).sort((a, b) => (a.nextReviewAt || 0) - (b.nextReviewAt || 0));
    const bookmarks = Object.values(st.bookmarks).sort((a, b) => (a.nextReviewAt || 0) - (b.nextReviewAt || 0));
    const cur = due[0];

    container.innerHTML = `
      <div class="page-header">
        <div>
          <h1 class="page-title">Mistake Bank & SRS SM-2</h1>
          <p class="page-desc">Lặp lại ngắt quãng SM-2 chuẩn Anki (phím Space lật đáp án, 1–4 chấm mức độ nhớ) & xuất CSV.</p>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <button class="btn btn-primary" id="mb-export-mistakes">${ICONS.download} Xuất Mistake (.csv)</button>
          <button class="btn" id="mb-export-bm">${ICONS.download} Xuất Bookmarks (.csv)</button>
        </div>
      </div>

      <div class="tab-bar">
        <button class="tab-btn ${tab === 'srs' ? 'active' : ''}" data-tab="srs">Đến hạn hôm nay (${due.length})</button>
        <button class="tab-btn ${tab === 'mistakes' ? 'active' : ''}" data-tab="mistakes">Tất cả câu sai (${mistakes.length})</button>
        <button class="tab-btn ${tab === 'bookmarks' ? 'active' : ''}" data-tab="bookmarks">Bookmarks (${bookmarks.length})</button>
      </div>

      ${tab === 'srs' ? `
        ${!cur
          ? `<div class="empty-state">
              <div>Tuyệt vời! Bạn đã hoàn thành toàn bộ hàng đợi SRS SM-2 hôm nay.</div>
              <div style="display:flex;gap:8px;flex-wrap:wrap">
                <button class="btn btn-primary btn-sm" id="mb-go-dokkai">${ICONS.dokkai} Luyện Đọc hiểu</button>
                <button class="btn btn-sm" id="mb-go-exam">${ICONS.exam} Làm đề Thi thử CBT</button>
              </div>
            </div>`
          : `<div class="card" style="max-width:760px">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:12px;flex-wrap:wrap">
                <div style="display:flex;gap:6px;align-items:center">
                  <span class="pill pill-indigo">Còn ${due.length} thẻ đến hạn</span>
                  <span class="pill">${esc(cur.section || cur.title || 'SRS')}</span>
                  <span class="pill pill-ocher">EF ${Number(cur.easeFactor || 2.5).toFixed(2)} • Rep ${cur.reps || 0}</span>
                </div>
                <span style="font-size:12px;color:var(--muted)">Space: Lật • 1–4: Chấm điểm</span>
              </div>

              ${cur.passage ? `<div class="jp-prompt" style="margin-bottom:12px">${esc(cur.passage)}</div>` : ''}
              <div class="jp-prompt">${esc(cur.question || cur.front || cur.title)}</div>

              ${Array.isArray(cur.options) && cur.options.length ? `
                <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin-top:12px;font-family:var(--font-jp-ui);font-size:14px">
                  ${cur.options.map((o, i) => `
                    <div style="padding:8px 12px;border-radius:6px;border:1px solid ${srsRevealed && i + 1 === Number(cur.answer) ? 'var(--matcha)' : 'var(--border)'};background:${srsRevealed && i + 1 === Number(cur.answer) ? 'var(--matcha-soft)' : 'var(--bg-subtle)'}">
                      <b>${i + 1}.</b> ${esc(o)}
                    </div>
                  `).join('')}
                </div>
              ` : ''}

              ${!srsRevealed
                ? `<div style="margin-top:18px;text-align:center">
                    <button class="btn btn-primary" id="srs-reveal-btn">Hiện đáp án & giải thích (Space)</button>
                  </div>`
                : `<div class="explanation-box" style="margin-top:14px">
                    ${cur.answer_text ? `<div style="font-weight:700;color:var(--matcha);margin-bottom:4px">Đáp án ${cur.answer}: ${esc(cur.answer_text)}</div>` : ''}
                    <div>${esc(cur.explanation || cur.back || '')}</div>
                  </div>
                  <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin-top:16px">
                    <button class="btn btn-vermilion" data-rate="1">1. Quên</button>
                    <button class="btn btn-ocher" data-rate="2">2. Khó</button>
                    <button class="btn btn-matcha" data-rate="3">3. Tốt</button>
                    <button class="btn btn-primary" data-rate="4">4. Dễ</button>
                  </div>`
              }
            </div>`
        }
      ` : ''}

      ${tab === 'mistakes' ? `
        ${mistakes.length === 0
          ? `<div class="empty-state">
              <div>Mistake Bank đang trống. Mọi câu làm sai ở Đọc hiểu hoặc Thi thử sẽ tự động lưu tại đây.</div>
              <div style="display:flex;gap:8px;flex-wrap:wrap">
                <button class="btn btn-primary btn-sm" id="mb-go-dokkai">${ICONS.dokkai} Luyện Đọc hiểu</button>
                <button class="btn btn-sm" id="mb-go-exam">${ICONS.exam} Vào Thi thử BJT</button>
              </div>
            </div>`
          : `<div style="display:flex;flex-direction:column;gap:14px">
              ${mistakes.map(m => {
                const showAns = revealed.has(m.qKey);
                return `
                  <div class="card">
                    <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:10px;flex-wrap:wrap">
                      <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap">
                        <span class="pill pill-vermilion">Sai ${m.wrongCount || 1} lần</span>
                        <span class="pill pill-indigo">${fmtNextReview(m.nextReviewAt)}</span>
                        <span class="pill">${esc(m.section)}</span>
                      </div>
                      <div style="display:flex;gap:6px">
                        <button class="btn btn-sm" data-toggle-ans="${esc(m.qKey)}">${showAns ? 'Ẩn đáp án' : 'Hiện đáp án'}</button>
                        <button class="btn btn-sm btn-ghost" data-remove="${esc(m.qKey)}">${ICONS.check} Đã thuộc</button>
                      </div>
                    </div>
                    <div class="jp-prompt">${esc(m.question)}</div>
                    ${showAns ? `<div class="explanation-box"><b>Đáp án ${m.answer}: ${esc(m.answer_text)}</b><br>${esc(m.explanation || '')}</div>` : ''}
                  </div>
                `;
              }).join('')}
            </div>`
        }
      ` : ''}

      ${tab === 'bookmarks' ? `
        ${bookmarks.length === 0
          ? `<div class="empty-state">
              <div>Chưa có Bookmark nào. Hãy đánh dấu câu hỏi hoặc cụm kính ngữ để ôn theo lịch SM-2.</div>
              <button class="btn btn-primary btn-sm" id="mb-go-dokkai">${ICONS.dokkai} Mở Đọc hiểu Quyển Vàng</button>
            </div>`
          : `<div style="display:flex;flex-direction:column;gap:12px">
              ${bookmarks.map(b => `
                <div class="card">
                  <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;flex-wrap:wrap;gap:6px">
                    <div style="display:flex;gap:6px">
                      <span class="pill pill-ocher">${esc(b.title)}</span>
                      <span class="pill pill-indigo">${fmtNextReview(b.nextReviewAt)}</span>
                    </div>
                    <button class="btn btn-sm btn-ghost" data-unbm="${esc(b.id)}">${ICONS.trash} Bỏ lưu</button>
                  </div>
                  <div class="jp-prompt" style="margin-bottom:10px">${esc(b.front)}</div>
                  <div class="explanation-box">${esc(b.back)}</div>
                </div>
              `).join('')}
            </div>`
        }
      ` : ''}
    `;

    container.querySelector('#mb-export-mistakes').addEventListener('click', () => exportMistakesToAnki(store.getState().mistakeBank));
    container.querySelector('#mb-export-bm').addEventListener('click', () => exportBookmarksToAnki(store.getState().bookmarks));
    container.querySelector('#mb-go-dokkai')?.addEventListener('click', () => navigate?.('dokkai'));
    container.querySelector('#mb-go-exam')?.addEventListener('click', () => navigate?.('exam'));
    container.querySelectorAll('[data-tab]').forEach(b => b.addEventListener('click', () => { tab = b.dataset.tab; srsRevealed = false; draw(); }));
    container.querySelector('#srs-reveal-btn')?.addEventListener('click', () => { srsRevealed = true; draw(); });
    container.querySelectorAll('[data-rate]').forEach(b => b.addEventListener('click', () => cur && rateCurrent(cur, Number(b.dataset.rate))));
    container.querySelectorAll('[data-toggle-ans]').forEach(b => b.addEventListener('click', () => {
      const k = b.dataset.toggleAns;
      if (revealed.has(k)) revealed.delete(k); else revealed.add(k);
      draw();
    }));
    container.querySelectorAll('[data-remove]').forEach(b => b.addEventListener('click', () => {
      store.removeMistake(b.dataset.remove);
      showToast('Đã đánh dấu thuộc & gỡ khỏi Mistake Bank.');
      draw();
    }));
    container.querySelectorAll('[data-unbm]').forEach(b => b.addEventListener('click', () => {
      store.toggleBookmark({ id: b.dataset.unbm });
      draw();
    }));
  }

  draw();
  return () => document.removeEventListener('keydown', onKey);
}
