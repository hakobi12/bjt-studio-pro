// Morning Desk Dashboard — SRS Due Today + 90-Day SVG Streak Heatmap + 5-Pillar SVG Radar Chart
import { ICONS } from '../core/icons.js';
import { store, showToast } from '../core/store.js';
import { exportMistakesToAnki, exportPhoneKeySentencesToAnki } from '../core/ankiExport.js';

function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function renderStreakHeatmapSvg(activityLog = {}) {
  const days = 91; // 13 weeks x 7 days
  const today = new Date();
  const cells = [];
  let streak = 0;
  let counting = true;

  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(today.getTime() - i * 86400000);
    const key = d.toISOString().slice(0, 10);
    const count = activityLog[key] || 0;
    cells.push({ key, count });
  }
  for (let i = cells.length - 1; i >= 0; i--) {
    if (cells[i].count > 0 && counting) streak++;
    else if (i < cells.length - 1) counting = false;
  }

  const size = 12;
  const gap = 3;
  const w = 13 * (size + gap) + 4;
  const h = 7 * (size + gap) + 4;

  const colorFor = (c) => {
    if (c === 0) return 'var(--bg-subtle)';
    if (c < 5) return 'rgba(45, 106, 79, 0.32)';
    if (c < 15) return 'rgba(45, 106, 79, 0.62)';
    return 'var(--matcha)';
  };

  const rects = cells.map((cell, idx) => {
    const col = Math.floor(idx / 7);
    const row = idx % 7;
    return `<rect x="${col * (size + gap) + 2}" y="${row * (size + gap) + 2}" width="${size}" height="${size}" rx="2.5" fill="${colorFor(cell.count)}" stroke="var(--border)" stroke-width="0.6"><title>${cell.key}: ${cell.count} hoạt động</title></rect>`;
  }).join('');

  return {
    streak,
    svg: `<svg viewBox="0 0 ${w} ${h}" style="width:100%;max-width:340px;height:auto;display:block">${rects}</svg>`
  };
}

function renderRadarSvg(pillarStats = {}) {
  const pillars = [
    { key: 'choukai', label: '聴解' },
    { key: 'choudokkai', label: '聴読解' },
    { key: 'dokkai', label: '読解' },
    { key: 'keigo', label: '敬語・マナー' },
    { key: 'phone_mail', label: '電話・メール' }
  ];
  const cx = 130, cy = 118, rMax = 76;
  const scores = pillars.map(p => {
    const s = pillarStats[p.key] || { correct: 0, total: 0 };
    return s.total > 0 ? Math.max(0.15, s.correct / s.total) : 0.25;
  });
  const avg = scores.reduce((a, b) => a + b, 0) / scores.length;
  const estScore = Math.round(280 + avg * 520);
  const estBand = estScore >= 600 ? 'J1+' : estScore >= 530 ? 'J1' : estScore >= 420 ? 'J2' : 'J3';

  const pt = (i, ratio) => {
    const ang = -Math.PI / 2 + (i * 2 * Math.PI) / 5;
    return [cx + Math.cos(ang) * rMax * ratio, cy + Math.sin(ang) * rMax * ratio];
  };

  const rings = [0.33, 0.66, 1].map(r => {
    const pts = pillars.map((_, i) => pt(i, r).join(',')).join(' ');
    return `<polygon points="${pts}" fill="none" stroke="var(--border-strong)" stroke-width="0.8"/>`;
  }).join('');

  const axes = pillars.map((p, i) => {
    const [x, y] = pt(i, 1);
    const [lx, ly] = pt(i, 1.24);
    return `<line x1="${cx}" y1="${cy}" x2="${x}" y2="${y}" stroke="var(--border)" stroke-width="0.8"/>
            <text x="${lx}" y="${ly}" text-anchor="middle" dominant-baseline="middle" fill="var(--ink-2)" font-size="10.5" font-weight="600">${p.label}</text>`;
  }).join('');

  const polyPts = scores.map((val, i) => pt(i, val).join(',')).join(' ');
  const dots = scores.map((val, i) => {
    const [x, y] = pt(i, val);
    return `<circle cx="${x}" cy="${y}" r="3.2" fill="var(--indigo)"/>`;
  }).join('');

  return {
    estScore,
    estBand,
    svg: `<svg viewBox="0 0 260 236" style="width:100%;max-width:260px;height:auto;display:block;margin:0 auto">
      ${rings}${axes}
      <polygon points="${polyPts}" fill="var(--indigo-soft)" stroke="var(--indigo)" stroke-width="1.8"/>
      ${dots}
    </svg>`
  };
}

