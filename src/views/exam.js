// Pearson VUE CBT Mock Exam Engine — Multi-Book Bank + CBT Real Mode + Strike-through + Time Telemetry
import { ICONS } from '../core/icons.js';
import { loadQuizById } from '../core/dataLoader.js';
import { store, renderSkeleton, showToast, setFocusTheater } from '../core/store.js';
import { reflowJapanese } from '../core/formatJp.js';
import { bindLightboxImages } from '../core/lightbox.js';
import { requirePro } from '../core/paywall.js';

function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function estimateBjtLevel(score) {
  if (score >= 600) return 'J1+';
  if (score >= 530) return 'J1';
  if (score >= 420) return 'J2';
  if (score >= 320) return 'J3';
  if (score >= 200) return 'J4';
  return 'J5';
}

function formatTime(sec) {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  return `${String(m).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function resolveAudioUrl(relPath) {
  if (!relPath) return '';
  if (/^https?:\/\//i.test(relPath)) return relPath;
  const isLocal = ['localhost', '127.0.0.1', ''].includes(window.location.hostname);
  const encodePath = p => p.split('/').map(seg => encodeURIComponent(seg)).join('/');
  if (isLocal) return encodePath(relPath.startsWith('audio/') ? relPath : `audio/${relPath}`);
  const stripped = relPath.replace(/^\/?audio\//, '');
  return `https://raw.githubusercontent.com/hakobi12/bjt-audio-cdn/main/${encodePath(stripped)}`;
}

function stageForQuestion(q) {
  const p = String(q.pillar || q.part || '').toLowerCase();
  if (p.includes('part 1') || p.includes('聴解') || p.includes('nghe hiểu')) return '第1部 聴解';
  if (p.includes('part 2') || p.includes('聴読解') || p.includes('nghe-đọc')) return '第2部 聴読解';
  return '第3部 読解';
}

