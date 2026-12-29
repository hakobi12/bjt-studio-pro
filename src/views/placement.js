// Calibrated BJT Diagnostic Placement Test
// Mode 1 (Default): 20 min / 20 Qs — All 5 Pillars incl. real Audio & Charts (±25 pts accuracy)
// Mode 2 (Quick):    8 min / 12 Qs — Text-only when headphones are unavailable (±45 pts)
import { ICONS } from '../core/icons.js';
import { loadQuizById } from '../core/dataLoader.js';
import { store, setFocusTheater, renderSkeleton } from '../core/store.js';
import { trackEvent } from '../core/analytics.js';
import { reflowJapanese, formatExplanationHtml } from '../core/formatJp.js';
import { bindLightboxImages } from '../core/lightbox.js';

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

function resolveMediaUrl(relPath) {
  if (!relPath) return '';
  if (/^https?:\/\//i.test(relPath)) return relPath;
  const isLocal = ['localhost', '127.0.0.1', ''].includes(window.location.hostname);
  const encodePath = p => p.split('/').map(seg => encodeURIComponent(seg)).join('/');
  if (isLocal) return encodePath(relPath.startsWith('audio/') ? relPath : `audio/${relPath}`);
  const stripped = relPath.replace(/^\/?audio\//, '');
  return `https://raw.githubusercontent.com/hakobi12/bjt-audio-cdn/main/${encodePath(stripped)}`;
}

const PILLAR_WEIGHT = {
  'Nghe hiểu (Part 1)': 1.1,
  'Nghe–Đọc Biểu đồ (Part 2)': 1.2,
  'Kính ngữ Công sở': 1.0,
  'Điện thoại & Tác phong': 0.9,
  'Đọc hiểu Thương mại (Part 3)': 1.1
};

export function renderPlacement(container, data, navigate) {
  let phase = 'intro'; // intro | running | result
  let mode = 'full20'; // full20 | quick8
  let qs = [];
  let idx = 0;
  let answers = {};
  let timeLeft = 1200;
  let timerId = null;

  const stopTimer = () => { if (timerId) { clearInterval(timerId); timerId = null; } };
  const stopInlineAudio = () => {
    container.querySelectorAll('audio').forEach(a => { try { a.pause(); a.currentTime = 0; } catch {} });
  };
  const fmtTime = (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;

  async function startTest(chosenMode = mode) {
    mode = chosenMode;
    trackEvent('placement_start', { mode });
    container.innerHTML = renderSkeleton(3);

    const [q09, q07, q01, q15, q05] = await Promise.all([
      mode === 'full20' ? loadQuizById(data.manifest, '09_mock_quiz') : Promise.resolve(null),
      loadQuizById(data.manifest, '07_keigo_1min_quiz'),
      loadQuizById(data.manifest, '01_phone_quiz'),
      loadQuizById(data.manifest, '15_workplace_scenes_quiz'),
      loadQuizById(data.manifest, '05_keigo_drills_quiz')
    ]);

    const keigoPool = [...(q07?.questions || []), ...(q05?.questions || [])].filter(q => q.options?.length >= 3);
    const phonePool = [...(q01?.questions || []), ...(q15?.questions || [])].filter(q => q.options?.length >= 3);
    const dokkaiPool = (data.dokkai?.allQuestions || []).filter(q => q.options?.length >= 3);

    if (mode === 'full20') {
      const mockQs = (q09?.questions || []).filter(q => q.options?.length >= 3 && q.audio_track);
      const part1Pool = mockQs.filter(q => String(q.part || '').includes('Part 1'));
      const part2Pool = mockQs.filter(q => String(q.part || '').includes('Part 2'));

      qs = [
        ...pickRandom(part1Pool, 4).map(q => ({ ...q, diagPillar: 'Nghe hiểu (Part 1)', skill: 'listening_mix' })),
        ...pickRandom(part2Pool, 4).map(q => ({ ...q, diagPillar: 'Nghe–Đọc Biểu đồ (Part 2)', skill: 'listening_mix' })),
        ...pickRandom(keigoPool, 4).map(q => ({ ...q, diagPillar: 'Kính ngữ Công sở', skill: 'phone' })),
        ...pickRandom(phonePool, 4).map(q => ({ ...q, diagPillar: 'Điện thoại & Tác phong', skill: 'phone' })),
        ...pickRandom(dokkaiPool, 4).map(q => ({ ...q, diagPillar: 'Đọc hiểu Thương mại (Part 3)', skill: 'reading' }))
      ];
      timeLeft = 20 * 60;
    } else {
      qs = [
        ...pickRandom(keigoPool, 4).map(q => ({ ...q, diagPillar: 'Kính ngữ Công sở', skill: 'phone' })),
        ...pickRandom(phonePool, 4).map(q => ({ ...q, diagPillar: 'Điện thoại & Tác phong', skill: 'phone' })),
        ...pickRandom(dokkaiPool, 4).map(q => ({ ...q, diagPillar: 'Đọc hiểu Thương mại (Part 3)', skill: 'reading' }))
      ];
      timeLeft = 8 * 60;
    }

    answers = {};
    idx = 0;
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
    stopInlineAudio();
    stopTimer();
    setFocusTheater(false);

    const stats = {};
    let correct = 0;
    let weightedHit = 0;
    let weightedMax = 0;

    qs.forEach((q, i) => {
      const w = PILLAR_WEIGHT[q.diagPillar] || 1.0;
      weightedMax += w;
      if (!stats[q.diagPillar]) stats[q.diagPillar] = { correct: 0, total: 0, skill: q.skill };
      stats[q.diagPillar].total += 1;
      const isOk = Number(answers[i]) === Number(q.answer);
      if (isOk) {
        correct += 1;
        weightedHit += w;
        stats[q.diagPillar].correct += 1;
      }
      store.recordPillarHit?.(q.diagPillar, isOk);
    });

    const accuracy = Math.round((correct / Math.max(1, qs.length)) * 100);
    const ratio = weightedMax > 0 ? weightedHit / weightedMax : 0;
    const score = Math.min(780, Math.round(280 + ratio * 500));
    const margin = mode === 'full20' ? 25 : 45;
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

    const result = { score, margin, band, mode, accuracy, correct, total: qs.length, weakestLabel, weakestSkill, stats };
    store.setPlacementResult(result);
    store.logActivity(qs.length);
    trackEvent('placement_complete', { mode, score, band, accuracy });
    phase = 'result';
    draw(result);
  }

  function draw(resultObj = null) {
    if (phase === 'intro') {
      const prev = store.getState().placementResult;
      container.innerHTML = `
        <div class="card" style="max-width:780px;margin:12px auto;padding:30px">
          <span class="pill pill-indigo" style="margin-bottom:10px">${ICONS.target} CHẨN ĐOÁN NĂNG LỰC BJT</span>
          <h1 class="page-title" style="font-size:27px;margin-bottom:8px">Test Đầu Vào Chuẩn Cấu Trúc Pearson VUE</h1>
          <p style="font-size:14.5px;color:var(--ink-2);margin:0 0 18px;line-height:1.62">
            Đề thi BJT thật có <strong>80 câu / 120 phút</strong> (trong đó hơn 55% là Nghe &amp; Nghe-Đọc Biểu đồ). Chọn chế độ phù hợp với môi trường hiện tại của bạn:
          </p>

          <div class="pl-mode-grid">
            <button class="pl-mode-card ${mode === 'full20' ? 'active' : ''}" data-pl-mode="full20">
              <div class="pl-mode-head">
                <span class="pill pill-matcha mono">KHUYÊN DÙNG • ±25Đ</span>
                <span class="mono" style="font-size:12px;color:var(--muted)">20 PHÚT</span>
              </div>
              <strong>Chuẩn 5 Kỹ Năng BJT (20 câu)</strong>
              <p>Đủ cả <strong>Nghe hội thoại (Part 1) + Nghe biểu đồ thật (Part 2)</strong> + Kính ngữ + Điện thoại + Đọc hiểu (Part 3). Độ chính xác cao nhất.</p>
            </button>

            <button class="pl-mode-card ${mode === 'quick8' ? 'active' : ''}" data-pl-mode="quick8">
              <div class="pl-mode-head">
                <span class="pill mono">KHÔNG CẦN TAI NGHE • ±45Đ</span>
                <span class="mono" style="font-size:12px;color:var(--muted)">8 PHÚT</span>
              </div>
              <strong>Đánh giá nhanh (12 câu chữ)</strong>
              <p>Chỉ gồm Kính ngữ, Điện thoại &amp; Đọc hiểu — phù hợp khi đang ở ngoài đường hoặc không mở loa được.</p>
            </button>
          </div>

          ${prev ? `
            <div style="padding:12px 15px;border-radius:11px;background:var(--indigo-soft);border:1px solid var(--indigo-border);margin-bottom:18px;font-size:13.5px">
              Kết quả gần nhất: <strong class="mono">~${prev.score}đ ±${prev.margin || 45} (${prev.band})</strong> • Đúng ${prev.correct || 0}/${prev.total || 12} câu • Ưu tiên vá: <strong>${esc(prev.weakestLabel)}</strong>
            </div>
          ` : ''}

          <div style="display:flex;gap:10px;flex-wrap:wrap">
            <button class="btn btn-primary" id="pl-start-btn" style="padding:11px 22px;font-size:14.5px">
              ${ICONS.zap} Bắt đầu ${mode === 'full20' ? 'Test 20 phút (20 câu)' : 'Test nhanh 8 phút (12 câu)'} →
            </button>
            <button class="btn" id="pl-back-home">Quay lại trang Hôm nay</button>
          </div>
        </div>
      `;
      container.querySelectorAll('[data-pl-mode]').forEach(btn => {
        btn.addEventListener('click', () => { mode = btn.dataset.plMode; draw(); });
      });
      container.querySelector('#pl-start-btn')?.addEventListener('click', () => startTest(mode));
      container.querySelector('#pl-back-home')?.addEventListener('click', () => navigate?.('dashboard'));
      return;
    }

    if (phase === 'running') {
      const q = qs[idx];
      const pct = Math.round(((idx + 1) / qs.length) * 100);
      const picked = answers[idx];
      const audioSrc = q.audio_track ? resolveMediaUrl(q.audio_track) : '';
      const imgSrc = q.image_url ? resolveMediaUrl(q.image_url) : '';

      container.innerHTML = `
        <div class="mg-arena-shell">
          <div class="mg-hud-bar">
            <button class="btn btn-sm" id="pl-abort">${ICONS.x} Thoát</button>
            <div class="mg-hud-metrics">
              <div class="mg-metric-pill tone-indigo">
                <span class="mg-metric-lbl">CÂU HỎI</span>
                <strong class="mg-metric-val mono">${idx + 1} / ${qs.length}</strong>
              </div>
              <div class="mg-metric-pill">
                <span class="mg-metric-lbl">THỜI GIAN</span>
                <strong class="mg-metric-val mono" id="pl-timer">${fmtTime(timeLeft)}</strong>
              </div>
            </div>
            <span class="pill pill-indigo">${esc(q.diagPillar)}</span>
          </div>

          <div class="card mg-stage-card">
            <div class="mg-liquid-bar"><div class="mg-liquid-fill" style="width:${pct}%"></div></div>

            ${audioSrc ? `
              <div style="display:flex;align-items:center;gap:10px;padding:10px 12px;border-radius:11px;background:var(--bg-subtle);border:1px solid var(--border);margin-bottom:14px">
                <span class="pill pill-indigo" style="flex-shrink:0">${ICONS.audio} Audio</span>
                <audio controls preload="metadata" src="${esc(audioSrc)}" style="flex:1;height:36px;min-width:0"></audio>
              </div>
            ` : ''}

            ${imgSrc ? `
              <div class="visual-frame" style="margin-bottom:14px">
                <img data-zoomable data-caption="Câu ${idx + 1} — ${esc(q.diagPillar)}" src="${esc(imgSrc)}" alt="Hình minh họa câu ${idx + 1}" onerror="this.parentElement.style.display='none'">
                <div class="visual-zoom-hint">${ICONS.search} Bấm vào ảnh để phóng to</div>
              </div>
            ` : ''}

            ${q.passage ? `<div class="jp-prompt" style="margin-bottom:14px">${esc(reflowJapanese(q.passage))}</div>` : ''}
            <div class="jp-text" style="font-size:17.5px;font-weight:600;line-height:1.65;margin-bottom:14px;color:var(--ink)">${esc(reflowJapanese(q.question))}</div>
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
            <div style="display:flex;justify-content:space-between;margin-top:20px;gap:10px;flex-wrap:wrap">
              <button class="btn" id="pl-prev" ${idx === 0 ? 'disabled' : ''}>← Câu trước</button>
              <button class="btn btn-primary" id="pl-next">${idx + 1 >= qs.length ? 'Nộp bài &amp; Xem kết quả →' : 'Câu tiếp theo →'}</button>
            </div>
          </div>
        </div>
      `;
      bindLightboxImages(container);
      container.querySelector('#pl-abort')?.addEventListener('click', () => { stopInlineAudio(); stopTimer(); setFocusTheater(false); phase = 'intro'; draw(); });
      container.querySelectorAll('[data-pl-opt]').forEach(btn => {
        btn.addEventListener('click', () => { answers[idx] = Number(btn.dataset.plOpt); draw(); });
      });
      container.querySelector('#pl-prev')?.addEventListener('click', () => { if (idx > 0) { stopInlineAudio(); idx--; draw(); } });
      container.querySelector('#pl-next')?.addEventListener('click', () => {
        stopInlineAudio();
        if (idx + 1 >= qs.length) finishTest();
        else { idx++; draw(); }
      });
      return;
    }

    // Result Screen + 30-Day Personalized Roadmap
    const res = resultObj || store.getState().placementResult;
    const isPro = store.isPro();
    const targetNext = res.score >= 600 ? 'J1+ (680–750đ)' : res.score >= 530 ? 'J1+ (600đ+)' : 'J1 (530đ)';
    const margin = res.margin || (res.mode === 'full20' ? 25 : 45);
    container.innerHTML = `
      <div class="card" style="max-width:880px;margin:0 auto;padding:28px">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:16px;flex-wrap:wrap;margin-bottom:20px">
          <div>
            <span class="pill pill-matcha mono" style="margin-bottom:8px">KẾT QUẢ CHẨN ĐOÁN • ĐỘ TIN CẬY ±${margin}Đ</span>
            <h1 class="page-title" style="font-size:28px">Ước lượng năng lực: <span class="mono">~${res.score}đ (${res.band})</span></h1>
            <p style="margin:6px 0 0;font-size:14.5px;color:var(--ink-2)">
              Đúng <strong class="mono">${res.correct}/${res.total} câu (${res.accuracy}%)</strong> • Lỗ hổng lớn nhất: <strong style="color:var(--vermilion)">${esc(res.weakestLabel)}</strong>
            </p>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap">
            <button class="btn btn-primary" id="pl-go-weak" ${isPro ? '' : 'hidden'}>Luyện ${esc(res.weakestLabel)} →</button>
            <button class="btn" id="pl-retake">Làm lại test</button>
          </div>
        </div>

        <section class="pl-conversion card" aria-labelledby="pl-conversion-title" ${isPro ? 'hidden' : ''}>
          <div>
            <h2 id="pl-conversion-title">Mở khóa lộ trình cá nhân hóa từ ~${res.score} điểm ${res.score < 530 ? '→ 530+ (J1)' : res.score < 600 ? '→ 600+ (J1+)' : 'để củng cố J1+'}</h2>
            <p>Ưu tiên theo kết quả vừa chấm: <strong>${esc(res.weakestLabel)}</strong>.</p>
          </div>
          <div class="conversion-actions">
            <button class="btn btn-primary" id="pl-upgrade-pro">${ICONS.crown} Xem bảng giá Pro</button>
            <a class="btn btn-sm" href="/guide/cheat-sheet-keigo-bjt.html" target="_blank" rel="noopener">${ICONS.book} PDF Kính ngữ miễn phí</a>
          </div>
        </section>

        <div class="grid-2" style="margin-bottom:20px">
          <div class="card" style="background:var(--bg-subtle)">
            <div class="stat-label" style="margin-bottom:10px">Điểm theo ${Object.keys(res.stats || {}).length} trụ cột BJT</div>
            <div style="display:flex;flex-direction:column;gap:10px">
              ${Object.entries(res.stats || {}).map(([name, s]) => {
                const pct = s.total ? Math.round((s.correct / s.total) * 100) : 0;
                return `
                  <div>
                    <div style="display:flex;justify-content:space-between;font-size:13px;margin-bottom:4px">
                      <strong>${esc(name)}</strong>
                      <span class="mono">${s.correct}/${s.total} (${pct}%)</span>
                    </div>
                    <div class="progress-bar"><div class="progress-fill" style="width:${pct}%;background:${pct < 50 ? 'var(--vermilion)' : 'var(--indigo)'}"></div></div>
                  </div>
                `;
              }).join('')}
            </div>
          </div>

          <div class="card" style="background:var(--bg-subtle)">
            <div class="stat-label" style="margin-bottom:10px">Lộ trình 30 ngày lên ${targetNext}</div>
            <div style="display:flex;flex-direction:column;gap:8px;font-size:13.5px;line-height:1.55">
              <div><strong>Tuần 1 (Ưu tiên):</strong> Vá dứt điểm <em>${esc(res.weakestLabel)}</em> + Màn 1–3.</div>
              <div><strong>Tuần 2:</strong> Chinh phục 496 mẫu đối chiếu Kính ngữ &amp; 45 Tình huống công sở.</div>
              <div><strong>Tuần 3:</strong> Luyện 3 Game Mô phỏng Flagship (Đàm phán, Biểu đồ SVG, Mic) &amp; AI Sửa Email.</div>
              <div><strong>Tuần 4:</strong> Giải trọn bộ Thi thử CBT 80 câu bấm giờ &amp; ôn Sổ tay SRS.</div>
            </div>
          </div>
        </div>

        <details class="dash-details-drawer">
          <summary class="dash-details-summary">
            <span>Xem đáp án &amp; giải thích tiếng Việt chi tiết cho ${qs.length} câu vừa làm</span>
            <span class="dash-details-chev">${ICONS.chevron}</span>
          </summary>
          <div style="padding:14px 18px;display:flex;flex-direction:column;gap:12px">
            ${qs.map((q, i) => {
              const ok = Number(answers[i]) === Number(q.answer);
              return `
                <div style="padding:12px;border-radius:10px;border:1px solid var(--border);background:var(--surface)">
                  <div style="display:flex;gap:8px;align-items:center;margin-bottom:6px;flex-wrap:wrap">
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

    container.querySelector('#pl-upgrade-pro')?.addEventListener('click', () => navigate?.('landing', { section: 'pricing' }));
    container.querySelector('#pl-go-weak')?.addEventListener('click', () => navigate?.('practice', { skill: res.weakestSkill, limit: 10 }));
    container.querySelector('#pl-retake')?.addEventListener('click', () => { phase = 'intro'; draw(); });
  }

  draw();
  const unsubscribe = store.subscribe(() => {
    if (phase !== 'result') return;
    const isPro = store.isPro();
    container.querySelector('.pl-conversion').hidden = isPro;
    container.querySelector('#pl-go-weak').hidden = !isPro;
  });
  return () => { unsubscribe(); stopInlineAudio(); stopTimer(); setFocusTheater(false); };
}
