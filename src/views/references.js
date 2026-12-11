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
      <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:14px">
        <h1 class="page-title" style="font-size:20px;margin:0">Tài liệu &amp; Tra cứu (${books.length} sách • ${totalAudio} bài nghe)</h1>
      </div>

      <div class="grid-3" style="margin-bottom:16px">
        <button class="card card-hover" data-quick-route="keigo" style="text-align:left;cursor:pointer;padding:14px;border-left:3px solid var(--indigo)">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px">
            <strong style="font-size:14.5px;color:var(--ink)">Sổ tay Kính ngữ chuẩn</strong>
            <span class="pill pill-indigo">36 Q&amp;A</span>
          </div>
          <div style="font-size:12.5px;color:var(--muted)">Tra cứu 5 loại kính ngữ &amp; 36 tình huống Bộ Văn hóa Nhật.</div>
        </button>

        <button class="card card-hover" data-quick-route="email" style="text-align:left;cursor:pointer;padding:14px;border-left:3px solid var(--matcha)">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px">
            <strong style="font-size:14.5px;color:var(--ink)">Mẫu câu Email công sở</strong>
            <span class="pill pill-matcha">11 nhóm</span>
          </div>
          <div style="font-size:12.5px;color:var(--muted)">5 chương bố cục email &amp; 11 nhóm mẫu câu sao chép nhanh.</div>
        </button>

        <button class="card card-hover" data-quick-route="phone" style="text-align:left;cursor:pointer;padding:14px;border-left:3px solid var(--ocher)">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px">
            <strong style="font-size:14.5px;color:var(--ink)">Đối ứng Điện thoại</strong>
            <span class="pill pill-ocher">35 bài</span>
          </div>
          <div style="font-size:12.5px;color:var(--muted)">Mẫu câu trọng tâm, hội thoại nhập vai &amp; từ vựng.</div>
        </button>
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

    container.querySelectorAll('[data-quick-route]').forEach(btn => {
      btn.addEventListener('click', () => navigate(btn.dataset.quickRoute));
    });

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
