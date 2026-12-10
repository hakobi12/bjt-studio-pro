// Phone Correspondence View — 電話応対 基礎編 (35 Units)
import { ICONS } from '../core/icons.js';
import { store, showToast } from '../core/store.js';
import { speakJapanese } from '../core/audioPlayer.js';
import { exportPhoneKeySentencesToAnki } from '../core/ankiExport.js';
import { launchReflexDrill } from '../core/reflexDrill.js';

function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

export function renderPhone(container, data) {
  const units = data.phone.units || [];
  const categories = [...new Set(units.map(u => u.category))];
  let activeCat = 'all';
  let search = '';
  let selectedUnitNo = units[0]?.unit || 1;
  let detailTab = 'overview'; // overview | practice | script | vocab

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
          <h1 class="page-title">電話応対 基礎編 (35 Units)</h1>
          <p class="page-desc">Luyện phản xạ đối ứng điện thoại doanh nghiệp chuẩn BJT — kèm phát âm tiếng Nhật.</p>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <button class="btn btn-sm btn-vermilion" id="phone-reflex-btn">${ICONS.exam} Reflex Drill 60s</button>
          <button class="btn btn-sm" id="phone-anki-btn">${ICONS.download} Xuất 35 Units Anki</button>
        </div>
      </div>

      <div class="tab-bar">
        <button class="tab-btn ${activeCat === 'all' ? 'active' : ''}" data-cat="all">Tất cả (${units.length})</button>
        ${categories.map(c => `<button class="tab-btn ${activeCat === c ? 'active' : ''}" data-cat="${esc(c)}">${esc(c)}</button>`).join('')}
      </div>

      <div class="toolbar">
        <input class="search-input" id="phone-search" type="search" placeholder="Tìm theo Unit, mẫu câu, từ vựng..." value="${esc(search)}">
      </div>

      <div style="display:grid;grid-template-columns:280px minmax(0,1fr);gap:18px;align-items:start" class="phone-split">
        <div class="card" style="padding:10px;max-height:68vh;overflow-y:auto">
          ${filtered.map(u => {
            const done = st.masteredUnits.includes(u.unit);
            return `
              <button class="nav-item ${current && current.unit === u.unit ? 'active' : ''}" data-unit="${u.unit}" style="margin-bottom:4px">
                <span class="nav-item-main" style="overflow:hidden">
                  <span class="pill ${done ? 'pill-matcha' : ''}" style="padding:1px 6px">U${u.unit}</span>
                  <span style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(u.title)}</span>
                </span>
                ${done ? `<span style="color:var(--matcha)">${ICONS.check}</span>` : ''}
              </button>
            `;
          }).join('') || `<div style="padding:16px;text-align:center;color:var(--muted)">Không có Unit khớp.</div>`}
        </div>

        <div>
          ${current ? `
            <div class="card">
              <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;flex-wrap:wrap;margin-bottom:14px">
                <div>
                  <div style="display:flex;gap:8px;align-items:center;margin-bottom:6px">
                    <span class="pill pill-indigo">Unit ${current.unit}</span>
                    <span class="pill">${esc(current.category)}</span>
                  </div>
                  <h2 style="margin:0;font-family:var(--font-serif);font-size:21px">${esc(current.title)}</h2>
                </div>
                <div style="display:flex;gap:8px">
                  <button class="btn btn-sm" id="phone-speak-key">${ICONS.audio} Nghe mẫu câu</button>
                  <button class="btn btn-sm ${isMastered ? 'btn-primary' : ''}" id="phone-master-btn">
                    ${ICONS.check} ${isMastered ? 'Đã thuộc' : 'Đánh dấu thuộc'}
                  </button>
                </div>
              </div>

              <div class="jp-prompt" style="margin-bottom:16px;font-weight:700">
                ${esc(current.key_sentence)}
              </div>

              <div class="tab-bar" style="margin-bottom:14px">
                <button class="tab-btn ${detailTab === 'overview' ? 'active' : ''}" data-dtab="overview">Điểm cốt lõi</button>
                <button class="tab-btn ${detailTab === 'practice' ? 'active' : ''}" data-dtab="practice">Bài tập & Đáp án</button>
                <button class="tab-btn ${detailTab === 'script' ? 'active' : ''}" data-dtab="script">Script & Roleplay</button>
                <button class="tab-btn ${detailTab === 'vocab' ? 'active' : ''}" data-dtab="vocab">Từ vựng</button>
              </div>

              ${detailTab === 'overview' ? `
                <ul style="margin:0;padding-left:20px;line-height:1.9;font-family:var(--font-jp);font-size:calc(15px * var(--font-scale))">
                  ${(current.points || []).map(p => `<li>${esc(p)}</li>`).join('')}
                </ul>
              ` : ''}

              ${detailTab === 'practice' ? `
                <div style="display:flex;flex-direction:column;gap:14px">
                  <div>
                    <div class="stat-label" style="margin-bottom:6px">Câu hỏi luyện tập</div>
                    <div class="jp-text" style="background:var(--bg-subtle);padding:14px;border-radius:8px">${esc(current.practice_questions)}</div>
                  </div>
                  <details>
                    <summary style="cursor:pointer;font-weight:700;color:var(--indigo);padding:6px 0">Xem đáp án & giải thích</summary>
                    <div class="explanation-box">${esc(current.answers_and_explanations)}</div>
                  </details>
                </div>
              ` : ''}

              ${detailTab === 'script' ? `
                <div>
                  <div style="margin-bottom:10px">
                    <button class="btn btn-sm" id="phone-speak-script">${ICONS.audio} Đọc hội thoại (TTS)</button>
                  </div>
                  <div class="jp-text" style="background:var(--bg-subtle);padding:16px;border-radius:8px">${esc(current.scripts_roleplay_and_notes)}</div>
                </div>
              ` : ''}

              ${detailTab === 'vocab' ? `
                <div class="jp-text" style="background:var(--bg-subtle);padding:16px;border-radius:8px">${esc(current.vocabulary)}</div>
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
    container.querySelectorAll('[data-dtab]').forEach(b => b.addEventListener('click', () => { detailTab = b.dataset.dtab; draw(); }));

    if (current) {
      container.querySelector('#phone-speak-key')?.addEventListener('click', () => speakJapanese(current.key_sentence, `Unit ${current.unit}: ${current.title}`));
      container.querySelector('#phone-speak-script')?.addEventListener('click', () => speakJapanese(current.scripts_roleplay_and_notes.slice(0, 600), `Script Unit ${current.unit}`));
      container.querySelector('#phone-master-btn')?.addEventListener('click', () => {
        store.toggleMasteredUnit(current.unit);
        showToast(store.getState().masteredUnits.includes(current.unit) ? `Đã đánh dấu thuộc Unit ${current.unit}` : `Đã bỏ đánh dấu Unit ${current.unit}`);
        draw();
      });
    }
  }

  draw();
}
