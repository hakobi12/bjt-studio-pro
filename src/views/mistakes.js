// Mistake Bank & Bookmarks Manager + Anki CSV Export + Actionable Empty States
import { ICONS } from '../core/icons.js';
import { store, showToast } from '../core/store.js';
import { exportMistakesToAnki, exportBookmarksToAnki } from '../core/ankiExport.js';

function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

export function renderMistakes(container, _data, navigate) {
  let tab = 'mistakes'; // mistakes | bookmarks
  const revealed = new Set();

  function draw() {
    const st = store.getState();
    const mistakes = Object.values(st.mistakeBank).sort((a, b) => (b.lastWrongAt || 0) - (a.lastWrongAt || 0));
    const bookmarks = Object.values(st.bookmarks).sort((a, b) => (b.savedAt || 0) - (a.savedAt || 0));

    container.innerHTML = `
      <div class="page-header">
        <div>
          <h1 class="page-title">Mistake Bank & Anki Export</h1>
          <p class="page-desc">Tập trung xử lý câu làm sai & thẻ đánh dấu, xuất trực tiếp ra CSV chuẩn Anki (UTF-8 BOM).</p>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <button class="btn btn-primary" id="mb-export-mistakes">${ICONS.download} Xuất Mistake Bank (.csv)</button>
          <button class="btn" id="mb-export-bm">${ICONS.download} Xuất Bookmarks (.csv)</button>
        </div>
      </div>

      <div class="tab-bar">
        <button class="tab-btn ${tab === 'mistakes' ? 'active' : ''}" data-tab="mistakes">Câu làm sai (${mistakes.length})</button>
        <button class="tab-btn ${tab === 'bookmarks' ? 'active' : ''}" data-tab="bookmarks">Bookmarks (${bookmarks.length})</button>
      </div>

      ${tab === 'mistakes' ? `
        ${mistakes.length === 0
          ? `<div class="empty-state">
              <div>Mistake Bank đang trống. Mọi câu làm sai ở Đọc hiểu hoặc Thi thử sẽ tự động lưu tại đây.</div>
              <div style="display:flex;gap:8px;flex-wrap:wrap">
                <button class="btn btn-primary btn-sm" id="mb-go-dokkai">${ICONS.dokkai} Luyện Đọc hiểu ngay</button>
                <button class="btn btn-sm" id="mb-go-exam">${ICONS.exam} Vào Thi thử BJT</button>
              </div>
            </div>`
          : `<div style="display:flex;flex-direction:column;gap:14px">
              ${mistakes.map(m => {
                const showAns = revealed.has(m.qKey);
                return `
                  <div class="card">
                    <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:10px;flex-wrap:wrap">
                      <div style="display:flex;gap:8px;align-items:center">
                        <span class="pill pill-vermilion">Sai ${m.wrongCount || 1} lần</span>
                        <span class="pill">${esc(m.section)}</span>
                      </div>
                      <div style="display:flex;gap:6px">
                        <button class="btn btn-sm" data-toggle-ans="${esc(m.qKey)}">${showAns ? 'Ẩn đáp án' : 'Hiện đáp án'}</button>
                        <button class="btn btn-sm btn-ghost" data-remove="${esc(m.qKey)}" title="Đã thuộc — Xóa khỏi Mistake Bank">
                          ${ICONS.check} Đã thuộc
                        </button>
                      </div>
                    </div>
                    <div class="jp-prompt">${esc(m.question)}</div>
                    <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin-top:10px;font-family:var(--font-jp-ui);font-size:14px">
                      ${(m.options || []).map((o, i) => `
                        <div style="padding:8px 12px;border-radius:6px;border:1px solid ${showAns && i + 1 === Number(m.answer) ? 'var(--matcha)' : 'var(--border)'};background:${showAns && i + 1 === Number(m.answer) ? 'var(--matcha-soft)' : 'var(--bg-subtle)'}">
                          <b>${i + 1}.</b> ${esc(o)}
                        </div>
                      `).join('')}
                    </div>
                    ${showAns ? `
                      <div class="explanation-box">
                        <b>Đáp án ${m.answer}: ${esc(m.answer_text)}</b><br>
                        ${esc(m.explanation || '')}
                      </div>
                    ` : ''}
                  </div>
                `;
              }).join('')}
            </div>`
        }
      ` : `
        ${bookmarks.length === 0
          ? `<div class="empty-state">
              <div>Chưa có Bookmark nào. Hãy bấm biểu tượng đánh dấu ở các câu hỏi hoặc chương sách để lưu lại.</div>
              <button class="btn btn-primary btn-sm" id="mb-go-dokkai">${ICONS.dokkai} Mở Đọc hiểu Quyển Vàng</button>
            </div>`
          : `<div style="display:flex;flex-direction:column;gap:12px">
              ${bookmarks.map(b => `
                <div class="card">
                  <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">
                    <span class="pill pill-ocher">${esc(b.title)}</span>
                    <button class="btn btn-sm btn-ghost" data-unbm="${esc(b.id)}">${ICONS.trash} Bỏ lưu</button>
                  </div>
                  <div class="jp-prompt" style="margin-bottom:10px">${esc(b.front)}</div>
                  <div class="explanation-box">${esc(b.back)}</div>
                </div>
              `).join('')}
            </div>`
        }
      `}
    `;

    container.querySelector('#mb-export-mistakes').addEventListener('click', () => exportMistakesToAnki(store.getState().mistakeBank));
    container.querySelector('#mb-export-bm').addEventListener('click', () => exportBookmarksToAnki(store.getState().bookmarks));
    container.querySelector('#mb-go-dokkai')?.addEventListener('click', () => navigate?.('dokkai'));
    container.querySelector('#mb-go-exam')?.addEventListener('click', () => navigate?.('exam'));
    container.querySelectorAll('[data-tab]').forEach(b => b.addEventListener('click', () => { tab = b.dataset.tab; draw(); }));

    container.querySelectorAll('[data-toggle-ans]').forEach(b => {
      b.addEventListener('click', () => {
        const k = b.dataset.toggleAns;
        if (revealed.has(k)) revealed.delete(k);
        else revealed.add(k);
        draw();
      });
    });

    container.querySelectorAll('[data-remove]').forEach(b => {
      b.addEventListener('click', () => {
        store.removeMistake(b.dataset.remove);
        showToast('Đã đánh dấu thuộc & gỡ khỏi Mistake Bank.');
        draw();
      });
    });

    container.querySelectorAll('[data-unbm]').forEach(b => {
      b.addEventListener('click', () => {
        store.toggleBookmark({ id: b.dataset.unbm });
        draw();
      });
    });
  }

  draw();
}
