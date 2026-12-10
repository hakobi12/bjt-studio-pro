// Business Email View — 5 Chapters + 11 Idiomatic Expression Groups
import { ICONS } from '../core/icons.js';
import { showToast } from '../core/store.js';
import { launchReflexDrill } from '../core/reflexDrill.js';
import { reflowJapanese } from '../core/formatJp.js';

function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function fmt(s) { return esc(reflowJapanese(s)); }

export function renderEmail(container, data) {
  let tab = 'idioms'; // idioms | chapters
  let search = '';
  let activeChapter = data.email.chapters[0]?.chapter || 1;

  function draw() {
    const idioms = (data.email.idiom_groups_11 || []).filter(g => {
      if (!search) return true;
      return `${g.title} ${g.expressions}`.toLowerCase().includes(search.toLowerCase());
    });
    const chapters = data.email.chapters || [];
    const curChap = chapters.find(c => c.chapter === activeChapter) || chapters[0];

    container.innerHTML = `
      <div class="page-header">
        <div>
          <h1 class="page-title">ビジネスメールの書き方講座</h1>
          <p class="page-desc">5 chương cấu trúc email thương mại & 11 nhóm mẫu câu chuẩn thực chiến (慣用表現集).</p>
        </div>
        <button class="btn btn-sm btn-vermilion" id="email-reflex-btn">${ICONS.exam} Reflex Drill 60s</button>
      </div>

      <div class="tab-bar">
        <button class="tab-btn ${tab === 'idioms' ? 'active' : ''}" data-tab="idioms">11 Nhóm mẫu câu (${data.email.idiom_groups_11.length})</button>
        <button class="tab-btn ${tab === 'chapters' ? 'active' : ''}" data-tab="chapters">5 Chương lý thuyết (${chapters.length})</button>
      </div>

      ${tab === 'idioms' ? `
        <div class="toolbar">
          <input class="search-input" id="email-search" type="search" placeholder="Tìm mẫu câu cảm ơn, xin lỗi, yêu cầu, từ chối..." value="${esc(search)}">
        </div>
        <div style="display:flex;flex-direction:column;gap:14px">
          ${idioms.map(g => `
            <div class="card">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;margin-bottom:10px">
                <div style="display:flex;align-items:center;gap:8px">
                  <span class="pill pill-indigo">Nhóm ${g.id}</span>
                  <h3 style="margin:0;font-family:var(--font-serif);font-size:17px">${esc(g.title)}</h3>
                </div>
                <button class="btn btn-sm" data-copy="${g.id}">${ICONS.copy} Copy</button>
              </div>
              <div class="jp-prompt">${fmt(g.expressions)}</div>
            </div>
          `).join('') || `<div class="empty-state">Không tìm thấy mẫu câu phù hợp.</div>`}
        </div>
      ` : `
        <div class="tab-bar">
          ${chapters.map(c => `
            <button class="tab-btn ${curChap && curChap.chapter === c.chapter ? 'active' : ''}" data-chap="${c.chapter}">
              Chương ${c.chapter}
            </button>
          `).join('')}
        </div>
        ${curChap ? `
          <div class="card">
            <h2 style="margin:0 0 14px;font-family:var(--font-serif);font-size:20px">${esc(curChap.title)}</h2>
            <div class="jp-text">${fmt(curChap.content)}</div>
          </div>
        ` : ''}
      `}
    `;

    container.querySelector('#email-reflex-btn')?.addEventListener('click', () => launchReflexDrill(data.manifest, '01_phone_quiz'));
    container.querySelectorAll('[data-tab]').forEach(b => b.addEventListener('click', () => { tab = b.dataset.tab; draw(); }));
    container.querySelector('#email-search')?.addEventListener('input', e => { search = e.target.value; draw(); });
    container.querySelectorAll('[data-chap]').forEach(b => b.addEventListener('click', () => { activeChapter = Number(b.dataset.chap); draw(); }));
    container.querySelectorAll('[data-copy]').forEach(b => {
      b.addEventListener('click', () => {
        const g = (data.email.idiom_groups_11 || []).find(x => x.id === Number(b.dataset.copy));
        if (g && navigator.clipboard) {
          navigator.clipboard.writeText(g.expressions);
          showToast(`Đã copy nhóm mẫu câu: ${g.title}`);
        }
      });
    });
  }

  draw();
}
