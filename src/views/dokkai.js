// Dokkai Practice View — Washi Editorial 2.0 Independent Split-Pane Layout
import { ICONS } from '../core/icons.js';
import { reflowJapanese, highlightReadingConnectorsHtml } from '../core/formatJp.js';
import { store, showToast } from '../core/store.js';
import { speakJapanese } from '../core/audioPlayer.js';
import { attachSelectionPopover } from '../core/selectionPopover.js';

function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

export function renderDokkai(container, data, openOmniSearch) {
  const detachPop = attachSelectionPopover(container, openOmniSearch, 'Đọc hiểu Thương mại');
  let activeSection = 'all';
  let filterMode = 'all'; // all | unanswered | wrong | flagged
  let search = '';
  let activeIdx = 0;
  let spotlightOn = false; // Soi mạch văn (tắt mặc định)

  function draw() {
    const st = store.getState();
    const allQs = data.dokkai.allQuestions;
    const filtered = allQs.filter(q => {
      if (activeSection !== 'all' && q.section !== activeSection) return false;
      const ans = st.dokkaiAnswers[q.qKey];
      if (filterMode === 'unanswered' && ans) return false;
      if (filterMode === 'wrong' && (!ans || ans.correct)) return false;
      if (filterMode === 'flagged' && !st.flaggedQuestions?.[q.qKey]) return false;
      if (search) {
        const hay = `${q.question} ${q.passage || ''} ${(q.options || []).join(' ')} ${q.explanation || ''}`.toLowerCase();
        if (!hay.includes(search.toLowerCase())) return false;
      }
      return true;
    });

    if (activeIdx >= filtered.length) activeIdx = Math.max(0, filtered.length - 1);
    const q = filtered[activeIdx];
    const saved = q ? st.dokkaiAnswers[q.qKey] : null;
    const isBm = q ? Boolean(st.bookmarks[q.qKey]) : false;
    const isFlagged = q ? Boolean(st.flaggedQuestions?.[q.qKey]) : false;
    const noteVal = q ? (st.notes?.[q.qKey] || '') : '';

    container.innerHTML = `
      <div class="page-header">
        <div>
          <h1 class="page-title">Đọc hiểu Thương mại (${allQs.length} câu)</h1>
          <p class="page-desc">Bố cục 2 cột cuộn độc lập — cột trái: đoạn văn đọc hiểu &amp; bảng chọn câu, cột phải: chọn đáp án &amp; giải thích chi tiết.</p>
        </div>
        <button class="btn btn-sm" id="dokkai-reset-btn">Làm lại đáp án</button>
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
        <select class="search-input" id="dokkai-filter" style="flex:0 0 185px">
          <option value="all" ${filterMode === 'all' ? 'selected' : ''}>Mọi trạng thái</option>
          <option value="unanswered" ${filterMode === 'unanswered' ? 'selected' : ''}>Chưa làm</option>
          <option value="wrong" ${filterMode === 'wrong' ? 'selected' : ''}>Làm sai</option>
          <option value="flagged" ${filterMode === 'flagged' ? 'selected' : ''}>Đã gắn cờ phân vân</option>
        </select>
      </div>

      ${!q
        ? `<div class="empty-state">
            <div>Không tìm thấy câu hỏi nào khớp với bộ lọc hiện tại.</div>
            <button class="btn btn-primary btn-sm" id="dokkai-clear-filter">Đặt lại bộ lọc</button>
          </div>`
        : `<div class="split-pane">
            <!-- LEFT PANE: Reading Passage / Document + Question Navigator -->
            <div class="split-pane-col">
              <div class="card" style="margin-bottom:16px">
                <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:12px;flex-wrap:wrap">
                  <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap">
                    <span class="pill pill-indigo">Câu ${q.id}</span>
                    <span class="pill">${esc(q.section)}</span>
                    ${q.doc_type ? `<span class="pill pill-ocher">${esc(q.doc_type)}</span>` : ''}
                  </div>
                  <span class="tabular" style="font-size:12px;color:var(--muted)">${activeIdx + 1} / ${filtered.length}</span>
                </div>

                ${q.passage
                  ? `<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px;flex-wrap:wrap">
                       <div class="stat-label" style="margin:0">Văn bản / Tài liệu thương mại</div>
                       <button class="btn btn-sm ${spotlightOn ? 'btn-primary' : 'btn-ghost'}" id="dokkai-spotlight-btn" title="Tô màu từ nối đảo ý & kết luận">
                         ${ICONS.zap} Soi mạch văn: ${spotlightOn ? 'Bật' : 'Tắt'}
                       </button>
                     </div>
                     <div class="jp-prompt">${spotlightOn ? highlightReadingConnectorsHtml(q.passage) : esc(reflowJapanese(q.passage))}</div>`
                  : `<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px;flex-wrap:wrap">
                       <div class="stat-label" style="margin:0">Câu hỏi</div>
                       <button class="btn btn-sm ${spotlightOn ? 'btn-primary' : 'btn-ghost'}" id="dokkai-spotlight-btn" title="Tô màu từ nối đảo ý & kết luận">
                         ${ICONS.zap} Soi mạch văn: ${spotlightOn ? 'Bật' : 'Tắt'}
                       </button>
                     </div>
                     <div class="jp-prompt">${spotlightOn ? highlightReadingConnectorsHtml(q.question) : esc(reflowJapanese(q.question))}</div>`
                }
              </div>

              <div class="card">
                <div class="stat-label" style="margin-bottom:10px">Điều hướng nhanh (${filtered.length} câu)</div>
                <div style="display:flex;flex-wrap:wrap;gap:6px">
                  ${filtered.map((item, idx) => {
                    const a = st.dokkaiAnswers[item.qKey];
                    const fl = st.flaggedQuestions?.[item.qKey];
                    let style = '';
                    if (idx === activeIdx) style = 'border-color:var(--indigo);background:var(--indigo-soft);color:var(--indigo)';
                    else if (fl) style = 'border-color:var(--ocher);background:var(--ocher-soft);color:var(--ocher)';
                    else if (a?.correct) style = 'border-color:var(--matcha);background:var(--matcha-soft);color:var(--matcha)';
                    else if (a && !a.correct) style = 'border-color:var(--vermilion);background:var(--vermilion-soft);color:var(--vermilion)';
                    return `<button class="palette-dot" style="width:36px;${style}" data-jump="${idx}">${item.id}</button>`;
                  }).join('')}
                </div>
              </div>
            </div>

            <!-- RIGHT PANE: Interactive Question, Options, Explanation & Personal Note -->
            <div class="split-pane-col">
              <article class="card">
                <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:12px;flex-wrap:wrap">
                  <div style="display:flex;gap:6px">
                    <button class="btn btn-sm" id="dokkai-prev" ${activeIdx <= 0 ? 'disabled' : ''}>← Trước</button>
                    <button class="btn btn-sm btn-primary" id="dokkai-next" ${activeIdx >= filtered.length - 1 ? 'disabled' : ''}>Tiếp →</button>
                  </div>
                  <div style="display:flex;gap:6px">
                    <button class="btn btn-sm btn-ghost" id="dokkai-speak" title="Nghe câu hỏi">${ICONS.audio} Nghe</button>
                    <button class="btn btn-sm ${isFlagged ? 'btn-ocher' : 'btn-ghost'}" id="dokkai-flag" title="Gắn cờ phân vân">
                      ${ICONS.flag} ${isFlagged ? 'Phân vân' : 'Gắn cờ'}
                    </button>
                    <button class="btn btn-sm btn-ghost" id="dokkai-bm" title="Đánh dấu" style="${isBm ? 'color:var(--ocher)' : ''}">
                      ${isBm ? ICONS.bookmarkFilled : ICONS.bookmark}
                    </button>
                  </div>
                </div>

                ${q.passage ? `<div class="jp-text" style="font-weight:600;margin-bottom:12px">${esc(reflowJapanese(q.question))}</div>` : ''}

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

                <div style="margin-top:16px;padding-top:12px;border-top:1px solid var(--border)">
                  <label class="stat-label" for="dokkai-note" style="display:block;margin-bottom:6px">Ghi chú cá nhân (tự động lưu trong bản sao lưu)</label>
                  <textarea id="dokkai-note" rows="2" class="search-input" style="width:100%;resize:vertical" placeholder="Ghi nhớ sắc thái kính ngữ hoặc từ vựng dễ nhầm...">${esc(noteVal)}</textarea>
                </div>
              </article>
            </div>
          </div>`
      }
    `;

    container.querySelector('#dokkai-reset-btn').addEventListener('click', () => {
      if (confirm('Xóa toàn bộ đáp án đã chọn ở phần Đọc hiểu? (Danh sách Ôn câu sai vẫn được giữ nguyên)')) {
        store.resetDokkaiProgress();
        draw();
      }
    });

    container.querySelector('#dokkai-clear-filter')?.addEventListener('click', () => {
      activeSection = 'all';
      filterMode = 'all';
      search = '';
      activeIdx = 0;
      draw();
    });

    container.querySelectorAll('[data-sec]').forEach(btn => {
      btn.addEventListener('click', () => { activeSection = btn.dataset.sec; activeIdx = 0; draw(); });
    });

    container.querySelector('#dokkai-search').addEventListener('input', e => {
      search = e.target.value;
      activeIdx = 0;
      draw();
    });

    container.querySelector('#dokkai-filter').addEventListener('change', e => {
      filterMode = e.target.value;
      activeIdx = 0;
      draw();
    });

    container.querySelectorAll('[data-jump]').forEach(btn => {
      btn.addEventListener('click', () => { activeIdx = Number(btn.dataset.jump); draw(); });
    });

    if (q) {
      container.querySelector('#dokkai-spotlight-btn')?.addEventListener('click', () => { spotlightOn = !spotlightOn; draw(); });
      container.querySelector('#dokkai-prev')?.addEventListener('click', () => { if (activeIdx > 0) { activeIdx--; draw(); } });
      container.querySelector('#dokkai-next')?.addEventListener('click', () => { if (activeIdx < filtered.length - 1) { activeIdx++; draw(); } });

      container.querySelectorAll('[data-choose]').forEach(btn => {
        btn.addEventListener('click', () => {
          const isCorrect = store.recordDokkaiAnswer(q.qKey, Number(btn.dataset.choose), q);
          if (!isCorrect) showToast('Đã lưu vào mục Ôn câu sai.');
          draw();
        });
      });

      container.querySelector('#dokkai-speak')?.addEventListener('click', () => {
        const completed = (q.question || '').replace(/＿+/g, q.answer_text || '');
        speakJapanese(completed, `Đọc hiểu câu ${q.id}`);
      });

      container.querySelector('#dokkai-flag')?.addEventListener('click', () => {
        const fl = store.toggleFlagQuestion(q.qKey);
        showToast(fl ? 'Đã gắn cờ cần xem lại.' : 'Đã bỏ gắn cờ.');
        draw();
      });

      container.querySelector('#dokkai-bm')?.addEventListener('click', () => {
        const bm = store.toggleBookmark({
          id: q.qKey,
          type: 'dokkai',
          title: `Đọc hiểu câu ${q.id}`,
          front: q.question,
          back: `${q.answer_text} — ${q.explanation}`,
          source: q.source
        });
        showToast(bm ? 'Đã lưu vào danh sách đánh dấu.' : 'Đã bỏ đánh dấu.');
        draw();
      });

      container.querySelector('#dokkai-note')?.addEventListener('change', e => {
        store.setNote(q.qKey, e.target.value);
        showToast('Đã lưu ghi chú.');
      });
    }
  }

  draw();
  return () => detachPop();
}
