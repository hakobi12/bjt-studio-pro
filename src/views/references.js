// Reference Books Library — Clearly split into 6 Extended J1+ Reference Books & 9 Integrated Core Books
import { ICONS } from '../core/icons.js';

function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

const INTEGRATED_IDS = new Set([
  '01_phone',
  '02_email',
  '03_keigo_guide',
  '04_dokkai_yellow',
  '07_keigo_1min_master',
  '09_bjt_official_mock',
  '10_bjt_choukai_yellow',
  '11_bjt_practice_cd',
  '12_business_jp_30hours'
]);

const INTEGRATED_BADGE = {
  '01_phone': 'Đã tích hợp: Chat Điện thoại (35 bài) & 163 câu',
  '02_email': 'Đã tích hợp: Giải phẫu Email & Lắp ráp câu',
  '03_keigo_guide': 'Đã tích hợp: Bảng động từ & 36 Q&A Kính ngữ',
  '04_dokkai_yellow': 'Đã tích hợp: Đọc hiểu Quyển Vàng (90 câu)',
  '07_keigo_1min_master': 'Đã tích hợp: 62 thẻ ×/◎ & Game Bắt lỗi',
  '09_bjt_official_mock': 'Đã tích hợp: 99 câu, ảnh q001–p045 & Shadowing',
  '10_bjt_choukai_yellow': 'Đã tích hợp: 127 bài nghe & 127 ảnh biểu đồ',
  '11_bjt_practice_cd': 'Đã tích hợp: 83 câu, 33 ảnh & Shadowing',
  '12_business_jp_30hours': 'Đã tích hợp: 57 bài nghe Shadowing'
};

const CAT_LABELS = {
  all: 'Tất cả (15 cuốn)',
  advanced: 'Mở rộng J1+',
  dokkai: 'Đọc hiểu (Part 3)',
  mock_listening: 'Nghe hiểu & Đề thi',
  keigo: 'Kính ngữ',
  phone_manner: 'Điện thoại & Tác phong',
  email: 'Email công sở'
};

function routeForBook(b) {
  if (b.id === '01_phone') return { route: 'knowledge', params: { tab: 'phone' } };
  if (b.id === '02_email') return { route: 'knowledge', params: { tab: 'email' } };
  if (b.id === '03_keigo_guide') return { route: 'knowledge', params: { tab: 'keigo', subTab: 'cheat' } };
  if (b.id === '07_keigo_1min_master') return { route: 'knowledge', params: { tab: 'keigo' } };
  if (b.id === '04_dokkai_yellow') return { route: 'practice', params: { skill: 'reading' } };
  if (b.id === '14_jp_expression_500') return { route: 'knowledge', params: { tab: 'expressions' } };
  if (b.audio_tracks > 0) return { route: 'listening', params: { bookId: b.id } };
  return { route: 'library', params: { bookId: b.id } };
}

function renderBookCard(b, idx, isIntegrated) {
  return `
    <article class="card card-hover" data-open-book="${esc(b.id)}" style="display:flex;flex-direction:column;justify-content:space-between;gap:12px">
      <div>
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px;flex-wrap:wrap">
          <div style="display:flex;gap:6px;flex-wrap:wrap">
            <span class="pill pill-indigo">${esc(b.pillar)}</span>
            <span class="pill pill-gold">${esc(b.level)}</span>
          </div>
          ${b.audio_tracks > 0
            ? `<span class="pill pill-matcha">${ICONS.audio} ${b.audio_tracks} Audio</span>`
            : `<span class="pill">#${String(idx + 1).padStart(2, '0')}</span>`}
        </div>
        <h3 style="margin:0 0 4px;font-family:var(--font-serif);font-size:17px;line-height:1.4;color:var(--ink)">${esc(b.title)}</h3>
        <div style="font-size:12.5px;color:var(--muted);margin-bottom:8px">${esc(b.author || '')}</div>
        <div style="font-size:13.2px;color:var(--ink-2)">${esc(b.stats || '')}</div>
      </div>
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding-top:10px;border-top:1px solid var(--border);flex-wrap:wrap">
        <span style="font-size:12px;color:${isIntegrated ? 'var(--matcha)' : 'var(--indigo)'};font-weight:600">
          ${isIntegrated ? esc(INTEGRATED_BADGE[b.id] || 'Đã tích hợp') : 'Tài liệu đọc sâu mở rộng J1+'}
        </span>
        <span style="font-size:13px;font-weight:600;color:var(--indigo);white-space:nowrap">Mở ngay →</span>
      </div>
    </article>
  `;
}

export function renderReferences(container, data, navigate) {
  const books = data.manifest?.datasets || [];
  let activeCat = 'all';

  function draw() {
    const filtered = activeCat === 'all' ? books : books.filter(b => b.category === activeCat);
    const totalAudio = books.reduce((s, b) => s + (b.audio_tracks || 0), 0);
    const extendedBooks = filtered.filter(b => !INTEGRATED_IDS.has(b.id));
    const integratedBooks = filtered.filter(b => INTEGRATED_IDS.has(b.id));

    container.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:14px">
        <h1 class="page-title" style="font-size:22px;margin:0">Tủ 15 sách gốc (${totalAudio} bài nghe)</h1>
        <button class="btn btn-sm" id="refs-back-mistakes">${ICONS.arrowLeft} Về Sổ tay ôn tập</button>
      </div>

      <div class="tab-bar" style="margin-bottom:16px">
        ${Object.entries(CAT_LABELS).map(([k, label]) => `
          <button class="tab-btn ${activeCat === k ? 'active' : ''}" data-cat="${k}">${label}</button>
        `).join('')}
      </div>

      ${extendedBooks.length ? `
        <section style="margin-bottom:24px">
          <div style="display:flex;align-items:center;gap:8px;margin-bottom:10px;flex-wrap:wrap">
            <h2 style="margin:0;font-size:16.5px;font-family:var(--font-serif);color:var(--ink)">1. Sách mở rộng J1+ (Tham khảo &amp; Đọc sâu)</h2>
            <span class="pill pill-indigo">${extendedBooks.length} cuốn</span>
          </div>
          <div class="grid-2">
            ${extendedBooks.map(b => renderBookCard(b, books.indexOf(b), false)).join('')}
          </div>
        </section>
      ` : ''}

      ${integratedBooks.length ? `
        <section>
          <div style="display:flex;align-items:center;gap:8px;margin-bottom:10px;flex-wrap:wrap">
            <h2 style="margin:0;font-size:16.5px;font-family:var(--font-serif);color:var(--ink)">2. Sách đã tích hợp vào Lộ trình &amp; Kho bài tập</h2>
            <span class="pill pill-matcha">${integratedBooks.length} cuốn</span>
          </div>
          <div class="grid-2">
            ${integratedBooks.map(b => renderBookCard(b, books.indexOf(b), true)).join('')}
          </div>
        </section>
      ` : ''}
    `;

    container.querySelector('#refs-back-mistakes')?.addEventListener('click', () => navigate?.('mistakes', { tab: 'srs' }));
    container.querySelectorAll('[data-cat]').forEach(btn => {
      btn.addEventListener('click', () => { activeCat = btn.dataset.cat; draw(); });
    });

    container.querySelectorAll('[data-open-book]').forEach(card => {
      card.addEventListener('click', () => {
        const b = books.find(x => x.id === card.dataset.openBook);
        if (!b) return;
        const target = routeForBook(b);
        navigate(target.route, target.params || {});
      });
    });
  }

  draw();
}
