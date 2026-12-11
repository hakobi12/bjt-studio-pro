// Reference Books Library (15 Đầu Sách Chuẩn BJT — Vietnamese-First)
import { ICONS } from '../core/icons.js';

function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

const CAT_LABELS = {
  all: 'Tất cả (15 cuốn)',
  dokkai: 'Đọc hiểu (Part 3)',
  mock_listening: 'Nghe hiểu & Đề thi',
  keigo: 'Kính ngữ',
  phone_manner: 'Điện thoại & Tác phong',
  email: 'Email công sở',
  advanced: 'Mở rộng J1+'
};

function routeForBook(b) {
  if (b.id === '01_phone') return { route: 'phone' };
  if (b.id === '02_email') return { route: 'email' };
  if (b.id === '03_keigo_guide') return { route: 'keigo' };
  if (b.id === '04_dokkai_yellow') return { route: 'dokkai' };
  if (b.audio_tracks > 0) return { route: 'listening', params: { bookId: b.id } };
  return { route: 'library', params: { bookId: b.id } };
}

export function renderReferences(container, data, navigate) {
  const books = data.manifest?.datasets || [];
  let activeCat = 'all';

  function draw() {
    const filtered = activeCat === 'all' ? books : books.filter(b => b.category === activeCat);
    const totalAudio = books.reduce((s, b) => s + (b.audio_tracks || 0), 0);

    container.innerHTML = `
      <div class="page-header">
        <div>
          <h1 class="page-title">Thư viện 15 đầu sách BJT</h1>
          <p class="page-desc">
            Tổng hợp <b>${books.length} giáo trình luyện thi BJT</b> và <b>${totalAudio} file audio gốc</b>. Chọn bất kỳ cuốn nào để đọc chi tiết, luôn có nút quay lại thư viện ở đầu trang.
          </p>
        </div>
      </div>

      <div class="tab-bar">
        ${Object.entries(CAT_LABELS).map(([k, label]) => `
          <button class="tab-btn ${activeCat === k ? 'active' : ''}" data-cat="${k}">${label}</button>
        `).join('')}
      </div>

      <div class="grid-2">
        ${filtered.map((b, idx) => `
          <article class="card card-hover" data-open-book="${esc(b.id)}" style="display:flex;flex-direction:column;justify-content:space-between;gap:12px">
            <div>
              <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px;flex-wrap:wrap">
                <div style="display:flex;gap:6px;flex-wrap:wrap">
                  <span class="pill pill-indigo">${esc(b.pillar)}</span>
                  <span class="pill pill-gold">${esc(b.level)}</span>
                </div>
                ${b.audio_tracks > 0 ? `<span class="pill pill-matcha">${ICONS.audio} ${b.audio_tracks} Audio</span>` : `<span class="pill">#${String(idx + 1).padStart(2, '0')}</span>`}
              </div>
              <h3 style="margin:0 0 4px;font-family:var(--font-serif);font-size:17px;line-height:1.4;color:var(--ink)">${esc(b.title)}</h3>
              <div style="font-size:12.5px;color:var(--muted);margin-bottom:8px">${esc(b.author || '')}</div>
              <div style="font-size:13.5px;color:var(--ink-2)">${esc(b.stats || '')}</div>
            </div>
            <div style="display:flex;justify-content:space-between;align-items:center;padding-top:10px;border-top:1px solid var(--border)">
              <span style="font-size:12px;color:var(--muted)">
                ${b.audio_tracks > 0 ? `Kèm ${b.audio_tracks} track audio` : esc(b.level)}
              </span>
              <span style="font-size:13px;font-weight:600;color:var(--indigo)">Mở sách →</span>
            </div>
          </article>
        `).join('')}
      </div>
    `;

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
