// Phone Correspondence View — 電話応対 基礎編 (35 Units)
import { ICONS } from '../core/icons.js';
import { store, showToast } from '../core/store.js';
import { speakJapanese } from '../core/audioPlayer.js';
import { exportPhoneKeySentencesToAnki } from '../core/ankiExport.js';
import { launchReflexDrill } from '../core/reflexDrill.js';
import { loadQuizById } from '../core/dataLoader.js';
import { reflowJapanese } from '../core/formatJp.js';

function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

export function renderPhone(container, data, navigate) {
  const units = data.phone.units || [];
  const categories = [...new Set(units.map(u => u.category))];
  let activeCat = 'all';
  let search = '';
  let selectedUnitNo = units[0]?.unit || 1;
  let detailTab = 'overview'; // overview | practice | script | vocab
  let phoneQuiz = null;
  let unitAnswers = {}; // { [qId]: optIdx }

  loadQuizById('01_phone_quiz').then(q => {
    phoneQuiz = q?.questions || [];
    if (detailTab === 'practice') draw();
  }).catch(() => {});

  function draw() {
    const st = store.getState();
    const filtered = units.filter(u => {
      if (activeCat !== 'all' && u.category !== activeCat) return false;
      if (search) {
        const hay = `${u.unit} ${u.title} ${u.key_sentence} ${(u.points || []).join(' ')} ${u.vocabulary || ''}`.toLowerCase();
        if (!hay.includes(search.toLowerCase())) return false;
      }
      return true;
    });

    const current = units.find(u => u.unit === selectedUnitNo) || filtered[0];
    const isMastered = current && st.masteredUnits.includes(current.unit);

    container.innerHTML = `
      <div class="page-header">
        <div>
          <h1 class="page-title">Đối ứng Điện thoại Cơ bản (35 bài — 電話応対 基礎編)</h1>
          <p class="page-desc">Luyện phản xạ đối ứng điện thoại doanh nghiệp chuẩn BJT, kèm phát âm tiếng Nhật tự nhiên.</p>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <button class="btn btn-sm btn-vermilion" id="phone-reflex-btn">${ICONS.exam} Luyện phản xạ 60 giây</button>
          <button class="btn btn-sm" id="phone-anki-btn">${ICONS.download} Xuất 35 bài sang Anki</button>
        </div>
      </div>

      <div class="tab-bar">
        <button class="tab-btn ${activeCat === 'all' ? 'active' : ''}" data-cat="all">Tất cả (${units.length})</button>
        ${categories.map(c => `<button class="tab-btn ${activeCat === c ? 'active' : ''}" data-cat="${esc(c)}">${esc(c)}</button>`).join('')}
      </div>

      <div class="toolbar">
        <input class="search-input" id="phone-search" type="search" placeholder="Tìm theo số bài, mẫu câu, từ vựng..." value="${esc(search)}">
      </div>

      <div class="split-pane" style="grid-template-columns:280px minmax(0,1fr)">
        <div class="card split-pane-col" style="padding:10px">
          ${filtered.map(u => {
            const done = st.masteredUnits.includes(u.unit);
            return `
              <button class="nav-item ${current && current.unit === u.unit ? 'active' : ''}" data-unit="${u.unit}" style="margin-bottom:4px">
                <span class="nav-item-main" style="overflow:hidden">
                  <span class="pill ${done ? 'pill-matcha' : ''}" style="padding:1px 6px">Bài ${u.unit}</span>
                  <span style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(u.title)}</span>
                </span>
                ${done ? `<span style="color:var(--matcha)">${ICONS.check}</span>` : ''}
              </button>
            `;
          }).join('') || `<div style="padding:16px;text-align:center;color:var(--muted)">Không tìm thấy bài học phù hợp.</div>`}
        </div>

        <div>
          ${current ? `
            <div class="card">
              <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;flex-wrap:wrap;margin-bottom:14px">
                <div>
                  <div style="display:flex;gap:8px;align-items:center;margin-bottom:6px;flex-wrap:wrap">
                    <span class="pill pill-indigo">Bài ${current.unit}</span>
                    <span class="pill">${esc(current.category)}</span>
                  </div>
                  <h2 style="margin:0;font-family:var(--font-serif);font-size:21px">${esc(current.title)}</h2>
                </div>
                <div style="display:flex;gap:8px;flex-wrap:wrap">
                  <button class="btn btn-sm" id="phone-speak-key">${ICONS.audio} Nghe mẫu câu</button>
                  <button class="btn btn-sm ${store.getState().bookmarks?.['phone_u' + current.unit] ? 'btn-primary' : ''}" id="phone-bm-btn" title="Lưu Unit vào Bookmark">
                    ${store.getState().bookmarks?.['phone_u' + current.unit] ? ICONS.bookmarkFilled : ICONS.bookmark} Lưu
                  </button>
                  <button class="btn btn-sm ${isMastered ? 'btn-primary' : ''}" id="phone-master-btn">
                    ${ICONS.check} ${isMastered ? 'Đã thuộc' : 'Đánh dấu thuộc'}
                  </button>
                  ${navigate ? `<button class="btn btn-sm btn-vermilion" id="phone-practice-btn">${ICONS.check} Luyện 163 câu</button>` : ''}
                </div>
              </div>

              <div class="jp-prompt" style="margin-bottom:16px;font-weight:700">
                ${esc(current.key_sentence)}
              </div>

              <div class="tab-bar" style="margin-bottom:14px">
                <button class="tab-btn ${detailTab === 'overview' ? 'active' : ''}" data-dtab="overview">Điểm cốt lõi</button>
                <button class="tab-btn ${detailTab === 'practice' ? 'active' : ''}" data-dtab="practice">Bài tập &amp; Đáp án</button>
                <button class="tab-btn ${detailTab === 'script' ? 'active' : ''}" data-dtab="script">Hội thoại mẫu &amp; Nhập vai</button>
                <button class="tab-btn ${detailTab === 'vocab' ? 'active' : ''}" data-dtab="vocab">Từ vựng</button>
              </div>

              ${detailTab === 'overview' ? `
                <ul style="margin:0;padding-left:20px;line-height:1.9;font-family:var(--font-jp);font-size:calc(15px * var(--font-scale))">
                  ${(current.points || []).map(p => `<li>${esc(p)}</li>`).join('')}
                </ul>
              ` : ''}

              ${detailTab === 'practice' ? (() => {
                const uPrefix = '01_u' + String(current.unit).padStart(2, '0') + '_';
                const uPrefixPart = 'Unit ' + current.unit + ':';
                const unitQs = (phoneQuiz || []).filter(q => q.id?.startsWith(uPrefix) || q.part?.startsWith(uPrefixPart));
                if (unitQs.length) {
                  return `
                    <div style="display:flex;flex-direction:column;gap:12px">
                      ${unitQs.map((uq, qi) => {
                        const chosen = unitAnswers[uq.id];
                        const answered = chosen !== undefined;
                        return `
                          <div class="card" style="padding:14px;background:var(--bg-subtle)">
                            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px">
                              <span class="pill pill-indigo">Câu ${qi + 1}/${unitQs.length}</span>
                              ${uq.part ? `<span class="muted" style="font-size:12px">${esc(uq.part)}</span>` : ''}
                            </div>
                            <div class="jp-prompt" style="margin-bottom:10px;font-weight:600">${esc(reflowJapanese(uq.question))}</div>
                            <div class="option-list">
                              ${(uq.options || []).map((opt, oi) => {
                                const num = oi + 1;
                                const isSel = chosen === num;
                                const isRight = num === uq.answer;
                                let cls = 'option-btn';
                                if (answered) {
                                  if (isRight) cls += ' correct';
                                  else if (isSel) cls += ' wrong';
                                }
                                return `
                                  <button class="${cls}" data-uquiz="${esc(uq.id)}" data-uopt="${num}" ${answered ? 'disabled' : ''}>
                                    <span class="option-num">${num}</span>
                                    <span>${esc(opt)}</span>
                                  </button>
                                `;
                              }).join('')}
                            </div>
                            ${answered && uq.explanation ? `
                              <div class="explanation-box" style="margin-top:10px">${esc(reflowJapanese(uq.explanation))}</div>
                            ` : ''}
                          </div>
                        `;
                      }).join('')}
                    </div>
                  `;
                }
                return `
                  <div style="display:flex;flex-direction:column;gap:14px">
                    <div class="jp-text" style="background:var(--bg-subtle);padding:14px;border-radius:8px">${esc(reflowJapanese(current.practice_questions))}</div>
                    <details>
                      <summary style="cursor:pointer;font-weight:700;color:var(--indigo);padding:6px 0">Xem đáp án &amp; giải thích</summary>
                      <div class="explanation-box">${esc(reflowJapanese(current.answers_and_explanations))}</div>
                    </details>
                  </div>
                `;
              })() : ''}

              ${detailTab === 'script' ? `
                <div>
                  <div style="margin-bottom:10px">
                    <button class="btn btn-sm" id="phone-speak-script">${ICONS.audio} Nghe đọc hội thoại</button>
                  </div>
                  <div class="jp-text" style="background:var(--bg-subtle);padding:16px;border-radius:8px">${esc(reflowJapanese(current.scripts_roleplay_and_notes))}</div>
                </div>
              ` : ''}

              ${detailTab === 'vocab' ? `
                <div class="jp-text" style="background:var(--bg-subtle);padding:16px;border-radius:8px">${esc(reflowJapanese(current.vocabulary))}</div>
              ` : ''}
            </div>
          ` : ''}
        </div>
      </div>
    `;

    // Responsive adjustment for phone split on narrow screens
    if (window.innerWidth <= 820) {
      const sp = container.querySelector('.phone-split');
      if (sp) sp.style.gridTemplateColumns = '1fr';
    }

    container.querySelector('#phone-reflex-btn').addEventListener('click', () => launchReflexDrill(data.manifest, '01_phone_quiz'));
    container.querySelector('#phone-anki-btn').addEventListener('click', () => exportPhoneKeySentencesToAnki(units));
    container.querySelectorAll('[data-cat]').forEach(b => b.addEventListener('click', () => { activeCat = b.dataset.cat; draw(); }));
    container.querySelector('#phone-search').addEventListener('input', e => { search = e.target.value; draw(); });
    container.querySelectorAll('[data-unit]').forEach(b => b.addEventListener('click', () => { selectedUnitNo = Number(b.dataset.unit); draw(); }));
    container.querySelectorAll('[data-uquiz]').forEach(b => {
      b.addEventListener('click', () => {
        unitAnswers[b.dataset.uquiz] = Number(b.dataset.uopt);
        draw();
      });
    });
    container.querySelectorAll('[data-dtab]').forEach(b => b.addEventListener('click', () => { detailTab = b.dataset.dtab; draw(); }));

    if (current) {
      container.querySelector('#phone-speak-key')?.addEventListener('click', () => speakJapanese(current.key_sentence, `Bài ${current.unit}: ${current.title}`));
      container.querySelector('#phone-speak-script')?.addEventListener('click', () => speakJapanese(current.scripts_roleplay_and_notes.slice(0, 600), `Hội thoại Bài ${current.unit}`));
      container.querySelector('#phone-bm-btn')?.addEventListener('click', () => {
      if (!current) return;
      const added = store.toggleBookmark({
        id: 'phone_u' + current.unit,
        type: 'unit',
        source: `Sách #01 • Bài ${current.unit}`,
        level: 'J2–J1',
        title: current.title,
        jp: current.key_sentence || current.title,
        vi: current.explanation || current.category,
        route: 'phone'
      });
      showToast(added ? 'Đã lưu bài vào Bookmark' : 'Đã bỏ Bookmark');
      draw();
    });
    container.querySelector('#phone-practice-btn')?.addEventListener('click', () => navigate?.('practice', { bankId: '01_phone_quiz' }));
    container.querySelector('#phone-master-btn')?.addEventListener('click', () => {
        store.toggleMasteredUnit(current.unit);
        showToast(store.getState().masteredUnits.includes(current.unit) ? `Đã đánh dấu thuộc Bài ${current.unit}` : `Đã bỏ đánh dấu Bài ${current.unit}`);
        draw();
      });
    }
  }

  draw();
}