export function renderDashboard(container, data, navigate, openSearch) {
  const st = store.getState();
  const dueSrs = store.getDueSrsItems();
  const heatmap = renderStreakHeatmapSvg(st.activityLog);
  const radar = renderRadarSvg(st.pillarStats);
  const totalBooks = data.manifest?.datasets?.length || 15;
  const totalAudio = (data.manifest?.datasets || []).reduce((s, b) => s + (b.audio_tracks || 0), 0);
  const daysLeft = st.examDate ? Math.max(0, Math.ceil((new Date(st.examDate).getTime() - Date.now()) / 86400000)) : null;

  container.innerHTML = `
    <div class="page-header">
      <div>
        <h1 class="page-title">Bàn làm việc buổi sáng — Lộ trình J1–J1+</h1>
        <p class="page-desc">${totalBooks} đầu sách chuẩn BJT • ${totalAudio} track audio • 339 câu MCQ & 53 thẻ Kính ngữ.</p>
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap">
        <button class="btn" id="dash-omni-btn">${ICONS.search} Lệnh / Tra cứu (Ctrl+K)</button>
        <button class="btn btn-primary" id="dash-start-exam">${ICONS.exam} Thi thử CBT</button>
      </div>
    </div>

    <!-- 3 Morning Desk Core Blocks -->
    <div class="grid-3" style="margin-bottom:20px">
      <!-- (a) SRS Due Today -->
      <div class="card" style="display:flex;flex-direction:column;justify-content:space-between;gap:14px;border-left:3px solid ${dueSrs.length ? 'var(--vermilion)' : 'var(--matcha)'}">
        <div>
          <div class="stat-label">Hàng đợi SRS SM-2 hôm nay</div>
          <div class="stat-value" style="font-size:32px;color:${dueSrs.length ? 'var(--vermilion)' : 'var(--matcha)'}">${dueSrs.length} <span style="font-size:14px;font-weight:500;color:var(--muted)">thẻ đến hạn</span></div>
          <p style="margin:6px 0 0;font-size:13px;color:var(--muted)">
            ${dueSrs.length ? 'Ôn ngay bằng phím 1–4 để khóa chặt các bẫy kính ngữ & đọc hiểu vừa sai.' : 'Đã dọn sạch hàng đợi SRS hôm nay! Hãy làm thêm Daily Sprint.'}
          </p>
        </div>
        <div style="display:flex;gap:8px">
          <button class="btn btn-vermilion" style="flex:1" id="dash-open-srs">${ICONS.mistake} Ôn SRS ngay</button>
          <button class="btn" id="dash-export-anki" title="Xuất Anki CSV">${ICONS.download}</button>
        </div>
      </div>

      <!-- (b) Exam Goal + Daily Sprint + 90-Day Streak Heatmap -->
      <div class="card" style="display:flex;flex-direction:column;justify-content:space-between;gap:12px">
        <div>
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px">
            <span class="stat-label">Ngày thi & Chuỗi 90 ngày</span>
            <span class="pill pill-matcha">Streak ${heatmap.streak} ngày</span>
          </div>
          <div style="display:flex;gap:8px;align-items:center;margin-bottom:10px;flex-wrap:wrap">
            <input type="date" id="dash-exam-date" class="search-input" value="${esc(st.examDate || '')}" style="flex:1;min-width:120px;padding:5px 8px;font-size:12.5px">
            <input type="number" id="dash-target-score" class="search-input tabular" min="400" max="800" step="10" value="${st.targetScore || 600}" style="width:76px;flex:0 0 76px;padding:5px 8px;font-size:12.5px" title="Điểm mục tiêu">
          </div>
          <div style="font-size:12px;color:var(--muted);margin-bottom:8px" class="tabular">
            ${daysLeft !== null ? `Còn <b>${daysLeft} ngày</b> tới kỳ thi • Mục tiêu <b>${st.targetScore || 600}/800</b>` : `Chọn ngày thi để đếm ngược • Mục tiêu <b>${st.targetScore || 600}/800</b>`}
          </div>
          ${heatmap.svg}
        </div>
        <button class="btn btn-primary" style="width:100%" id="dash-daily-sprint">${ICONS.exam} Daily Sprint 15 câu (20 phút)</button>
      </div>

      <!-- (c) 5-Pillar BJT Radar + Band Estimate -->
      <div class="card" style="display:flex;flex-direction:column;justify-content:space-between;gap:8px">
        <div style="display:flex;justify-content:space-between;align-items:center">
          <span class="stat-label">Radar 5 Trụ Cột BJT</span>
          <span class="pill pill-indigo">Ước tính ${radar.estBand} (~${radar.estScore}đ)</span>
        </div>
        ${radar.svg}
        <div style="text-align:center;font-size:12px;color:var(--muted)">Cập nhật tự động qua mỗi phiên luyện Đọc, Nghe & CBT.</div>
      </div>
    </div>

    <!-- Quick Module Launch Grid -->
    <div style="display:flex;justify-content:space-between;align-items:center;margin:0 0 12px">
      <h2 style="font-family:var(--font-serif);font-size:17px;margin:0">Phòng Luyện Chuyên Sâu</h2>
      <button class="btn btn-sm btn-ghost" data-nav="references">Thư mục 15 đầu sách (参考文献) →</button>
    </div>

    <div class="grid-3" style="margin-bottom:20px">
      <div class="card card-hover" data-nav="dokkai">
        <div style="display:flex;justify-content:space-between;margin-bottom:6px">
          <span class="pill pill-matcha">Split-Pane 90 câu</span>
          <span style="color:var(--indigo)">${ICONS.dokkai}</span>
        </div>
        <div style="font-family:var(--font-serif);font-weight:700;font-size:15.5px">Đọc hiểu Quyển Vàng</div>
        <p style="margin:4px 0 0;font-size:12.5px;color:var(--muted)">Bôi đen từ khóa để tra xuyên 15 sách & lưu Margin Note.</p>
      </div>

      <div class="card card-hover" data-nav="listening">
        <div style="display:flex;justify-content:space-between;margin-bottom:6px">
          <span class="pill pill-indigo">${totalAudio} Audio + Voice Memo</span>
          <span style="color:var(--indigo)">${ICONS.audio}</span>
        </div>
        <div style="font-family:var(--font-serif);font-weight:700;font-size:15.5px">Listening & Shadowing</div>
        <p style="margin:4px 0 0;font-size:12.5px;color:var(--muted)">Ẩn script 3 nấc, thu âm đối chiếu & lưu offline từng bộ đĩa.</p>
      </div>

      <div class="card card-hover" data-nav="phone">
        <div style="display:flex;justify-content:space-between;margin-bottom:6px">
          <span class="pill pill-ocher">Reflex Drill 60s</span>
          <span style="color:var(--indigo)">${ICONS.phone}</span>
        </div>
        <div style="font-family:var(--font-serif);font-weight:700;font-size:15.5px">Điện thoại, Email & Kính ngữ</div>
        <p style="margin:4px 0 0;font-size:12.5px;color:var(--muted)">Phản xạ nhanh 10s/câu từ 166 câu Điện thoại & 53 thẻ Kính ngữ.</p>
      </div>
    </div>

    <div class="card">
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;margin-bottom:10px">
        <h3 style="margin:0;font-family:var(--font-serif);font-size:15.5px">Lịch sử thi thử CBT gần nhất</h3>
        <button class="btn btn-sm" id="dash-export-phone">${ICONS.download} Xuất 35 Key Sentences Anki</button>
      </div>
      ${st.examHistory.length === 0
        ? `<p style="margin:0;font-size:13px;color:var(--muted)">Chưa có bài thi thử CBT nào. Bấm <b>Daily Sprint</b> hoặc <b>Thi thử CBT</b> ở trên để bắt đầu đo band điểm.</p>`
        : `<div style="display:flex;flex-direction:column;gap:6px">
            ${st.examHistory.slice(0, 5).map(h => `
              <div style="display:flex;justify-content:space-between;align-items:center;padding:8px 12px;border-radius:6px;background:var(--bg-subtle);font-size:13px">
                <div><b>${esc(h.mode)}</b> <span style="color:var(--muted);margin-left:8px">${new Date(h.date).toLocaleString('vi-VN')}</span></div>
                <div style="display:flex;gap:6px"><span class="pill pill-indigo">${h.correct}/${h.total}</span><span class="pill pill-matcha">${h.estimatedScore}đ (${h.level})</span></div>
              </div>
            `).join('')}
          </div>`
      }
    </div>
  `;

  container.querySelector('#dash-omni-btn').addEventListener('click', () => openSearch?.());
  container.querySelector('#dash-start-exam').addEventListener('click', () => navigate('exam'));
  container.querySelector('#dash-daily-sprint').addEventListener('click', () => navigate('exam', { autoSprint: true }));
  container.querySelector('#dash-open-srs').addEventListener('click', () => navigate('mistakes', { tab: 'srs' }));
  container.querySelector('#dash-export-anki').addEventListener('click', () => exportMistakesToAnki(store.getState().mistakeBank));
  container.querySelector('#dash-export-phone').addEventListener('click', () => exportPhoneKeySentencesToAnki(data.phone.units));
  container.querySelector('#dash-exam-date').addEventListener('change', e => {
    store.setGoal({ examDate: e.target.value });
    showToast('Đã cập nhật ngày thi mục tiêu.');
    renderDashboard(container, data, navigate, openSearch);
  });
  container.querySelector('#dash-target-score').addEventListener('change', e => {
    store.setGoal({ targetScore: Number(e.target.value) });
    showToast('Đã cập nhật điểm mục tiêu.');
    renderDashboard(container, data, navigate, openSearch);
  });
  container.querySelectorAll('[data-nav]').forEach(el => el.addEventListener('click', () => navigate(el.dataset.nav)));
}
