// Business Email View — Split-Pane Interactive Table of Contents + 11 Idiom Groups + 5 Chapters
import { ICONS } from '../core/icons.js';
import { store, showToast } from '../core/store.js';
import { launchReflexDrill } from '../core/reflexDrill.js';
import { reflowJapanese } from '../core/formatJp.js';

function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function fmt(s) { return esc(reflowJapanese(s)); }

function parseChapterSubsections(content) {
  const clean = reflowJapanese(content);
  const lines = clean.split('\n');
  const sections = [];
  let cur = { title: 'Mở đầu chương', body: [] };
  const subRe = /^(?:0[1-9]|1[0-9])\s*\)\s*.+|^(?:0[1-9])\s+[^\d\s].{2,35}$/;

  for (const ln of lines) {
    if (subRe.test(ln) && ln.length <= 55) {
      if (cur.body.length) sections.push(cur);
      cur = { title: ln, body: [] };
    } else {
      cur.body.push(ln);
    }
  }
  if (cur.body.length) sections.push(cur);
  return sections;
}

export function renderEmail(container, data, navigate) {
  let tab = 'chapters'; // chapters | idioms
  let search = '';
  let activeChapter = data.email.chapters[0]?.chapter || 1;
  let activeSubIdx = 0;
  let activeIdiomId = data.email.idiom_groups_11[0]?.id || 1;

  function draw() {
    const idioms = (data.email.idiom_groups_11 || []).filter(g => {
      if (!search) return true;
      return `${g.title} ${g.expressions}`.toLowerCase().includes(search.toLowerCase());
    });
    const chapters = data.email.chapters || [];
    const curChap = chapters.find(c => c.chapter === activeChapter) || chapters[0];
    const subs = curChap ? parseChapterSubsections(curChap.content) : [];
    if (activeSubIdx >= subs.length) activeSubIdx = 0;
    const curSub = subs[activeSubIdx];
    const curIdiom = idioms.find(g => g.id === activeIdiomId) || idioms[0];

    container.innerHTML = `
      <div class="page-header">
        <div>
          <h1 class="page-title">Hướng dẫn viết Email thương mại (ビジネスメールの書き方講座)</h1>
          <p class="page-desc">5 chương bố cục email công sở có mục lục từng mục và 11 nhóm mẫu câu thông dụng.</p>
        </div>
        <button class="btn btn-sm btn-vermilion" id="email-reflex-btn">${ICONS.exam} Luyện phản xạ 60 giây</button>
      </div>

      <div class="tab-bar">
        <button class="tab-btn ${tab === 'chapters' ? 'active' : ''}" data-tab="chapters">5 Chương lý thuyết (Mục lục)</button>
        <button class="tab-btn ${tab === 'idioms' ? 'active' : ''}" data-tab="idioms">11 Nhóm mẫu câu (${data.email.idiom_groups_11.length})</button>
      </div>

      ${tab === 'chapters' ? `
        <div class="tab-bar">
          ${chapters.map(c => `
            <button class="tab-btn ${curChap && curChap.chapter === c.chapter ? 'active' : ''}" data-chap="${c.chapter}">
              Chương ${c.chapter}
            </button>
          `).join('')}
        </div>
        <div class="split-pane" style="grid-template-columns:280px minmax(0,1fr)">
          <div class="card split-pane-col" style="padding:10px">
            <div class="stat-label" style="padding:6px 8px">Mục lục ${esc(curChap?.title || '')}</div>
            ${subs.map((s, i) => `
              <button class="nav-item ${i === activeSubIdx ? 'active' : ''}" data-sub="${i}" style="padding:7px 10px;font-size:12.5px">
                <span style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(s.title)}</span>
              </button>
            `).join('')}
          </div>
          <div class="card split-pane-col">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:12px">
              <h2 style="margin:0;font-family:var(--font-serif);font-size:19px">${esc(curSub?.title || curChap?.title || '')}</h2>
              <div style="display:flex;gap:6px;flex-wrap:wrap">
                <button class="btn btn-sm ${store.getState().bookmarks?.['email_c' + (curChap?.chapter || 1) + '_' + activeSubIdx] ? 'btn-primary' : ''}" id="email-bm-btn">
                  ${store.getState().bookmarks?.['email_c' + (curChap?.chapter || 1) + '_' + activeSubIdx] ? ICONS.bookmarkFilled : ICONS.bookmark} Lưu mục này
                </button>
                ${navigate ? `<button class="btn btn-sm" id="email-go-handbook">${ICONS.dokkai} Sổ tay Văn bản (#13)</button>` : ''}
              </div>
            </div>
            <div class="jp-text">${fmt((curSub?.body || []).join('\n'))}</div>
          </div>
        </div>
      ` : `
        <div class="toolbar">
          <input class="search-input" id="email-search" type="search" placeholder="Tìm mẫu câu cảm ơn, xin lỗi, yêu cầu, từ chối..." value="${esc(search)}">
        </div>
        <div class="split-pane" style="grid-template-columns:260px minmax(0,1fr)">
          <div class="card split-pane-col" style="padding:10px">
            <div class="stat-label" style="padding:6px 8px">Mục lục 11 Nhóm mẫu câu</div>
            ${idioms.map(g => `
              <button class="nav-item ${curIdiom && curIdiom.id === g.id ? 'active' : ''}" data-idiom="${g.id}" style="padding:8px 10px;font-size:13px">
                <span style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${g.id}. ${esc(g.title)}</span>
              </button>
            `).join('')}
          </div>
          <div class="card split-pane-col">
            ${curIdiom ? `
              <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;margin-bottom:12px">
                <div style="display:flex;align-items:center;gap:8px">
                  <span class="pill pill-indigo">Nhóm ${curIdiom.id}</span>
                  <h3 style="margin:0;font-family:var(--font-serif);font-size:18px">${esc(curIdiom.title)}</h3>
                </div>
                <button class="btn btn-sm" id="email-copy-btn">${ICONS.copy} Sao chép</button>
              </div>
              <div class="jp-prompt">${fmt(curIdiom.expressions)}</div>
            ` : `<div class="empty-state">Không tìm thấy mẫu câu phù hợp.</div>`}
          </div>
        </div>
      `}
    `;

    container.querySelector('#email-reflex-btn')?.addEventListener('click', () => launchReflexDrill(data.manifest, '07_keigo_1min_quiz'));
    container.querySelectorAll('[data-tab]').forEach(b => b.addEventListener('click', () => { tab = b.dataset.tab; draw(); }));
    container.querySelector('#email-search')?.addEventListener('input', e => { search = e.target.value; draw(); });
    container.querySelector('#email-bm-btn')?.addEventListener('click', () => {
      const bmId = 'email_c' + (curChap?.chapter || 1) + '_' + activeSubIdx;
      const added = store.toggleBookmark({
        id: bmId,
        type: 'phrase',
        source: `Sách #02 • Chương ${curChap?.chapter || 1}`,
        level: 'J2–J1',
        title: curSub?.title || curChap?.title || 'Business Email',
        jp: (curSub?.body || []).slice(0, 4).join('\n'),
        route: 'email'
      });
      showToast(added ? 'Đã lưu vào Bookmark' : 'Đã bỏ Bookmark');
      draw();
    });
    container.querySelector('#email-go-handbook')?.addEventListener('click', () => navigate?.('library', { bookId: '13_business_jp_handbook' }));
    container.querySelectorAll('[data-chap]').forEach(b => b.addEventListener('click', () => { activeChapter = Number(b.dataset.chap); activeSubIdx = 0; draw(); }));
    container.querySelectorAll('[data-sub]').forEach(b => b.addEventListener('click', () => { activeSubIdx = Number(b.dataset.sub); draw(); }));
    container.querySelectorAll('[data-idiom]').forEach(b => b.addEventListener('click', () => { activeIdiomId = Number(b.dataset.idiom); draw(); }));
    container.querySelector('#email-copy-btn')?.addEventListener('click', () => {
      if (curIdiom && navigator.clipboard) {
        navigator.clipboard.writeText(reflowJapanese(curIdiom.expressions));
        showToast(`Đã sao chép nhóm mẫu câu: ${curIdiom.title}`);
      }
    });
  }

  draw();
}
