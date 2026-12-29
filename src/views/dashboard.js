// Modern Crisp Studio Dashboard (v36) — 3 Airy Blocks + Collapsible Analytics Drawer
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
    if (c < 5) return 'rgba(5, 150, 105, 0.28)';
    if (c < 15) return 'rgba(5, 150, 105, 0.60)';
    return 'var(--matcha)';
  };

  const rects = cells.map((cell, idx) => {
    const col = Math.floor(idx / 7);
    const row = idx % 7;
    return `<rect x="${col * (size + gap) + 2}" y="${row * (size + gap) + 2}" width="${size}" height="${size}" rx="2.5" fill="${colorFor(cell.count)}" stroke="var(--border)" stroke-width="0.5"><title>${cell.key}: ${cell.count} hoạt động</title></rect>`;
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
    svg: `<svg viewBox="0 0 270 236" style="width:100%;max-width:250px;height:auto;display:block;margin:0 auto">
      ${rings}${axes}
      <polygon points="${polyPts}" fill="var(--indigo-soft)" stroke="var(--indigo)" stroke-width="1.8"/>
      ${dots}
    </svg>`
  };
}

const WELCOME_DISMISSED = 'bjt_welcome_banner_dismissed_v1';
let welcomeDismissed = false;

function showWelcomeBanner(state) {
  try { if (localStorage.getItem(WELCOME_DISMISSED)) return false; } catch {}
  const hasProgress = state.xp > 0 || state.aiTrialsUsed > 0 || state.placementResult ||
    state.examHistory?.length || state.masteredUnits?.length ||
    [state.dokkaiAnswers, state.questProgress, state.mistakeBank, state.bookmarks,
      state.flaggedQuestions, state.notes].some(entries => Object.keys(entries || {}).length) ||
    [state.activityLog, state.dailyXpLog, state.minigameStats]
      .some(entries => Object.values(entries || {}).some(value => value > 0)) ||
    Object.values(state.pillarStats || {}).some(stats => stats?.total > 0);
  return !welcomeDismissed && !hasProgress;
}