export function renderExam(container, data, params = {}) {
  let phase = 'setup'; // setup | running | result
  let cbtRealMode = true;
  let examQs = [];
  let answers = {};
  let flags = new Set();
  let struck = {}; // { [qIdx]: Set([optNum]) }
  let audioPlayedOnce = new Set();
  let timeSpent = {}; // { [qIdx]: seconds }
  let currentIndex = 0;
  let remainingSec = 0;
  let totalSec = 0;
  let modeLabel = '';
  let drawerOpen = false;
  let timerId = null;

  function stopTimer() {
    if (timerId) {
      clearInterval(timerId);
      timerId = null;
    }
  }

  function onKey(e) {
    if (phase !== 'running') return;
    if (['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) return;
    const q = examQs[currentIndex];
    if (!q) return;
    if (e.key.toLowerCase() === 'f') {
      e.preventDefault();
      if (flags.has(currentIndex)) flags.delete(currentIndex); else flags.add(currentIndex);
      draw();
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      if (currentIndex < examQs.length - 1) { currentIndex++; draw(); }
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      if (currentIndex > 0) { currentIndex--; draw(); }
    } else if (['1', '2', '3', '4'].includes(e.key)) {
      const n = Number(e.key);
      if (n <= (q.options || []).length) {
        answers[currentIndex] = n;
        draw();
      }
    }
  }

  document.addEventListener('keydown', onKey);

  async function buildPool(sourceId) {
    const dokkaiPool = (data.dokkai.allQuestions || []).map(q => ({
      ...q,
      pillar: q.pillar || 'Đọc hiểu (Part 3)',
      part: q.section || '読解'
    }));
    if (sourceId === '04_dokkai') return dokkaiPool;
    if (sourceId === '11_practice') {
      const q11 = await loadQuizById(data.manifest, '11_practice_quiz');
      return (q11?.questions || []).map(q => ({ ...q, qKey: q.id }));
    }
    if (sourceId === '01_phone') {
      const q01 = await loadQuizById(data.manifest, '01_phone_quiz');
      return (q01?.questions || []).map(q => ({ ...q, qKey: q.id }));
    }
    // Combined 80Q multi-skill bank (Part 1 + Part 2 + Part 3 including Book 04, 09, 11)
    if (sourceId === '07_keigo') {
      const q07 = await loadQuizById(data.manifest, '07_keigo_1min_quiz');
      return (q07?.questions || []).map(q => ({ ...q, qKey: q.id }));
    }
    if (sourceId === '05_keigo_drills') {
      const q05 = await loadQuizById(data.manifest, '05_keigo_drills_quiz');
      return (q05?.questions || []).map(q => ({ ...q, qKey: q.id }));
    }
    if (sourceId === '15_workplace') {
      const q15 = await loadQuizById(data.manifest, '15_workplace_scenes_quiz');
      return (q15?.questions || []).map(q => ({ ...q, qKey: q.id }));
    }
    if (sourceId === '09_mock') {
      const q09 = await loadQuizById(data.manifest, '09_mock_quiz');
      return (q09?.questions || []).map(q => ({ ...q, qKey: q.id }));
    }
    const [q11, q09] = await Promise.all([
      loadQuizById(data.manifest, '11_practice_quiz'),
      loadQuizById(data.manifest, '09_mock_quiz')
    ]);
    const p11 = (q11?.questions || []).map(q => ({ ...q, qKey: q.id }));
    const p09 = (q09?.questions || []).map(q => ({ ...q, qKey: q.id }));
    const allMulti = [...p11, ...p09];
    const p1 = shuffle(allMulti.filter(q => stageForQuestion(q) === '第1部 聴解'));
    const p2 = shuffle(allMulti.filter(q => stageForQuestion(q) === '第2部 聴読解'));
    const p3 = shuffle([...dokkaiPool, ...allMulti.filter(q => stageForQuestion(q) === '第3部 読解')]);
    return [...p1.slice(0, 25), ...p2.slice(0, 20), ...p3.slice(0, 35)];
  }

  async function startExam(sourceId, count, minutes, label) {
    container.innerHTML = renderSkeleton(3);
    const pool = await buildPool(sourceId);
    if (!pool.length) {
      showToast('Nguồn đề này chưa có câu hỏi khả dụng.');
      phase = 'setup';
      draw();
      return;
    }
    examQs = sourceId === 'combined_80' ? pool.slice(0, count) : shuffle(pool).slice(0, Math.min(count, pool.length));
    answers = {};
    flags = new Set();
    struck = {};
    audioPlayedOnce = new Set();
    timeSpent = {};
    currentIndex = 0;
    totalSec = minutes * 60;
    remainingSec = totalSec;
    modeLabel = label + (cbtRealMode ? ' [CBT Real]' : '');
    drawerOpen = false;
    phase = 'running';

    stopTimer();
    timerId = setInterval(() => {
      remainingSec--;
      timeSpent[currentIndex] = (timeSpent[currentIndex] || 0) + 1;
      const el = document.getElementById('exam-timer-val');
      if (el) el.textContent = formatTime(remainingSec);
      const qEl = document.getElementById('exam-qtime-val');
      if (qEl) qEl.textContent = `${timeSpent[currentIndex]}s`;
      if (remainingSec <= 0) submitExam();
    }, 1000);
    draw();
  }

  function submitExam() {
    stopTimer();
    let correct = 0;
    const pillarStats = {};
    const slowDokkai = [];

    examQs.forEach((q, idx) => {
      const chosen = answers[idx];
      const ok = Number(chosen) === Number(q.answer);
      const pil = q.pillar || 'Đọc hiểu (Part 3)';
      if (!pillarStats[pil]) pillarStats[pil] = { correct: 0, total: 0 };
      pillarStats[pil].total++;
      if (ok) {
        correct++;
        pillarStats[pil].correct++;
        store.recordPillarAttempt(pil, true);
      } else {
        store.recordDokkaiAnswer(q.qKey || q.id, chosen || 0, q);
      }
      const spent = timeSpent[idx] || 0;
      if (stageForQuestion(q) === '第3部 読解' && spent > 90) {
        slowDokkai.push({ idx: idx + 1, spent, question: q.question });
      }
    });

    const ratio = examQs.length ? correct / examQs.length : 0;
    const estimatedScore = Math.round(ratio * 800);
    const level = estimateBjtLevel(estimatedScore);
    store.addExamResult({
      mode: modeLabel,
      total: examQs.length,
      correct,
      estimatedScore,
      level,
      durationSec: totalSec - remainingSec,
      pillarBreakdown: pillarStats,
      slowDokkaiCount: slowDokkai.length
    });
    phase = 'result';
    draw(pillarStats, slowDokkai);
  }

  function draw(pillarBreakdown = null, slowDokkai = []) {
    setFocusTheater(phase === 'running');
    if (phase === 'setup') {
      container.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:14px">
          <h1 class="page-title" style="font-size:20px;margin:0">Thi thử CBT Pearson VUE</h1>
          <label class="card" style="padding:6px 12px;display:flex;align-items:center;gap:8px;cursor:pointer;font-size:12.5px;font-weight:600">
            <input type="checkbox" id="cbt-mode-toggle" ${cbtRealMode ? 'checked' : ''}>
            <span>Chế độ thi thật (khóa nghe lại âm thanh)</span>
          </label>
        </div>

        <div class="card" style="margin-bottom:18px;border-left:3px solid var(--indigo)">
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:12px">
            <h3 style="margin:0;font-family:var(--font-serif);font-size:17px">Tự chọn số câu làm bài (từ 3 câu bất kỳ)</h3>
            <span class="pill pill-indigo">Linh hoạt theo quỹ thời gian</span>
          </div>
          <div style="display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin-bottom:12px">
            <select id="custom-source" class="search-input" style="max-width:300px">
              <option value="combined_80">Đề tổng hợp đa kỹ năng (Part 1 + 2 + 3)</option>
              <option value="09_mock">Đề Mô phỏng Chuẩn BJT (Audio &amp; Ảnh — 99 câu)</option>
              <option value="11_practice">Đề Tổng hợp Kèm Audio &amp; Ảnh (83 câu)</option>
              <option value="04_dokkai">Đọc hiểu Thương mại (Part 3 — 90 câu)</option>
              <option value="07_keigo">Phản xạ Kính ngữ Đối chiếu (62 câu)</option>
              <option value="05_keigo_drills">Bài tập Chia &amp; Chọn Kính ngữ (95 câu)</option>
              <option value="15_workplace">Tình huống Giao tiếp Công sở (39 câu)</option>
              <option value="01_phone">Đối ứng Điện thoại Doanh nghiệp (163 câu)</option>
            </select>
            <div style="display:flex;align-items:center;gap:6px">
              <label for="custom-count" style="font-size:13px;font-weight:600">Số câu:</label>
              <input id="custom-count" type="number" min="3" max="163" value="10" class="search-input tabular" style="width:78px;flex:0 0 78px">
            </div>
            <div style="display:flex;gap:4px;flex-wrap:wrap">
              ${[3, 5, 10, 15, 30, 80].map(n => `<button class="btn btn-sm" data-preset-n="${n}">${n} câu</button>`).join('')}
            </div>
            <button class="btn btn-primary" id="start-custom">${ICONS.exam} Bắt đầu thi</button>
          </div>
        </div>

        <div class="grid-2" style="margin-bottom:16px">
          <div class="card">
            <div style="display:flex;justify-content:space-between;margin-bottom:8px">
              <span class="pill pill-vermilion">Chuẩn thi thật</span>
              <span class="pill">Part 1 + 2 + 3</span>
            </div>
            <h3 style="margin:0 0 6px;font-family:var(--font-serif);font-size:18px">Đề tổng hợp 80 câu / 120 phút</h3>
            <p style="font-size:13px;color:var(--muted);margin:0 0 14px">Kết hợp đầy đủ 3 phần: Nghe hiểu, Nghe-Đọc (kèm âm thanh &amp; hình ảnh) và Đọc hiểu từ bộ sách chuẩn.</p>
            <button class="btn btn-vermilion" style="width:100%" id="start-combined">${ICONS.exam} Bắt đầu 80 câu (120 phút)</button>
          </div>

          <div class="card">
            <div style="display:flex;justify-content:space-between;margin-bottom:8px">
              <span class="pill pill-indigo">Kèm âm thanh &amp; hình</span>
              <span class="pill pill-matcha">83 câu</span>
            </div>
            <h3 style="margin:0 0 6px;font-family:var(--font-serif);font-size:18px">Đề Tổng hợp Đầy đủ (CD-1 &amp; CD-2)</h3>
            <p style="font-size:13px;color:var(--muted);margin:0 0 14px">Gồm 35 câu Nghe hiểu, 13 câu Nghe-Đọc và 35 câu Đọc hiểu có hình biểu đồ phóng to trực tiếp.</p>
            <button class="btn btn-primary" style="width:100%" id="start-11">${ICONS.audio} Thi đề tổng hợp (83 câu)</button>
          </div>

          <div class="card">
            <div style="display:flex;justify-content:space-between;margin-bottom:8px">
              <span class="pill pill-indigo">Luyện tốc độ đọc</span>
              <span class="pill">90 câu chọn lọc</span>
            </div>
            <h3 style="margin:0 0 6px;font-family:var(--font-serif);font-size:18px">Luyện nhanh Đọc hiểu (15 câu / 20 phút)</h3>
            <p style="font-size:13px;color:var(--muted);margin:0 0 14px">Rèn nhịp độ 80 giây/câu và tự động cảnh báo những câu tốn quá 90 giây.</p>
            <button class="btn" style="width:100%" id="start-sprint">${ICONS.dokkai} Luyện nhanh 15 câu (20 phút)</button>
          </div>

          <div class="card">
            <div style="display:flex;justify-content:space-between;margin-bottom:8px">
              <span class="pill pill-ocher">Phản xạ điện thoại</span>
              <span class="pill">163 câu</span>
            </div>
            <h3 style="margin:0 0 6px;font-family:var(--font-serif);font-size:18px">Kiểm tra Đối ứng điện thoại (30 câu / 20 phút)</h3>
            <p style="font-size:13px;color:var(--muted);margin:0 0 14px">Kiểm tra phản xạ kính ngữ và từ vựng giao tiếp điện thoại doanh nghiệp.</p>
            <button class="btn" style="width:100%" id="start-01">${ICONS.phone} Làm bài 30 câu (20 phút)</button>
          </div>
        </div>
      `;

      container.querySelector('#cbt-mode-toggle').addEventListener('change', e => { cbtRealMode = e.target.checked; });
      container.querySelectorAll('[data-preset-n]').forEach(b => {
        b.addEventListener('click', () => {
          const inp = container.querySelector('#custom-count');
          if (inp) inp.value = b.dataset.presetN;
        });
      });
      container.querySelector('#start-custom').addEventListener('click', () => {
        const src = container.querySelector('#custom-source').value;
        const cnt = Math.max(3, Number(container.querySelector('#custom-count').value) || 10);
        const mins = Math.max(5, Math.round(cnt * 1.5));
        startExam(src, cnt, mins, `Tự chọn (${cnt} câu / ${mins}p)`);
      });
      container.querySelector('#start-combined').addEventListener('click', () => {
        if (!requirePro('Thi thử CBT Full 80 câu / 120 phút')) return;
        startExam('combined_80', 80, 120, 'BJT Full CBT (80 câu / 120p)');
      });
      container.querySelector('#start-11').addEventListener('click', () => startExam('11_practice', 83, 120, 'Đề Tổng hợp BJT (83 câu / 120p)'));
      container.querySelector('#start-sprint').addEventListener('click', () => startExam('04_dokkai', 15, 20, 'Daily Dokkai Sprint (15 câu / 20p)'));
      container.querySelector('#start-01').addEventListener('click', () => startExam('01_phone', 30, 20, '電話応対 Drill (30 câu / 20p)'));
      return;
    }

    if (phase === 'running') {
      const q = examQs[currentIndex];
      const answeredCount = Object.keys(answers).length;
      const isFlagged = flags.has(currentIndex);
      const qStruck = struck[currentIndex] || new Set();
      const stageLabel = stageForQuestion(q);
      const audioLocked = cbtRealMode && audioPlayedOnce.has(currentIndex);

      container.innerHTML = `
        <div class="page-header" style="margin-bottom:16px">
          <div>
            <div style="display:flex;gap:6px;align-items:center;margin-bottom:4px;flex-wrap:wrap">
              <span class="pill pill-indigo">${stageLabel}</span>
              <span class="pill">Đã làm ${answeredCount}/${examQs.length}</span>
              <span class="pill tabular">Câu này: <span id="exam-qtime-val">${timeSpent[currentIndex] || 0}s</span></span>
            </div>
            <h1 class="page-title" style="font-size:19px">${esc(modeLabel)}</h1>
          </div>
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
            <span class="pill pill-vermilion tabular" style="font-size:14.5px;padding:5px 11px">
              ${ICONS.exam} <span id="exam-timer-val">${formatTime(remainingSec)}</span>
            </span>
            <button class="btn btn-sm" id="exam-drawer-btn">Bảng câu (${answeredCount}/${examQs.length})</button>
            <button class="btn btn-sm btn-vermilion" id="exam-submit-btn">Nộp bài</button>
            <button class="btn btn-sm btn-ghost" id="exam-abort-btn" title="Thoát phòng thi">${ICONS.x} Thoát</button>
          </div>
        </div>

        <div class="card">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;flex-wrap:wrap;gap:8px">
            <div style="display:flex;gap:6px;align-items:center">
              <span class="pill pill-indigo">Câu ${currentIndex + 1} / ${examQs.length}</span>
              <span style="font-size:12px;color:var(--muted)">Phím 1–4 chọn • Chuột phải gạch trừ • Phím F gắn cờ</span>
            </div>
            <button class="btn btn-sm ${isFlagged ? 'btn-ocher' : ''}" id="exam-flag-btn">
              ${ICONS.flag} ${isFlagged ? 'Đã gắn cờ (F)' : 'Gắn cờ (F)'}
            </button>
          </div>

          ${q.audio_track ? `
            <div style="margin-bottom:14px;padding:12px;border:1px solid var(--border);border-radius:8px;background:var(--bg-subtle);display:flex;align-items:center;gap:12px;flex-wrap:wrap">
              <span class="pill pill-indigo">${ICONS.audio} Audio câu ${currentIndex + 1}</span>
              ${audioLocked
                ? `<span style="font-size:13px;color:var(--vermilion);font-weight:600">CBT Real Mode: Audio đã phát 1 lần (đã khóa nghe lại).</span>`
                : `<audio id="cbt-audio" controls style="flex:1;min-width:220px;height:34px" src="${esc(resolveAudioUrl(q.audio_track))}"></audio>`
              }
            </div>
          ` : ''}

          <div class="${(q.image_url || q.passage) ? 'practice-stage' : ''}">
            ${(q.image_url || q.passage) ? `
              <div style="display:flex;flex-direction:column;gap:10px">
                ${q.image_url ? `
                  <div class="visual-frame">
                    <img data-zoomable data-caption="${esc(`Câu ${currentIndex + 1}`)}" src="${esc(resolveAudioUrl(q.image_url))}" alt="Hình minh họa đề thi" onerror="this.style.display='none';if(this.nextElementSibling)this.nextElementSibling.textContent='Ảnh minh họa chưa có trên CDN cho câu này.';">
                    <div class="visual-zoom-hint">${ICONS.search} Bấm vào ảnh để phóng to</div>
                  </div>
                ` : ''}
                ${q.passage ? `<div class="jp-prompt">${esc(reflowJapanese(q.passage))}</div>` : ''}
              </div>
            ` : ''}

            <div>
              <div class="jp-prompt" style="margin-bottom:10px">${esc(reflowJapanese(q.question))}</div>

              <div class="option-list">
                ${(q.options || []).map((opt, idx) => {
                  const optNum = idx + 1;
                  const sel = answers[currentIndex] === optNum;
                  const isStruck = qStruck.has(optNum);
                  return `
                    <button class="option-btn ${sel ? 'selected' : ''}" data-opt="${optNum}" style="${isStruck ? 'text-decoration:line-through;opacity:0.45' : ''}">
                      <span class="option-num">${optNum}</span>
                      <span>${esc(opt)}</span>
                    </button>
                  `;
                }).join('')}
              </div>
            </div>
          </div>

          <div style="display:flex;justify-content:space-between;margin-top:20px">
            <button class="btn" id="exam-prev" ${currentIndex === 0 ? 'disabled' : ''}>← Câu trước</button>
            <button class="btn btn-primary" id="exam-next">
              ${currentIndex === examQs.length - 1 ? 'Nộp bài' : 'Câu tiếp →'}
            </button>
          </div>
        </div>

        ${drawerOpen ? `
          <div id="exam-drawer-backdrop" style="position:fixed;inset:0;z-index:60;background:rgba(20,19,17,0.45);display:flex;justify-content:flex-end">
            <div style="width:320px;max-width:90vw;background:var(--surface);height:100%;padding:20px;overflow-y:auto;border-left:1px solid var(--border-strong)">
              <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px">
                <strong style="font-family:var(--font-serif)">Điều hướng câu hỏi</strong>
                <button class="btn btn-sm" id="exam-drawer-close">Đóng</button>
              </div>
              <div class="palette-grid">
                ${examQs.map((_, idx) => {
                  const cls = [idx === currentIndex ? 'current' : '', answers[idx] ? 'answered' : '', flags.has(idx) ? 'flagged' : ''].join(' ');
                  return `<button class="palette-dot ${cls}" data-jump="${idx}">${idx + 1}</button>`;
                }).join('')}
              </div>
            </div>
          </div>
        ` : ''}
      `;

      bindLightboxImages(container);
      const cbtAudio = container.querySelector('#cbt-audio');
      if (cbtAudio && cbtRealMode) {
        cbtAudio.addEventListener('ended', () => {
          audioPlayedOnce.add(currentIndex);
          draw();
        });
      }

      container.querySelectorAll('[data-opt]').forEach(btn => {
        const n = Number(btn.dataset.opt);
        btn.addEventListener('click', () => {
          answers[currentIndex] = n;
          draw();
        });
        btn.addEventListener('contextmenu', e => {
          e.preventDefault();
          if (!struck[currentIndex]) struck[currentIndex] = new Set();
          if (struck[currentIndex].has(n)) struck[currentIndex].delete(n);
          else struck[currentIndex].add(n);
          draw();
        });
      });

      container.querySelector('#exam-flag-btn').addEventListener('click', () => {
        if (flags.has(currentIndex)) flags.delete(currentIndex); else flags.add(currentIndex);
        draw();
      });
      container.querySelector('#exam-drawer-btn').addEventListener('click', () => { drawerOpen = true; draw(); });
      container.querySelector('#exam-drawer-close')?.addEventListener('click', () => { drawerOpen = false; draw(); });
      container.querySelector('#exam-drawer-backdrop')?.addEventListener('click', e => { if (e.target.id === 'exam-drawer-backdrop') { drawerOpen = false; draw(); } });
      container.querySelector('#exam-prev').addEventListener('click', () => { if (currentIndex > 0) { currentIndex--; draw(); } });
      container.querySelector('#exam-next').addEventListener('click', () => {
        if (currentIndex < examQs.length - 1) { currentIndex++; draw(); }
        else if (confirm('Nộp bài ngay bây giờ?')) submitExam();
      });
      container.querySelector('#exam-submit-btn').addEventListener('click', () => {
        if (confirm(`Nộp bài ngay? (Đã làm ${answeredCount}/${examQs.length} câu)`)) submitExam();
      });
      container.querySelector('#exam-abort-btn')?.addEventListener('click', () => {
        if (confirm('Thoát khỏi phòng thi? Kết quả lượt này sẽ không được lưu.')) {
          stopTimer();
          phase = 'setup';
          draw();
        }
      });
      container.querySelectorAll('[data-jump]').forEach(b => {
        b.addEventListener('click', () => { currentIndex = Number(b.dataset.jump); drawerOpen = false; draw(); });
      });
      return;
    }

    // Result Phase with Pillar Breakdown & >90s Dokkai Time Telemetry
    const latest = store.getState().examHistory[0];
    const pb = pillarBreakdown || latest?.pillarBreakdown || {};
    const wrongQs = examQs.filter((q, idx) => Number(answers[idx]) !== Number(q.answer));
    container.innerHTML = `
      <div class="page-header">
        <div>
          <h1 class="page-title">Phân tích kết quả thi thử: ${esc(modeLabel)}</h1>
          <p class="page-desc">Tất cả câu làm sai đã được tự động lưu vào mục Ôn câu sai để nhắc ôn lại.</p>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          ${wrongQs.length ? `<button class="btn btn-vermilion" id="exam-retry-wrong">${ICONS.mistake} Làm lại ${wrongQs.length} câu sai</button>` : ''}
          <button class="btn btn-primary" id="exam-again">Làm đề khác</button>
        </div>
      </div>

      <div class="grid-4" style="margin-bottom:18px">
        <div class="stat-card">
          <div class="stat-label">Điểm ước tính BJT</div>
          <div class="stat-value">${latest?.estimatedScore || 0} / 800</div>
          <div class="stat-sub">J1: 530+ • J1+: 600+</div>
        </div>
        <div class="stat-card">
          <div class="stat-label">Band điểm</div>
          <div class="stat-value" style="color:var(--matcha)">${latest?.level || '—'}</div>
          <div class="stat-sub">Đúng ${latest?.correct || 0}/${latest?.total || 0} câu</div>
        </div>
        <div class="stat-card">
          <div class="stat-label">Thời gian làm bài</div>
          <div class="stat-value">${formatTime(latest?.durationSec || 0)}</div>
          <div class="stat-sub">TB ${Math.round((latest?.durationSec || 0) / Math.max(examQs.length, 1))}s / câu</div>
        </div>
        <div class="stat-card">
          <div class="stat-label">Cảnh báo Đọc hiểu > 90s</div>
          <div class="stat-value" style="color:${slowDokkai.length ? 'var(--ocher)' : 'var(--matcha)'}">${slowDokkai.length}</div>
          <div class="stat-sub">Câu cần tăng tốc độ đọc</div>
        </div>
      </div>

      <div class="card" style="margin-bottom:18px">
        <div class="stat-label" style="margin-bottom:10px">Tỷ lệ chính xác theo từng kỹ năng</div>
        <div style="display:flex;flex-direction:column;gap:10px">
          ${Object.entries(pb).map(([pil, stat]) => {
            const pct = stat.total ? Math.round((stat.correct / stat.total) * 100) : 0;
            return `
              <div>
                <div style="display:flex;justify-content:space-between;font-size:13px;margin-bottom:4px">
                  <strong>${esc(pil)}</strong>
                  <span class="tabular">${stat.correct}/${stat.total} (${pct}%)</span>
                </div>
                <div class="progress-bar"><div class="progress-fill" style="width:${pct}%"></div></div>
              </div>
            `;
          }).join('')}
        </div>
      </div>

      ${slowDokkai.length ? `
        <div class="card" style="margin-bottom:18px;border-left:3px solid var(--ocher)">
          <div class="stat-label" style="color:var(--ocher);margin-bottom:6px">Các câu Đọc hiểu tốn > 90 giây</div>
          ${slowDokkai.map(s => `<div style="font-size:13px;margin-bottom:4px"><b>Câu ${s.idx} (${s.spent}s):</b> ${esc(s.question.slice(0, 90))}…</div>`).join('')}
        </div>
      ` : ''}

      <div style="display:flex;flex-direction:column;gap:12px">
        ${examQs.map((q, idx) => {
          const chosen = answers[idx];
          const ok = Number(chosen) === Number(q.answer);
          const spent = timeSpent[idx] || 0;
          return `
            <div class="card" style="border-left:3px solid ${ok ? 'var(--matcha)' : 'var(--vermilion)'}">
              <div style="display:flex;justify-content:space-between;margin-bottom:8px;flex-wrap:wrap;gap:6px">
                <span class="pill ${ok ? 'pill-matcha' : 'pill-vermilion'}">Câu ${idx + 1} • ${ok ? 'Đúng' : 'Sai'}</span>
                <span class="tabular" style="font-size:12.5px;color:var(--muted)">Thời gian: ${spent}s | Chọn: ${chosen || '—'} | Đáp án: ${q.answer}</span>
              </div>
              <div class="jp-text" style="font-weight:600;margin-bottom:8px">${esc(q.question)}</div>
              <div class="explanation-box">
                <b>Đáp án ${q.answer}: ${esc(q.answer_text || (q.options || [])[q.answer - 1])}</b><br>
                ${esc(q.explanation || '')}
              </div>
            </div>
          `;
        }).join('')}
      </div>
    `;

    container.querySelector('#exam-retry-wrong')?.addEventListener('click', () => {
      if (!wrongQs.length) return;
      examQs = [...wrongQs];
      answers = {};
      flags = new Set();
      struck = {};
      audioPlayedOnce = new Set();
      timeSpent = {};
      currentIndex = 0;
      totalSec = Math.max(5, Math.round(examQs.length * 1.5)) * 60;
      remainingSec = totalSec;
      modeLabel = `Ôn lại ${examQs.length} câu vừa sai`;
      drawerOpen = false;
      phase = 'running';
      stopTimer();
      timerId = setInterval(() => {
        remainingSec--;
        timeSpent[currentIndex] = (timeSpent[currentIndex] || 0) + 1;
        const tEl = container.querySelector('#exam-timer-val');
        if (tEl) tEl.textContent = formatTime(remainingSec);
        const qtEl = container.querySelector('#exam-qtime-val');
        if (qtEl) qtEl.textContent = `${timeSpent[currentIndex]}s`;
        if (remainingSec <= 0) submitExam();
      }, 1000);
      draw();
    });
    container.querySelector('#exam-again').addEventListener('click', () => { phase = 'setup'; draw(); });
  }

  if (params.autoSprint) {
    startExam('04_dokkai', 15, 20, 'Luyện nhanh Đọc hiểu (15 câu / 20 phút)');
  } else {
    draw();
  }

  return () => {
    stopTimer();
    setFocusTheater(false);
    document.removeEventListener('keydown', onKey);
  };
}
