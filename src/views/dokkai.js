// Dokkai Practice View — BJT 読解 実力養成問題集 (Quyển Vàng)
import { ICONS } from '../core/icons.js';
import { store, showToast } from '../core/store.js';
import { speakJapanese } from '../core/audioPlayer.js';

function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

export function renderDokkai(container, data) {
  let activeSection = 'all';
  let filterMode = 'all'; // all | unanswered | wrong
  let search = '';

  function draw() {
    const st = store.getState();
    const allQs = data.dokkai.allQuestions;
    const filtered = allQs.filter(q => {
      if (activeSection !== 'all' && q.section !== activeSection) return false;
      const ans = st.dokkaiAnswers[q.qKey];
      if (filterMode === 'unanswered' && ans) return false;
      if (filterMode === 'wrong' && (!ans || ans.correct)) return false;
      if (search) {
        const hay = `${q.question} ${q.passage || ''} ${(q.options || []).join(' ')} ${q.explanation || ''}`.toLowerCase();
        if (!hay.includes(search.toLowerCase())) return false;
      }
      return true;
    });

    container.innerHTML = `
      <div class="page-header">
        <div>
          <h1 class="page-title">${esc(data.dokkai.book_title)}</h1>
          <p class="page-desc">Tự động lưu câu sai vào Mistake Bank để ôn tập & xuất Anki.</p>
        </div>
        <button class="btn btn-sm" id="dokkai-reset-btn">Làm lại từ đầu</button>
      </div>

      <div class="tab-bar">
        <button class="tab-btn ${activeSection === 'all' ? 'active' : ''}" data-sec="all">Tất cả (${allQs.length})</button>
        ${data.dokkai.sections.map(s => `
          <button class="tab-btn ${activeSection === s.name ? 'active' : ''}" data-sec="${esc(s.name)}">
            ${esc(s.name)} (${s.questions.length})
          </button>
        `).join('')}
      </div>

      <div class="toolbar">
        <input class="search-input" id="dokkai-search" type="search" placeholder="Tìm câu hỏi, ngữ pháp, giải thích..." value="${esc(search)}">
        <select class="search-input" id="dokkai-filter" style="flex:0 0 180px">
          <option value="all" ${filterMode === 'all' ? 'selected' : ''}>Mọi trạng thái</option>
          <option value="unanswered" ${filterMode === 'unanswered' ? 'selected' : ''}>Chưa làm</option>
          <option value="wrong" ${filterMode === 'wrong' ? 'selected' : ''}>Làm sai</option>
        </select>
      </div>

      ${filtered.length === 0
        ? `<div class="empty-state">Không tìm thấy câu hỏi phù hợp.</div>`
        : `<div style="display:flex;flex-direction:column;gap:16px">
            ${filtered.map(q => {
              const saved = st.dokkaiAnswers[q.qKey];
              const isBm = Boolean(st.bookmarks[q.qKey]);
              return `
                <article class="card" data-qkey="${esc(q.qKey)}">
                  <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:10px;flex-wrap:wrap">
                    <div style="display:flex;gap:8px;align-items:center">
                      <span class="pill pill-indigo">Câu ${q.id}</span>
                      <span class="pill">${esc(q.section)}</span>
                      ${q.needs_manual_review ? `<span class="pill pill-vermilion">Cần kiểm tra OCR</span>` : ''}
                    </div>
                    <div style="display:flex;gap:6px">
                      <button class="btn btn-sm btn-ghost" data-speak="${esc(q.qKey)}" title="Nghe câu hỏi">${ICONS.audio} Nghe</button>
                      <button class="btn btn-sm btn-ghost" data-bm="${esc(q.qKey)}" title="Đánh dấu" style="${isBm ? 'color:var(--gold)' : ''}">
                        ${isBm ? ICONS.bookmarkFilled : ICONS.bookmark}
                      </button>
                    </div>
                  </div>

                  ${q.passage ? `<div class="jp-prompt" style="margin-bottom:12px">${esc(q.passage)}</div>` : ''}
                  <div class="jp-prompt">${esc(q.question)}</div>

                  <div class="option-list">
                    ${(q.options || []).map((opt, idx) => {
                      const optNum = idx + 1;
                      let cls = '';
                      if (saved) {
                        if (optNum === Number(q.answer)) cls = 'correct';
                        else if (optNum === Number(saved.selected)) cls = 'wrong';
                      }
                      return `
                        <button class="option-btn ${cls}" data-choose="${optNum}" ${saved ? 'disabled' : ''}>
                          <span class="option-num">${optNum}</span>
                          <span>${esc(opt)}</span>
                        </button>
                      `;
                    }).join('')}
                  </div>

                  ${saved ? `
                    <div class="explanation-box">
                      <div style="font-weight:700;margin-bottom:4px;color:${saved.correct ? 'var(--matcha)' : 'var(--vermilion)'}">
                        ${saved.correct ? 'Chính xác' : `Chưa đúng — Đáp án đúng: ${q.answer}. ${esc(q.answer_text || q.options[q.answer - 1])}`}
                      </div>
                      <div>${esc(q.explanation || 'Chưa có giải thích.')}</div>
                    </div>
                  ` : ''}
                </article>
              `;
            }).join('')}
          </div>`
      }
    `;

    container.querySelector('#dokkai-reset-btn').addEventListener('click', () => {
      if (confirm('Xóa toàn bộ đáp án đã chọn ở phần Đọc hiểu? (Mistake Bank vẫn được giữ nguyên)')) {
        store.resetDokkaiProgress();
        draw();
      }
    });

    container.querySelectorAll('[data-sec]').forEach(btn => {
      btn.addEventListener('click', () => { activeSection = btn.dataset.sec; draw(); });
    });

    container.querySelector('#dokkai-search').addEventListener('input', e => {
      search = e.target.value;
      draw();
    });

    container.querySelector('#dokkai-filter').addEventListener('change', e => {
      filterMode = e.target.value;
      draw();
    });

    container.querySelectorAll('[data-qkey]').forEach(card => {
      const qKey = card.dataset.qkey;
      const qObj = allQs.find(x => x.qKey === qKey);
      if (!qObj) return;

      card.querySelectorAll('[data-choose]').forEach(btn => {
        btn.addEventListener('click', () => {
          const isCorrect = store.recordDokkaiAnswer(qKey, Number(btn.dataset.choose), qObj);
          if (!isCorrect) showToast('Đã lưu vào Mistake Bank để ôn lại!');
          draw();
        });
      });

      card.querySelector('[data-speak]').addEventListener('click', e => {
        e.stopPropagation();
        const completed = (qObj.question || '').replace(/＿+/g, qObj.answer_text || '');
        speakJapanese(completed, `Dokkai Q${qObj.id}`);
      });

      card.querySelector('[data-bm]').addEventListener('click', e => {
        e.stopPropagation();
        const saved = store.toggleBookmark({
          id: qKey,
          type: 'dokkai',
          title: `Dokkai Q${qObj.id}`,
          front: qObj.question,
          back: `${qObj.answer_text} — ${qObj.explanation}`,
          source: qObj.source
        });
        showToast(saved ? 'Đã lưu Bookmark' : 'Đã bỏ Bookmark');
        draw();
      });
    });
  }

  draw();
}