export function renderDashboard(container, data, navigate, openSearch) {
  const st = store.getState();
  const dueSrs = store.getDueSrsItems();
  const heatmap = renderStreakHeatmapSvg(st.activityLog);
  const radar = renderRadarSvg(st.pillarStats);
  const qSum = getQuestSummary();
  const prog = st.questProgress || {};
  const todayXp = store.getTodayXp();
  const dailyGoal = 50;
  const xpPct = Math.min(100, Math.round((todayXp / dailyGoal) * 100));
  const ringR = 29;
  const ringC = Math.round(2 * Math.PI * ringR);
  const ringOffset = Math.round(ringC * (1 - xpPct / 100));

  const targetScore = st.targetScore || 600;
  const daysLeft = st.examDate ? Math.max(0, Math.ceil((new Date(st.examDate).getTime() - Date.now()) / 86400000)) : null;
  const lastSes = st.lastSession;
  const totalAudio = (data.manifest?.datasets || []).reduce((s, b) => s + (b.audio_tracks || 0), 0);

  // Determine clean secondary CTA inside hero card
  const secondaryCta = dueSrs.length > 0
    ? { id: 'srs', label: `Ôn ${dueSrs.length} thẻ đến hạn` }
    : lastSes
      ? { id: 'resume', label: `Học tiếp: ${lastSes.title.length > 26 ? lastSes.title.slice(0, 26) + '…' : lastSes.title}` }
      : { id: 'minigames', label: 'Chơi 4 Mini-game' };

  const SHORT_TITLES = {
    lv01: 'Chào & Danh thiếp',
    lv02: 'Từ đệm & Cảm ơn',
    lv03: 'Phân biệt ウチ・ソト',
    lv04: 'Nhấc máy 5 giây',
    lv05: 'Báo vắng & Gọi lại',
    lv06: 'Hẹn lịch & Sự cố',
    lv07: 'Mở đầu Email',
    lv08: 'Kết thư & Xin lỗi',
    lv09: 'Tiếp khách Thượng tọa',
    lv10: 'Bẫy Ngữ pháp BJT',
    lv11: 'Sắc thái Công sở',
    lv12: 'Tổng hợp J1+'
  };

  const waveHeights = [10, 18, 26, 14, 30, 22, 16, 28, 20, 12, 24, 14];
  const waveSvg = `<svg class="bento-wave-svg" viewBox="0 0 92 34" width="92" height="34" aria-hidden="true">${waveHeights.map((h, i) => `<rect x="${i * 7.6 + 1}" y="${(34 - h) / 2}" width="4" height="${h}" rx="2"/>`).join('')}</svg>`;

  container.innerHTML = `
    ${showWelcomeBanner(st) ? `
      <section class="card dash-welcome" aria-label="Bắt đầu học BJT">
        <strong>Bạn mới bắt đầu luyện BJT?</strong>
        <div class="conversion-actions">
          <button class="btn btn-primary btn-sm" id="dash-welcome-test">${ICONS.target} Làm Test đầu vào 20 phút</button>
          <button class="btn btn-sm" id="dash-welcome-pro">${ICONS.map} Xem lộ trình &amp; Ưu đãi Pro</button>
        </div>
        <button class="btn btn-sm btn-ghost conversion-close" id="dash-welcome-close" aria-label="Ẩn gợi ý">${ICONS.x}</button>
      </section>
    ` : ''}
    <!-- BLOCK 1: Architectural Hero Stage + Telemetry Pod -->
    <section class="dash-hero-modern">
      <div class="dash-hero-left">
        <div class="dash-hero-kicker mono">
          ${getGreeting().toUpperCase()} • CHUỖI ${heatmap.streak} NGÀY${daysLeft !== null ? ` • CÒN ${daysLeft} NGÀY THI` : ''}
        </div>
        <h1 class="dash-hero-title">Màn ${String(qSum.nextLevel.num).padStart(2, '0')}: ${esc(qSum.nextLevel.title)}</h1>
        <p class="dash-hero-sub">${esc(qSum.nextLevel.desc)} — 6 bước tương tác (~3 phút).</p>
        <div class="dash-hero-actions">
          <button class="dash-hero-btn-primary" id="dash-play-quest">
            ${ICONS.zap} Bắt đầu học ngay →
          </button>
          <button class="dash-hero-btn-ghost" id="dash-placement-cta">
            ${ICONS.target} ${st.placementResult ? `Đánh giá: ~${st.placementResult.score}đ (${st.placementResult.band})` : 'Test đầu vào BJT'}
          </button>
          <button class="dash-hero-btn-ghost" id="dash-secondary-cta">
            ${esc(secondaryCta.label)}
          </button>
        </div>
      </div>

      <div class="dash-hero-glass-ring" title="Mục tiêu hôm nay: ${todayXp} / ${dailyGoal} XP">
        <div class="dash-ring-wrap">
          <svg viewBox="0 0 72 72" width="72" height="72">
            <circle cx="36" cy="36" r="${ringR}" fill="none" stroke="var(--hero-ring-track)" stroke-width="5.5"/>
            <circle cx="36" cy="36" r="${ringR}" fill="none" stroke="${todayXp >= dailyGoal ? '#34D399' : 'var(--hero-ring-stroke)'}" stroke-width="5.5"
              stroke-dasharray="${ringC}" stroke-dashoffset="${ringOffset}" stroke-linecap="round" transform="rotate(-90 36 36)"/>
          </svg>
          <div class="dash-ring-center">
            <strong class="mono">${todayXp}</strong>
            <span class="mono">/${dailyGoal}</span>
          </div>
        </div>
        <div class="dash-ring-caption">
          <strong>${todayXp >= dailyGoal ? 'Đạt mục tiêu!' : 'XP hôm nay'}</strong>
          <span class="mono">Tổng ${qSum.xp} XP</span>
          <span class="dash-band-chip mono">${radar.estBand} • ~${radar.estScore}đ</span>
        </div>
      </div>
    </section>

    <!-- BLOCK 2: 3 Visual Bento Cards with Live Mini-Previews -->
    <section class="dash-bento-trio">
      <button class="dash-bento-card" id="bento-minigames">
        <div class="dash-bento-preview tone-ocher">
          <div class="bento-trust-pill mono">
            <span class="bento-trust-dot"></span> TRUST 88%
          </div>
          <svg class="bento-bars-svg" viewBox="0 0 46 28" width="46" height="28" aria-hidden="true">
            <rect x="2" y="14" width="9" height="14" rx="2.5" opacity="0.45"/>
            <rect x="16" y="8" width="9" height="20" rx="2.5" opacity="0.72"/>
            <rect x="30" y="2" width="9" height="26" rx="2.5"/>
          </svg>
        </div>
        <div class="dash-bento-body">
          <strong>7 Game Mô phỏng Pro</strong>
          <span>Đàm phán Tokyo, Biểu đồ SVG, Nói qua Mic &amp; Blitz</span>
        </div>
        <div class="dash-bento-foot">
          <span class="mono">Mở phòng game</span>
          <span class="dash-bento-arrow">→</span>
        </div>
      </button>

      <button class="dash-bento-card" id="bento-aicoach">
        <div class="dash-bento-preview tone-indigo">
          <div class="bento-diff-stack">
            <span class="bento-diff-del">× ご苦労様</span>
            <span class="bento-diff-add">✓ お疲れ様</span>
          </div>
          <span class="bento-score-pill mono">96đ</span>
        </div>
        <div class="dash-bento-body">
          <strong>AI Sửa Email &amp; Phỏng vấn</strong>
          <span>Chấm điểm lịch sự &amp; viết lại chuẩn J1+ tức thì</span>
        </div>
        <div class="dash-bento-foot">
          <span class="mono">Vào AI Coach</span>
          <span class="dash-bento-arrow">→</span>
        </div>
      </button>

      <button class="dash-bento-card" id="bento-shadowing">
        <div class="dash-bento-preview tone-matcha">
          ${waveSvg}
          <span class="bento-wave-pill mono">${totalAudio} TRACKS</span>
        </div>
        <div class="dash-bento-body">
          <strong>Nghe Shadowing</strong>
          <span>Hội thoại &amp; biểu đồ BJT bản xứ có ghi âm đối chiếu</span>
        </div>
        <div class="dash-bento-foot">
          <span class="mono">Mở phòng nghe</span>
          <span class="dash-bento-arrow">→</span>
        </div>
      </button>
    </section>

    <!-- BLOCK 3: Connected 12-Node Skill Milestone Track -->
    <section class="card dash-journey-strip">
      <div class="dash-journey-head">
        <div class="dash-journey-meta">
          <h2 class="dash-journey-title">Lộ trình 12 Màn thực chiến</h2>
          <span class="dash-journey-stats mono">
            ${qSum.cleared}/12 màn • ${qSum.totalStars}/${qSum.maxStars} Sao • Ước lượng <strong>${radar.estBand} (~${radar.estScore}đ)</strong>
          </span>
        </div>
        <button class="btn btn-sm" id="dash-open-map">Xem bản đồ →</button>
      </div>
      <div class="dash-milestone-grid">
        ${QUEST_LEVELS.map(lv => {
          const p = prog[lv.id];
          const isDone = Boolean(p && p.stars > 0);
          const isNext = qSum.nextLevel.id === lv.id;
          const shortLbl = SHORT_TITLES[lv.id] || lv.title;
          return `
            <button class="dash-ms-node ${isDone ? 'done' : ''} ${isNext ? 'next' : ''}" data-lv="${lv.id}" title="Màn ${lv.num}: ${esc(lv.title)}">
              <div class="dash-ms-top">
                <span class="dash-ms-num mono">${String(lv.num).padStart(2, '0')}</span>
                ${isDone
                  ? `<span class="dash-ms-stars">${'★'.repeat(p.stars)}</span>`
                  : isNext
                    ? `<span class="dash-ms-badge mono">TIẾP</span>`
                    : `<span class="dash-ms-dot"></span>`
                }
              </div>
              <span class="dash-ms-title">${esc(shortLbl)}</span>
            </button>
          `;
        }).join('')}
      </div>
    </section>

    <!-- COLLAPSED ANALYTICS DRAWER (Keeps Landing Page Ultra Clean) -->
    <details class="dash-details-drawer">
      <summary class="dash-details-summary">
        <span>Thống kê chi tiết 5 kỹ năng, Lịch sử thi &amp; Cài đặt mục tiêu (${targetScore}đ)</span>
        <span class="dash-details-chev">${ICONS.chevron}</span>
      </summary>
      <div class="dash-details-body">
        <div class="dash-details-grid">
          <div class="card">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px">
              <span class="stat-label">Phân tích 5 kỹ năng BJT</span>
              <span class="pill pill-indigo tabular">${radar.estBand} (~${radar.estScore}đ)</span>
            </div>
            ${radar.svg}

            <div style="display:flex;justify-content:space-between;align-items:center;margin:14px 0 8px;padding-top:12px;border-top:1px solid var(--border)">
              <span class="stat-label">Lịch sử thi thử gần đây</span>
              <button class="btn btn-sm btn-ghost" id="dash-export-anki">${ICONS.download} Xuất thẻ Anki</button>
            </div>
            ${st.examHistory.length === 0
              ? `<p style="margin:0;font-size:13px;color:var(--muted)">Chưa có bài thi nào. Mở mục Thi thử CBT để làm đề từ 3 đến 80 câu.</p>`
              : `<div style="display:flex;flex-direction:column;gap:6px">
                  ${st.examHistory.slice(0, 4).map(h => `
                    <div style="display:flex;justify-content:space-between;align-items:center;padding:8px 10px;border-radius:8px;background:var(--bg-subtle);font-size:12.5px">
                      <div><b>${esc(h.mode)}</b> <span style="color:var(--muted);margin-left:6px">${new Date(h.date).toLocaleDateString('vi-VN')}</span></div>
                      <div style="display:flex;gap:6px"><span class="pill pill-indigo tabular">${h.correct}/${h.total}</span><span class="pill pill-matcha tabular">${h.estimatedScore}đ</span></div>
                    </div>
                  `).join('')}
                </div>`
            }
          </div>

          <div class="card" style="display:flex;flex-direction:column;gap:14px">
            <div>
              <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">
                <span class="stat-label">Ngày thi &amp; Điểm mục tiêu</span>
                <span class="pill pill-matcha">Tự động lưu</span>
              </div>
              <div class="goal-grid">
                <input type="date" id="dash-exam-date" class="search-input" value="${esc(st.examDate || '')}" title="Chọn ngày thi dự kiến">
                <input type="number" id="dash-target-score" class="search-input tabular" min="400" max="800" step="10" value="${targetScore}" title="Điểm BJT mục tiêu (400–800)">
              </div>
            </div>
            <div>
              <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">
                <span class="stat-label">Mật độ học 90 ngày gần nhất</span>
                <span class="pill">${heatmap.streak} ngày liên tiếp</span>
              </div>
              ${heatmap.svg}
            </div>
            <div style="margin-top:auto;padding-top:10px;border-top:1px solid var(--border);display:flex;gap:8px;flex-wrap:wrap">
              <button class="btn btn-sm" id="dash-go-exam">${ICONS.exam} Mở Thi thử CBT</button>
              <button class="btn btn-sm" id="dash-go-manner">${ICONS.building} Tác phong &amp; Tình huống</button>
            </div>
          </div>
        </div>
      </div>
    </details>
  `;

  container.querySelector('#dash-play-quest')?.addEventListener('click', () => {
    navigate('quest', { subMode: 'map', levelId: qSum.nextLevel.id });
  });

  container.querySelector('#dash-secondary-cta')?.addEventListener('click', () => {
    if (secondaryCta.id === 'srs') navigate('mistakes', { tab: 'srs' });
    else if (secondaryCta.id === 'resume' && lastSes) navigate(lastSes.route, lastSes.params || {});
    else navigate('quest', { subMode: 'minigames' });
  });

  container.querySelector('#dash-welcome-test')?.addEventListener('click', () => navigate('placement'));
  container.querySelector('#dash-welcome-pro')?.addEventListener('click', () => navigate('landing'));
  container.querySelector('#dash-welcome-close')?.addEventListener('click', () => {
    welcomeDismissed = true;
    try { localStorage.setItem(WELCOME_DISMISSED, '1'); } catch {}
    container.querySelector('.dash-welcome').remove();
    container.querySelector('#dash-play-quest').focus();
  });
  container.querySelector('#dash-placement-cta')?.addEventListener('click', () => navigate('placement'));
  container.querySelector('#bento-minigames')?.addEventListener('click', () => navigate('quest', { subMode: 'minigames' }));
  container.querySelector('#bento-aicoach')?.addEventListener('click', () => navigate('ai-coach'));
  container.querySelector('#bento-weakspot')?.addEventListener('click', () => navigate('practice', { skill: radar.weakest.skill, limit: 10 }));
  container.querySelector('#bento-shadowing')?.addEventListener('click', () => navigate('listening'));
  container.querySelector('#dash-open-map')?.addEventListener('click', () => navigate('quest', { subMode: 'map' }));
  container.querySelector('#dash-go-exam')?.addEventListener('click', () => navigate('exam'));
  container.querySelector('#dash-go-manner')?.addEventListener('click', () => navigate('knowledge', { tab: 'manner' }));
  container.querySelector('#dash-export-anki')?.addEventListener('click', () => exportMistakesToAnki(store.getState().mistakeBank));

  container.querySelectorAll('[data-lv]').forEach(el => {
    el.addEventListener('click', () => navigate('quest', { subMode: 'map', levelId: el.dataset.lv }));
  });

  container.querySelector('#dash-exam-date')?.addEventListener('change', e => {
    store.setGoal({ examDate: e.target.value });
    showToast('Đã cập nhật ngày thi mục tiêu.');
    renderDashboard(container, data, navigate, openSearch);
  });
  container.querySelector('#dash-target-score')?.addEventListener('change', e => {
    store.setGoal({ targetScore: Number(e.target.value) });
    showToast('Đã cập nhật điểm mục tiêu.');
    renderDashboard(container, data, navigate, openSearch);
  });
}
