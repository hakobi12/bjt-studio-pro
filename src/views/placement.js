// 10-Minute Diagnostic Placement Test (12 Balanced Questions -> Estimated BJT Score, Band, Weakest Skill & 30-Day Roadmap)
import { ICONS } from '../core/icons.js';
import { loadQuizById } from '../core/dataLoader.js';
import { store, setFocusTheater, renderSkeleton } from '../core/store.js';
import { openUpgradeModal } from '../core/paywall.js';
import { reflowJapanese, formatExplanationHtml } from '../core/formatJp.js';

function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function pickRandom(arr, n) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy.slice(0, n);
}

export function renderPlacement(container, data, navigate) {
  let phase = 'intro'; // intro | running | result
  let qs = [];
  let idx = 0;
  let answers = {}; // idx -> chosen 1..4
  let timeLeft = 600; // 10 minutes
  let timerId = null;

  const stopTimer = () => { if (timerId) { clearInterval(timerId); timerId = null; } };
  const fmtTime = (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;

  async function startTest() {
    container.innerHTML = renderSkeleton(3);
    const [q07, q01, q15, q05] = await Promise.all([
      loadQuizById(data.manifest, '07_keigo_1min_quiz'),
      loadQuizById(data.manifest, '01_phone_quiz'),
      loadQuizById(data.manifest, '15_workplace_scenes_quiz'),
      loadQuizById(data.manifest, '05_keigo_drills_quiz')
    ]);
    const keigoPool = [...(q07?.questions || []), ...(q05?.questions || [])].filter(q => q.options?.length >= 3);
    const phonePool = (q01?.questions || []).filter(q => q.options?.length >= 3);
    const scenePool = (q15?.questions || []).filter(q => q.options?.length >= 3);
    const dokkaiPool = (data.dokkai?.allQuestions || []).filter(q => q.options?.length >= 3);

    qs = [
      ...pickRandom(keigoPool, 3).map(q => ({ ...q, diagPillar: 'Kính ngữ Công sở', skill: 'phone' })),
      ...pickRandom(phonePool, 3).map(q => ({ ...q, diagPillar: 'Điện thoại & Email', skill: 'phone' })),
      ...pickRandom(scenePool, 3).map(q => ({ ...q, diagPillar: 'Tác phong & Tình huống', skill: 'listening_mix' })),
      ...pickRandom(dokkaiPool, 3).map(q => ({ ...q, diagPillar: 'Đọc hiểu Thương mại', skill: 'reading' }))
    ];
    answers = {};
    idx = 0;
    timeLeft = 600;
    phase = 'running';
    setFocusTheater(true);
    stopTimer();
    timerId = setInterval(() => {
      timeLeft -= 1;
      const el = container.querySelector('#pl-timer');
      if (el) el.textContent = fmtTime(timeLeft);
      if (timeLeft <= 0) finishTest();
    }, 1000);
    draw();
  }

  function finishTest() {
    stopTimer();
    setFocusTheater(false);
    const stats = {};
    let correct = 0;
    qs.forEach((q, i) => {
      if (!stats[q.diagPillar]) stats[q.diagPillar] = { correct: 0, total: 0, skill: q.skill };
      stats[q.diagPillar].total += 1;
      if (Number(answers[i]) === Number(q.answer)) {
        correct += 1;
        stats[q.diagPillar].correct += 1;
      }
    });
    const accuracy = Math.round((correct / Math.max(1, qs.length)) * 100);
    const score = Math.min(780, Math.round(330 + (correct / Math.max(1, qs.length)) * 420));
    const band = score >= 600 ? 'J1+' : score >= 530 ? 'J1' : score >= 420 ? 'J2' : 'J3';

    let weakestLabel = 'Kính ngữ Công sở';
    let weakestSkill = 'phone';
    let worstRatio = 2;
    for (const [label, s] of Object.entries(stats)) {
      const r = s.total ? s.correct / s.total : 0;
      if (r < worstRatio) {
        worstRatio = r;
        weakestLabel = label;
        weakestSkill = s.skill;
      }
    }

    const result = { score, band, accuracy, correct, total: qs.length, weakestLabel, weakestSkill, stats };
    store.setPlacementResult(result);
    phase = 'result';
    draw(result);
  }

  function draw(resultObj = null) {
    if (phase === 'intro') {
      const prev = store.getState().placementResult;
      container.innerHTML = `
        <div class="card" style="max-width:740px;margin:12px auto;padding:32px">
          <span class="pill pill-indigo" style="margin-bottom:10px">${ICONS.target} CHẨN ĐOÁN NĂNG LỰC BJT</span>
          <h1 class="page-title" style="font-size:28px;margin-bottom:10px">Bài Test Đầu Vào 10 Phút (12 câu chuẩn hóa)</h1>
          <p style="font-size:15px;color:var(--ink-2);margin:0 0 20px;line-height:1.65">
            Đo nhanh năng lực hiện tại qua 4 trụ cột: <strong>Kính ngữ Công sở • Điện thoại • Tác phong tình huống • Đọc hiểu Part 3</strong>. Ngay khi nộp bài, hệ thống ước lượng band điểm <strong>J3 → J1+</strong>, chỉ đúng lỗ hổng mất điểm và lập sẵn <strong>Lộ trình 30 ngày</strong> cho bạn.
          </p>
          ${prev ? `
            <div style="padding:14px 16px;border-radius:12px;background:var(--indigo-soft);border:1px solid var(--indigo-border);margin-bottom:18px;font-size:14px">
              Kết quả gần nhất: <strong>~${prev.score}đ (${prev.band})</strong> • Đúng ${prev.correct || 0}/${prev.total || 12} câu • Nên ưu tiên: <strong>${esc(prev.weakestLabel)}</strong>
            </div>
          ` : ''}
          <div style="display:flex;gap:10px;flex-wrap:wrap">
            <button class="btn btn-primary" id="pl-start-btn" style="padding:11px 22px;font-size:15px">${ICONS.zap} Bắt đầu Test 10 phút →</button>
            <button class="btn" id="pl-back-home">Quay lại trang Hôm nay</button>
          </div>
        </div>
      `;
      container.querySelector('#pl-start-btn')?.addEventListener('click', startTest);
      container.querySelector('#pl-back-home')?.addEventListener('click', () => navigate?.('dashboard'));
      return;
    }

    if (phase === 'running') {
      const q = qs[idx];
      const pct = Math.round(((idx + 1) / qs.length) * 100);
      const picked = answers[idx];
      container.innerHTML = `
        <div class="mg-arena-shell">
          <div class="mg-hud-bar">
            <button class="btn btn-sm" id="pl-abort">${ICONS.x} Thoát</button>
            <div class="mg-hud-metrics">
              <div class="mg-metric-pill tone-indigo">
                <span class="mg-metric-lbl">CÂU HỎI</span>
                <strong class="mg-metric-val tabular">${idx + 1} / ${qs.length}</strong>
              </div>
              <div class="mg-metric-pill">
                <span class="mg-metric-lbl">THỜI GIAN</span>
                <strong class="mg-metric-val tabular" id="pl-timer">${fmtTime(timeLeft)}</strong>
              </div>
            </div>
            <span class="pill pill-indigo">${esc(q.diagPillar)}</span>
          </div>

          <div class="card mg-stage-card">
            <div class="mg-liquid-bar"><div class="mg-liquid-fill" style="width:${pct}%"></div></div>
            ${q.passage ? `<div class="jp-prompt" style="margin-bottom:14px">${esc(reflowJapanese(q.passage))}</div>` : ''}
            <div class="jp-text" style="font-size:18px;font-weight:700;line-height:1.65;margin-bottom:16px;color:var(--ink)">${esc(reflowJapanese(q.question))}</div>
            <div class="option-list">
              ${q.options.map((opt, oi) => {
                const n = oi + 1;
                return `
                  <button class="option-btn ${picked === n ? 'selected' : ''}" data-pl-opt="${n}">
                    <span class="option-num">${n}</span>
                    <span class="jp-text">${esc(opt)}</span>
                  </button>
                `;
              }).join('')}
            </div>
            <div style="display:flex;justify-content:space-between;margin-top:20px;gap:10px">
              <button class="btn" id="pl-prev" ${idx === 0 ? 'disabled' : ''}>← Câu trước</button>
              <button class="btn btn-primary" id="pl-next">${idx + 1 >= qs.length ? 'Nộp bài &amp; Xem kết quả →' : 'Câu tiếp theo →'}</button>
            </div>
          </div>
        </div>
      `;
      container.querySelector('#pl-abort')?.addEventListener('click', () => { stopTimer(); setFocusTheater(false); phase = 'intro'; draw(); });
      container.querySelectorAll('[data-pl-opt]').forEach(btn => {
        btn.addEventListener('click', () => { answers[idx] = Number(btn.dataset.plOpt); draw(); });
      });
      container.querySelector('#pl-prev')?.addEventListener('click', () => { if (idx > 0) { idx--; draw(); } });
      container.querySelector('#pl-next')?.addEventListener('click', () => {
        if (idx + 1 >= qs.length) finishTest();
        else { idx++; draw(); }
      });
      return;
    }

    // Result Screen + 30-Day Personalized Roadmap
    const res = resultObj || store.getState().placementResult;
    const isPro = store.isPro();
    const targetNext = res.score >= 600 ? 'J1+ (680–750đ)' : res.score >= 530 ? 'J1+ (600đ+)' : 'J1 (530đ)';
    container.innerHTML = `
      <div class="card" style="max-width:860px;margin:0 auto;padding:28px">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:16px;flex-wrap:wrap;margin-bottom:20px">
          <div>
            <span class="pill pill-matcha" style="margin-bottom:8px">KẾT QUẢ CHẨN ĐOÁN NĂNG LỰC</span>
            <h1 class="page-title" style="font-size:28px">Bạn đang ở khoảng ~${res.score}đ (${res.band})</h1>
            <p style="margin:6px 0 0;font-size:15px;color:var(--ink-2)">
              Đúng <strong>${res.correct}/${res.total} câu (${res.accuracy}%)</strong> • Điểm yếu lớn nhất: <strong style="color:var(--vermilion)">${esc(res.weakestLabel)}</strong>
            </p>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap">
            ${!isPro ? `<button class="btn btn-primary" id="pl-upgrade-pro">${ICONS.crown} Mở khóa Lộ trình Pro 30 ngày</button>` : `<button class="btn btn-primary" id="pl-go-weak">Vá ngay ${esc(res.weakestLabel)} →</button>`}
            <button class="btn" id="pl-retake">Làm lại test</button>
          </div>
        </div>

        <div class="grid-2" style="margin-bottom:20px">
          <div class="card" style="background:var(--bg-subtle)">
            <div class="stat-label" style="margin-bottom:10px">Điểm theo 4 trụ cột BJT</div>
            <div style="display:flex;flex-direction:column;gap:10px">
              ${Object.entries(res.stats || {}).map(([name, s]) => {
                const pct = s.total ? Math.round((s.correct / s.total) * 100) : 0;
                return `
                  <div>
                    <div style="display:flex;justify-content:space-between;font-size:13.5px;margin-bottom:4px">
                      <strong>${esc(name)}</strong>
                      <span class="tabular">${s.correct}/${s.total} (${pct}%)</span>
                    </div>
                    <div class="progress-bar"><div class="progress-fill" style="width:${pct}%;background:${pct < 50 ? 'var(--vermilion)' : 'var(--indigo)'}"></div></div>
                  </div>
                `;
              }).join('')}
            </div>
          </div>

          <div class="card" style="background:var(--bg-subtle)">
            <div class="stat-label" style="margin-bottom:10px">Lộ trình 30 ngày lên ${targetNext}</div>
            <div style="display:flex;flex-direction:column;gap:8px;font-size:14px">
              <div><strong>Tuần 1 (Ưu tiên):</strong> Vá dứt điểm <em>${esc(res.weakestLabel)}</em> + Màn 1–3.</div>
              <div><strong>Tuần 2:</strong> Chinh phục 496 mẫu đối chiếu Kính ngữ &amp; 45 Tình huống công sở.</div>
              <div><strong>Tuần 3:</strong> Luyện 3 Game Mô phỏng Flagship &amp; AI Sửa Email J1+.</div>
              <div><strong>Tuần 4:</strong> Giải trọn bộ Thi thử CBT 80 câu bấm giờ &amp; ôn Sổ tay SRS.</div>
            </div>
          </div>
        </div>

        <details class="dash-details-drawer">
          <summary class="dash-details-summary">
            <span>Xem đáp án &amp; giải thích tiếng Việt chi tiết cho 12 câu vừa làm</span>
            <span class="dash-details-chev">${ICONS.chevron}</span>
          </summary>
          <div style="padding:14px 18px;display:flex;flex-direction:column;gap:12px">
            ${qs.map((q, i) => {
              const ok = Number(answers[i]) === Number(q.answer);
              return `
                <div style="padding:12px;border-radius:10px;border:1px solid var(--border);background:var(--surface)">
                  <div style="display:flex;gap:8px;align-items:center;margin-bottom:6px">
                    <span class="pill ${ok ? 'pill-matcha' : 'pill-vermilion'}">Câu ${i + 1}: ${ok ? 'Đúng' : 'Sai'}</span>
                    <span class="pill">${esc(q.diagPillar)}</span>
                  </div>
                  <div class="jp-text" style="font-weight:600;margin-bottom:6px">${esc(reflowJapanese(q.question))}</div>
                  <div class="explanation-box" style="margin:0">
                    <strong>Đáp án chuẩn ${q.answer}: ${esc(q.answer_text)}</strong>
                    ${formatExplanationHtml(q.explanation || '')}
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        </details>
      </div>
    `;

    container.querySelector('#pl-upgrade-pro')?.addEventListener('click', () => openUpgradeModal(`Lộ trình 30 ngày từ ${res.band} (~${res.score}đ) lên ${targetNext}`));
    container.querySelector('#pl-go-weak')?.addEventListener('click', () => navigate?.('practice', { skill: res.weakestSkill, limit: 10 }));
    container.querySelector('#pl-retake')?.addEventListener('click', startTest);
  }

  draw();
  return () => { stopTimer(); setFocusTheater(false); };
}
