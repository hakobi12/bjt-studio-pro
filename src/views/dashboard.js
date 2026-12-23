// Vietnamese-First Dashboard — Compact Action Header + 4-Step Daily Path + Radar & Goal Settings
import { ICONS } from '../core/icons.js';
import { store, showToast } from '../core/store.js';
import { exportMistakesToAnki } from '../core/ankiExport.js';
import { QUEST_LEVELS, getQuestSummary } from './quest.js';

function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function getGreeting() {
  const h = new Date().getHours();
  if (h < 12) return 'Chào buổi sáng';
  if (h < 18) return 'Chào buổi chiều';
  return 'Chào buổi tối';
}

function renderStreakHeatmapSvg(activityLog = {}) {
  const days = 91;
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
    if (c < 15) return 'rgba(45, 106, 79, 0.65)';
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
    { key: 'choukai', label: 'Nghe hiểu', skill: 'listening_mix' },
    { key: 'choudokkai', label: 'Nghe-Đọc', skill: 'listening_mix' },
    { key: 'dokkai', label: 'Đọc hiểu', skill: 'reading' },
    { key: 'keigo', label: 'Kính ngữ', skill: 'reading' },
    { key: 'phone_mail', label: 'Điện thoại', skill: 'phone' }
  ];
  const cx = 135, cy = 118, rMax = 72;
  const scores = pillars.map(p => {
    const s = pillarStats[p.key] || { correct: 0, total: 0 };
    return s.total > 0 ? Math.max(0.15, s.correct / s.total) : 0.25;
  });

  // Identify weakest skill for smart CTA
  let weakestIdx = 0;
  for (let i = 1; i < scores.length; i++) {
    if (scores[i] < scores[weakestIdx]) weakestIdx = i;
  }
  const weakest = pillars[weakestIdx];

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
    const [lx, ly] = pt(i, 1.26);
    return `<line x1="${cx}" y1="${cy}" x2="${x}" y2="${y}" stroke="var(--border)" stroke-width="0.8"/>
            <text x="${lx}" y="${ly}" text-anchor="middle" dominant-baseline="middle" fill="var(--ink-2)" font-size="10.5" font-weight="600">${p.label}</text>`;
  }).join('');

  const polyPts = scores.map((val, i) => pt(i, val).join(',')).join(' ');
  const dots = scores.map((val, i) => {
    const [x, y] = pt(i, val);
    return `<circle cx="${x}" cy="${y}" r="3.4" fill="var(--indigo)"/>`;
  }).join('');

  return {
    estScore,
    estBand,
    weakest,
    svg: `<svg viewBox="0 0 270 236" style="width:100%;max-width:260px;height:auto;display:block;margin:0 auto">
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
  const answeredTotal = Object.keys(st.dokkaiAnswers).length;
  const targetScore = st.targetScore || 600;
  const targetBand = targetScore >= 600 ? 'J1+' : targetScore >= 530 ? 'J1' : 'J2';
  const daysLeft = st.examDate ? Math.max(0, Math.ceil((new Date(st.examDate).getTime() - Date.now()) / 86400000)) : null;

  const lastSes = st.lastSession;
  const relTime = (ts) => {
    if (!ts) return '';
    const mins = Math.max(0, Math.floor((Date.now() - ts) / 60000));
    if (mins < 2) return 'Vừa học';
    if (mins < 60) return `${mins} phút trước`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return `${hrs} giờ trước`;
    return `${Math.floor(hrs / 24)} ngày trước`;
  };

  container.innerHTML = `
    <!-- Compact Vietnamese Action Header -->
    <section class="dash-header">
      <div style="min-width:0">
        <h1 class="dash-header-title">${getGreeting()} — Lộ trình BJT ${targetBand}</h1>
        <div class="dash-header-meta">
          <span class="pill pill-indigo">Mục tiêu ${targetScore} / 800 điểm</span>
          ${daysLeft !== null
            ? `<span class="pill pill-vermilion">Còn ${daysLeft} ngày đến kỳ thi</span>`
            : `<span>Chưa đặt ngày thi (chọn ở góc phải bên dưới)</span>`}
        </div>
      </div>
      <div class="dash-header-actions">
        ${dueSrs.length > 0
          ? `<button class="btn btn-vermilion" id="dash-smart-cta">${ICONS.mistake} Ôn ${dueSrs.length} câu đến hạn</button>`
          : `<button class="btn btn-primary" id="dash-smart-cta">${ICONS.check} Luyện nhanh 10 câu (${esc(radar.weakest.label)})</button>`
        }
        <button class="btn" id="dash-start-exam">${ICONS.exam} Thi thử CBT</button>
      </div>
    </section>

    ${lastSes ? `
      <div class="card resume-session-card" id="dash-resume-btn" style="margin-bottom:16px;padding:12px 16px;display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;cursor:pointer;border-left:4px solid var(--indigo)">
        <div style="min-width:0">
          <div style="display:flex;align-items:center;gap:8px;margin-bottom:2px;flex-wrap:wrap">
            <span class="pill pill-indigo">Tiếp tục đúng chỗ đang học dở</span>
            <span style="font-size:12px;color:var(--muted)">${esc(lastSes.subtitle)} • ${relTime(lastSes.updatedAt)}</span>
          </div>
          <div style="font-weight:700;font-size:15px;color:var(--ink)">${esc(lastSes.title)}</div>
        </div>
        <button class="btn btn-primary btn-sm" type="button">Tiếp tục học →</button>
      </div>
    ` : ''}

    <!-- 4 Crisp KPI Cards -->
    <div class="grid-4" style="margin-bottom:20px">
      <div class="stat-card">
        <div class="stat-label">Điểm dự đoán</div>
        <div class="stat-value">${radar.estScore} <span style="font-size:13px;color:var(--matcha)">${radar.estBand}</span></div>
        <div class="stat-sub">Mục tiêu ${targetScore} điểm</div>
      </div>
      <div class="stat-card">
        <div class="stat-label">Cần ôn hôm nay</div>
        <div class="stat-value" style="color:${dueSrs.length ? 'var(--vermilion)' : 'var(--matcha)'}">${dueSrs.length} câu</div>
        <div class="stat-sub">${dueSrs.length ? 'Câu sai & đã đánh dấu' : 'Đã ôn xong hôm nay'}</div>
      </div>
      <div class="stat-card">
        <div class="stat-label">Đã luyện tập</div>
        <div class="stat-value">${answeredTotal} câu</div>
        <div class="stat-sub">Kho 400+ câu hỏi BJT</div>
      </div>
      <div class="stat-card">
        <div class="stat-label">Chuỗi học liên tiếp</div>
        <div class="stat-value" style="color:var(--matcha)">${heatmap.streak} ngày</div>
        <div class="stat-sub">Theo dõi 90 ngày gần nhất</div>
      </div>
    </div>

    <!-- Interactive 12-Level 3-Minute Micro-Lesson Map Strip + Minimalist +50 XP Daily Ring -->
    ${(() => {
      const qSum = getQuestSummary();
      const prog = st.questProgress || {};
      const todayXp = store.getTodayXp();
      const dailyGoal = 50;
      const xpPct = Math.min(100, Math.round((todayXp / dailyGoal) * 100));
      const ringR = 20;
      const ringC = Math.round(2 * Math.PI * ringR);
      const ringOffset = Math.round(ringC * (1 - xpPct / 100));
      return `
        <div class="card dash-quest-card" style="margin-bottom:18px;padding:16px">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:12px">
            <div style="display:flex;align-items:center;gap:14px;min-width:0">
              <div class="daily-xp-ring" title="Mục tiêu tối giản hôm nay: ${todayXp} / ${dailyGoal} XP">
                <svg viewBox="0 0 48 48" width="48" height="48">
                  <circle cx="24" cy="24" r="${ringR}" fill="none" stroke="var(--border)" stroke-width="4"/>
                  <circle cx="24" cy="24" r="${ringR}" fill="none" stroke="${todayXp >= dailyGoal ? 'var(--matcha)' : 'var(--indigo)'}" stroke-width="4"
                    stroke-dasharray="${ringC}" stroke-dashoffset="${ringOffset}" stroke-linecap="round" transform="rotate(-90 24 24)"/>
                </svg>
                <span class="daily-xp-ring-val tabular">${Math.min(todayXp, 999)}</span>
              </div>
              <div style="min-width:0">
                <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:4px">
                  <span class="pill ${todayXp >= dailyGoal ? 'pill-matcha' : 'pill-indigo'}">Hôm nay: ${todayXp}/${dailyGoal} XP</span>
                  <span class="pill pill-ocher tabular">${ICONS.zap} Tổng ${qSum.xp} XP</span>
                  <span class="pill pill-matcha tabular">${qSum.totalStars}/${qSum.maxStars} Sao</span>
                </div>
                <div style="font-weight:700;font-size:15.5px;color:var(--ink)">
                  Màn tiếp theo: Màn ${qSum.nextLevel.num} — ${esc(qSum.nextLevel.title)}
                </div>
                <div style="font-size:12.5px;color:var(--muted)">${esc(qSum.nextLevel.desc)}</div>
              </div>
            </div>
            <div style="display:flex;gap:8px;flex-wrap:wrap">
              <button class="btn btn-sm" id="dash-open-minigames">${ICONS.zap} 4 Mini-game</button>
              <button class="btn btn-sm" id="dash-open-map">Xem đủ 12 màn</button>
              <button class="btn btn-primary btn-sm" id="dash-play-quest">${ICONS.zap} Bắt đầu Màn ${qSum.nextLevel.num} →</button>
            </div>
          </div>
          <div class="dash-quest-dots">
            ${QUEST_LEVELS.map(lv => {
              const p = prog[lv.id];
              const isDone = Boolean(p && p.stars > 0);
              const isNext = qSum.nextLevel.id === lv.id;
              return `
                <button class="dash-lv-dot ${isDone ? 'done' : ''} ${isNext ? 'next' : ''}" data-lv="${lv.id}" title="Màn ${lv.num}: ${esc(lv.title)}">
                  <span class="tabular">${lv.num}</span>
                  ${isDone ? `<small>${'★'.repeat(p.stars)}</small>` : `<small>${isNext ? 'Tiếp' : ''}</small>`}
                </button>
              `;
            }).join('')}
          </div>
        </div>
      `;
    })()}

    <!-- Main 2-Column Workspace -->
    <div class="split-pane" style="grid-template-columns:minmax(0,1.2fr) minmax(0,0.9fr);margin-bottom:22px">
      <!-- Left: 4-Step Daily Study Path + Exam History -->
      <div>
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px">
          <h2 style="margin:0;font-family:var(--font-serif);font-size:17px">Bàn học hôm nay</h2>
          <button class="btn btn-sm btn-ghost" data-nav="references">Tra cứu sách gốc (${totalBooks}) →</button>
        </div>

        <div style="display:flex;flex-direction:column;gap:10px">
          <button class="step-card" id="step-review">
            <span class="step-num" style="${dueSrs.length ? 'background:var(--vermilion-soft);color:var(--vermilion);border-color:var(--vermilion-border)' : ''}">1</span>
            <div style="flex:1;min-width:0">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:8px">
                <strong style="font-size:14.5px">Sổ tay của tôi (Ôn câu sai & Đã lưu)</strong>
                <span class="pill ${dueSrs.length ? 'pill-vermilion' : 'pill-matcha'}">${dueSrs.length} đến hạn</span>
              </div>
              <div style="font-size:12.5px;color:var(--muted);margin-top:2px">Ôn nhanh các câu từng nhầm và mẫu câu đã đánh dấu để nhớ sâu.</div>
            </div>
          </button>

          <button class="step-card" data-nav="knowledge">
            <span class="step-num">2</span>
            <div style="flex:1;min-width:0">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:8px">
                <strong style="font-size:14.5px">Kiến thức Thực chiến & Mini-Game</strong>
                <span class="pill pill-indigo">Trực quan</span>
              </div>
              <div style="font-size:12.5px;color:var(--muted);margin-top:2px">Thẻ Kính ngữ × Sai / ◎ Chuẩn, Game bắt lỗi, Khung Chat Điện thoại & Lắp ráp Email.</div>
            </div>
          </button>

          <button class="step-card" data-nav="practice">
            <span class="step-num">3</span>
            <div style="flex:1;min-width:0">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:8px">
                <strong style="font-size:14.5px">Luyện đề &amp; Nghe biểu đồ</strong>
                <span class="pill pill-indigo">527 câu • ${totalAudio} audio</span>
              </div>
              <div style="font-size:12.5px;color:var(--muted);margin-top:2px">Luyện theo lượt ngắn 10 câu (Đọc hiểu, Nghe biểu đồ, Điện thoại) và Shadowing.</div>
            </div>
          </button>

          <button class="step-card" id="step-sprint">
            <span class="step-num">4</span>
            <div style="flex:1;min-width:0">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:8px">
                <strong style="font-size:14.5px">Thi thử CBT bấm giờ</strong>
                <span class="pill pill-ocher">Mô phỏng thi thật</span>
              </div>
              <div style="font-size:12.5px;color:var(--muted);margin-top:2px">Làm đề tính giờ, chuột phải gạch đáp án sai và đánh dấu câu phân vân.</div>
            </div>
          </button>
        </div>

        <!-- Recent Exam History -->
        <div class="card" style="margin-top:16px">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px">
            <span class="stat-label">Lịch sử thi thử gần đây</span>
            <button class="btn btn-sm btn-ghost" id="dash-export-anki">${ICONS.download} Xuất thẻ Anki</button>
          </div>
          ${st.examHistory.length === 0
            ? `<p style="margin:0;font-size:13px;color:var(--muted)">Chưa có bài thi nào. Chọn Bước 4 để làm thử từ 3 đến 80 câu.</p>`
            : `<div style="display:flex;flex-direction:column;gap:6px">
                ${st.examHistory.slice(0, 4).map(h => `
                  <div style="display:flex;justify-content:space-between;align-items:center;padding:8px 10px;border-radius:6px;background:var(--bg-subtle);font-size:12.5px">
                    <div><b>${esc(h.mode)}</b> <span style="color:var(--muted);margin-left:6px">${new Date(h.date).toLocaleDateString('vi-VN')}</span></div>
                    <div style="display:flex;gap:6px"><span class="pill pill-indigo">${h.correct}/${h.total}</span><span class="pill pill-matcha">${h.estimatedScore}đ (${h.level})</span></div>
                  </div>
                `).join('')}
              </div>`
          }
        </div>
      </div>

      <!-- Right: 5-Pillar Radar + Goal Settings & 90-Day Heatmap -->
      <div style="display:flex;flex-direction:column;gap:14px">
        <div class="card">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px">
            <span class="stat-label">Phân tích 5 kỹ năng BJT</span>
            <span class="pill pill-indigo">${radar.estBand} (~${radar.estScore}đ)</span>
          </div>
          ${radar.svg}
        </div>

        <div class="card">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">
            <span class="stat-label">Ngày thi & Điểm mục tiêu</span>
            <span class="pill pill-matcha">90 ngày</span>
          </div>
          <div class="goal-grid">
            <input type="date" id="dash-exam-date" class="search-input" value="${esc(st.examDate || '')}" title="Chọn ngày thi dự kiến">
            <input type="number" id="dash-target-score" class="search-input tabular" min="400" max="800" step="10" value="${targetScore}" title="Điểm BJT mục tiêu (400–800)">
          </div>
          ${heatmap.svg}
        </div>
      </div>
    </div>
  `;

  container.querySelector('#dash-resume-btn')?.addEventListener('click', () => {
    if (lastSes) navigate(lastSes.route, lastSes.params || {});
  });
  container.querySelector('#dash-smart-cta').addEventListener('click', () => {
    if (dueSrs.length > 0) {
      navigate('mistakes', { tab: 'srs' });
    } else {
      navigate('practice', { skill: radar.weakest.skill, limit: 10 });
    }
  });
  container.querySelector('#dash-start-exam').addEventListener('click', () => navigate('exam'));
  container.querySelector('#step-review').addEventListener('click', () => navigate('mistakes', { tab: 'srs' }));
  container.querySelector('#step-sprint').addEventListener('click', () => navigate('exam'));
  container.querySelector('#dash-export-anki').addEventListener('click', () => exportMistakesToAnki(store.getState().mistakeBank));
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
  container.querySelector('#dash-open-minigames')?.addEventListener('click', () => navigate('knowledge', { tab: 'quest', subMode: 'minigames' }));
  container.querySelector('#dash-open-map')?.addEventListener('click', () => navigate('knowledge', { tab: 'quest' }));
  container.querySelector('#dash-play-quest')?.addEventListener('click', () => navigate('knowledge', { tab: 'quest', levelId: getQuestSummary().nextLevel.id }));
  container.querySelectorAll('[data-lv]').forEach(el => el.addEventListener('click', () => navigate('knowledge', { tab: 'quest', levelId: el.dataset.lv })));
  container.querySelectorAll('[data-kn]').forEach(el => el.addEventListener('click', () => navigate('knowledge', { tab: el.dataset.kn })));
  container.querySelectorAll('[data-nav]').forEach(el => el.addEventListener('click', () => navigate(el.dataset.nav)));
}
