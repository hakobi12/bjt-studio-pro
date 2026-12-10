// Pro Executive Japanese Dashboard — Indigo Editorial Hero + 4-Step Daily Study Path + Radar & Streak
import { ICONS } from '../core/icons.js';
import { store, showToast } from '../core/store.js';
import { exportMistakesToAnki } from '../core/ankiExport.js';

function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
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
    return `<rect x="${col * (size + gap) + 2}" y="${row * (size + gap) + 2}" width="${size}" height="${size}" rx="2.5" fill="${colorFor(cell.count)}" stroke="var(--border)" stroke-width="0.6"><title>${cell.key}: ${cell.count}</title></rect>`;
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
  const cx = 130, cy = 118, rMax = 74;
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
    return `<circle cx="${x}" cy="${y}" r="3.4" fill="var(--indigo)"/>`;
  }).join('');

  return {
    estScore,
    estBand,
    svg: `<svg viewBox="0 0 260 236" style="width:100%;max-width:250px;height:auto;display:block;margin:0 auto">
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
  const daysLeft = st.examDate ? Math.max(0, Math.ceil((new Date(st.examDate).getTime() - Date.now()) / 86400000)) : null;

  container.innerHTML = `
    <!-- Signature Indigo Editorial Hero Banner -->
    <section class="hero-banner">
      <div style="position:relative;z-index:2;max-width:600px">
        <div class="hero-kicker">
          <span>BJT STUDIO PRO</span>
          <span>•</span>
          <span>目標 ${st.targetScore || 600}点 (${(st.targetScore || 600) >= 600 ? 'J1+' : 'J1'})</span>
          ${daysLeft !== null ? `<span>•</span><span>試験まであと ${daysLeft}日</span>` : ''}
        </div>
        <h1 class="hero-title">ビジネス日本語能力テスト 総合対策</h1>
        <p class="hero-sub">
          全${totalBooks}冊の専門教材・音声${totalAudio}トラック・実践演習400問を一元管理。毎日の4ステップでJ1・J1+スコアへ。
        </p>
      </div>
      <div class="hero-actions">
        <button class="btn hero-btn-light" id="dash-start-exam">${ICONS.exam} 模擬試験を始める</button>
        <button class="btn hero-btn-outline" id="dash-omni-btn">${ICONS.search} 教材横断検索</button>
      </div>
    </section>

    <!-- 4 Crisp KPI Strip -->
    <div class="grid-4" style="margin-bottom:22px">
      <div class="stat-card">
        <div class="stat-label">予測スコア</div>
        <div class="stat-value">${radar.estScore} <span style="font-size:13px;color:var(--matcha)">${radar.estBand}</span></div>
        <div class="stat-sub">目標 ${st.targetScore || 600} / 800点</div>
      </div>
      <div class="stat-card">
        <div class="stat-label">本日の復習</div>
        <div class="stat-value" style="color:${dueSrs.length ? 'var(--vermilion)' : 'var(--matcha)'}">${dueSrs.length}問</div>
        <div class="stat-sub">${dueSrs.length ? '間違えた問題を再確認' : '復習完了'}</div>
      </div>
      <div class="stat-card">
        <div class="stat-label">累計解答数</div>
        <div class="stat-value">${answeredTotal}問</div>
        <div class="stat-sub">全400問の演習バンク</div>
      </div>
      <div class="stat-card">
        <div class="stat-label">連続学習</div>
        <div class="stat-value" style="color:var(--matcha)">${heatmap.streak}日</div>
        <div class="stat-sub">直近90日記録中</div>
      </div>
    </div>

    <!-- Main 2-Column Executive Workspace -->
    <div class="split-pane" style="grid-template-columns:minmax(0,1.2fr) minmax(0,0.9fr);margin-bottom:22px">
      <!-- Left: Clear 4-Step Daily Study Path -->
      <div>
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px">
          <h2 style="margin:0;font-family:var(--font-serif);font-size:17px">本日の学習ステップ</h2>
          <button class="btn btn-sm btn-ghost" data-nav="references">全15冊の教材を見る →</button>
        </div>

        <div style="display:flex;flex-direction:column;gap:10px">
          <button class="step-card" id="step-review">
            <span class="step-num" style="${dueSrs.length ? 'background:var(--vermilion-soft);color:var(--vermilion);border-color:var(--vermilion-border)' : ''}">1</span>
            <div style="flex:1;min-width:0">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:8px">
                <strong style="font-size:14.5px">弱点復習（間違えた問題）</strong>
                <span class="pill ${dueSrs.length ? 'pill-vermilion' : 'pill-matcha'}">${dueSrs.length}問</span>
              </div>
              <div style="font-size:12.5px;color:var(--muted);margin-top:2px">間違えた問題とブックマークを復習し、記憶を定着させます。</div>
            </div>
          </button>

          <button class="step-card" data-nav="practice">
            <span class="step-num">2</span>
            <div style="flex:1;min-width:0">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:8px">
                <strong style="font-size:14.5px">問題演習（3問〜自由に選択）</strong>
                <span class="pill pill-indigo">400問</span>
              </div>
              <div style="font-size:12.5px;color:var(--muted);margin-top:2px">読解・電話応対・体験テスト・公式模擬から好きな問題数で演習。</div>
            </div>
          </button>

          <button class="step-card" data-nav="listening">
            <span class="step-num">3</span>
            <div style="flex:1;min-width:0">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:8px">
                <strong style="font-size:14.5px">聴解・シャドーイング</strong>
                <span class="pill pill-indigo">${totalAudio}音声</span>
              </div>
              <div style="font-size:12.5px;color:var(--muted);margin-top:2px">A-Bリピート・3段階スクリプト・録音比較で聴解力を強化。</div>
            </div>
          </button>

          <button class="step-card" id="step-sprint">
            <span class="step-num">4</span>
            <div style="flex:1;min-width:0">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:8px">
                <strong style="font-size:14.5px">CBT模擬試験・スピード演習</strong>
                <span class="pill pill-ocher">時間計測</span>
              </div>
              <div style="font-size:12.5px;color:var(--muted);margin-top:2px">本番形式のタイマーと消去線機能で実践感覚を養います。</div>
            </div>
          </button>
        </div>

        <!-- Recent CBT Exam History -->
        <div class="card" style="margin-top:16px">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px">
            <span class="stat-label">直近の模擬試験履歴</span>
            <button class="btn btn-sm btn-ghost" id="dash-export-anki">${ICONS.download} Anki CSV</button>
          </div>
          ${st.examHistory.length === 0
            ? `<p style="margin:0;font-size:13px;color:var(--muted)">まだ模擬試験の記録がありません。ステップ4から3問〜80問で始められます。</p>`
            : `<div style="display:flex;flex-direction:column;gap:6px">
                ${st.examHistory.slice(0, 4).map(h => `
                  <div style="display:flex;justify-content:space-between;align-items:center;padding:8px 10px;border-radius:6px;background:var(--bg-subtle);font-size:12.5px">
                    <div><b>${esc(h.mode)}</b> <span style="color:var(--muted);margin-left:6px">${new Date(h.date).toLocaleDateString('ja-JP')}</span></div>
                    <div style="display:flex;gap:6px"><span class="pill pill-indigo">${h.correct}/${h.total}</span><span class="pill pill-matcha">${h.estimatedScore}点 (${h.level})</span></div>
                  </div>
                `).join('')}
              </div>`
          }
        </div>
      </div>

      <!-- Right: Analytics Panel (5-Pillar Radar + 90-Day Heatmap + Goal Settings) -->
      <div style="display:flex;flex-direction:column;gap:14px">
        <div class="card">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px">
            <span class="stat-label">5分野スキル分析</span>
            <span class="pill pill-indigo">${radar.estBand} (約${radar.estScore}点)</span>
          </div>
          ${radar.svg}
        </div>

        <div class="card">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">
            <span class="stat-label">試験日・目標スコア設定</span>
            <span class="pill pill-matcha">90日記録</span>
          </div>
          <div style="display:flex;gap:8px;align-items:center;margin-bottom:10px">
            <input type="date" id="dash-exam-date" class="search-input" value="${esc(st.examDate || '')}" style="flex:1;padding:6px 8px;font-size:12.5px">
            <input type="number" id="dash-target-score" class="search-input tabular" min="400" max="800" step="10" value="${st.targetScore || 600}" style="width:82px;flex:0 0 82px;padding:6px 8px;font-size:12.5px" title="目標スコア">
          </div>
          ${heatmap.svg}
        </div>
      </div>
    </div>
  `;

  container.querySelector('#dash-omni-btn').addEventListener('click', () => openSearch?.(''));
  container.querySelector('#dash-start-exam').addEventListener('click', () => navigate('exam'));
  container.querySelector('#step-review').addEventListener('click', () => navigate('mistakes', { tab: 'srs' }));
  container.querySelector('#step-sprint').addEventListener('click', () => navigate('exam'));
  container.querySelector('#dash-export-anki').addEventListener('click', () => exportMistakesToAnki(store.getState().mistakeBank));
  container.querySelector('#dash-exam-date').addEventListener('change', e => {
    store.setGoal({ examDate: e.target.value });
    showToast('試験日を更新しました。');
    renderDashboard(container, data, navigate, openSearch);
  });
  container.querySelector('#dash-target-score').addEventListener('change', e => {
    store.setGoal({ targetScore: Number(e.target.value) });
    showToast('目標スコアを更新しました。');
    renderDashboard(container, data, navigate, openSearch);
  });
  container.querySelectorAll('[data-nav]').forEach(el => el.addEventListener('click', () => navigate(el.dataset.nav)));
}
