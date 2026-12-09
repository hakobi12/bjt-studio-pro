// BJT Timed Mock Exam Engine (80Q / 120min Standard OR 30Q / 45min Sprint OR 15Q Drill)
import { ICONS } from '../core/icons.js';
import { store, showToast } from '../core/store.js';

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
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function renderExam(container, data) {
  let phase = 'setup'; // setup | running | result
  let examQs = [];
  let answers = {};
  let flags = new Set();
  let currentIndex = 0;
  let remainingSec = 0;
  let totalSec = 0;
  let modeLabel = '';
  let timerId = null;

  function stopTimer() {
    if (timerId) {
      clearInterval(timerId);
      timerId = null;
    }
  }

  function startExam(count, minutes, label) {
    const pool = data.dokkai.allQuestions || [];
    if (!pool.length) {
      showToast('Chưa có câu hỏi để tạo đề thi.');
      return;
    }
    const picked = [];
    while (picked.length < count) {
      const batch = shuffle(pool);
      for (const q of batch) {
        if (picked.length >= count) break;
        picked.push(q);
      }
      if (pool.length >= count) break;
    }
    examQs = picked;
    answers = {};
    flags = new Set();
    currentIndex = 0;
    totalSec = minutes * 60;
    remainingSec = totalSec;
    modeLabel = label;
    phase = 'running';

    stopTimer();
    timerId = setInterval(() => {
      remainingSec--;
      const el = document.getElementById('exam-timer-val');
      if (el) el.textContent = formatTime(Math.max(0, remainingSec));
      if (remainingSec <= 0) {
        submitExam();
      }
    }, 1000);
    draw();
  }

  function submitExam() {
    stopTimer();
    let correct = 0;
    examQs.forEach((q, idx) => {
      const chosen = answers[idx];
      if (Number(chosen) === Number(q.answer)) {
        correct++;
      } else {
        store.recordDokkaiAnswer(q.qKey, chosen || 0, q);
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
      durationSec: totalSec - remainingSec
    });
    phase = 'result';
    draw();
  }

  function draw() {
    if (phase === 'setup') {
      const poolSize = data.dokkai.allQuestions.length;
      container.innerHTML = `
        <div class="page-header">
          <div>
            <h1 class="page-title">Thi thử BJT Bấm Giờ</h1>
            <p class="page-desc">Mô phỏng áp lực thời gian chuẩn BJT (0–800 điểm, J1 = 530+, J1+ = 600+). Câu sai tự động lưu vào Mistake Bank.</p>
          </div>
        </div>

        <div class="grid-3">
          <div class="card">
            <span class="pill pill-vermilion" style="margin-bottom:10px">Chuẩn BJT Full</span>
            <h3 style="margin:0 0 6px;font-family:var(--font-serif);font-size:18px">80 câu / 120 phút</h3>
            <p style="font-size:13.5px;color:var(--muted);margin:0 0 16px">
              Đúng cấu trúc thời lượng thi thật. Hiện ngân hàng có ${poolSize} câu (sẽ tự động mở rộng khi nạp thêm Section 2, 3 & bộ đề).
            </p>
            <button class="btn btn-vermilion" style="width:100%" id="start-80">${ICONS.exam} Bắt đầu 80 câu</button>
          </div>

          <div class="card">
            <span class="pill pill-indigo" style="margin-bottom:10px">Dokkai Sprint</span>
            <h3 style="margin:0 0 6px;font-family:var(--font-serif);font-size:18px">30 câu / 45 phút</h3>
            <p style="font-size:13.5px;color:var(--muted);margin:0 0 16px">
              Luyện tốc độ 1.5 phút/câu cho toàn bộ Section 1 (Ngữ pháp — Từ vựng kinh doanh).
            </p>
            <button class="btn btn-primary" style="width:100%" id="start-30">${ICONS.exam} Bắt đầu 30 câu</button>
          </div>

          <div class="card">
            <span class="pill pill-matcha" style="margin-bottom:10px">Quick Drill</span>
            <h3 style="margin:0 0 6px;font-family:var(--font-serif);font-size:18px">15 câu / 20 phút</h3>
            <p style="font-size:13.5px;color:var(--muted);margin:0 0 16px">
              Khởi động nhanh mỗi ngày, giữ nhịp phản xạ ngữ cảnh thương mại Nhật Bản.
            </p>
            <button class="btn" style="width:100%" id="start-15">${ICONS.exam} Bắt đầu 15 câu</button>
          </div>
        </div>
      `;

      container.querySelector('#start-80').addEventListener('click', () => startExam(80, 120, 'BJT Full (80 câu / 120p)'));
      container.querySelector('#start-30').addEventListener('click', () => startExam(Math.min(30, poolSize), 45, 'Dokkai Sprint (30 câu / 45p)'));
      container.querySelector('#start-15').addEventListener('click', () => startExam(Math.min(15, poolSize), 20, 'Quick Drill (15 câu / 20p)'));
      return;
    }

    if (phase === 'running') {
      const q = examQs[currentIndex];
      const answeredCount = Object.keys(answers).length;
      const isFlagged = flags.has(currentIndex);

      container.innerHTML = `
        <div class="page-header" style="margin-bottom:16px">
          <div>
            <h1 class="page-title" style="font-size:20px">${esc(modeLabel)}</h1>
            <p class="page-desc">Đã trả lời ${answeredCount}/${examQs.length} câu</p>
          </div>
          <div style="display:flex;align-items:center;gap:10px">
            <span class="pill pill-vermilion" style="font-size:15px;padding:6px 12px;font-variant-numeric:tabular-nums">
              ${ICONS.exam} <span id="exam-timer-val">${formatTime(remainingSec)}</span>
            </span>
            <button class="btn btn-vermilion" id="exam-submit-btn">Nộp bài</button>
          </div>
        </div>

        <div class="exam-layout">
          <div class="card">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px">
              <span class="pill pill-indigo">Câu ${currentIndex + 1} / ${examQs.length}</span>
              <button class="btn btn-sm ${isFlagged ? 'btn-vermilion' : ''}" id="exam-flag-btn">
                ${ICONS.flag} ${isFlagged ? 'Đã gắn cờ' : 'Xem lại sau'}
              </button>
            </div>

            ${q.passage ? `<div class="jp-prompt" style="margin-bottom:12px">${esc(q.passage)}</div>` : ''}
            <div class="jp-prompt">${esc(q.question)}</div>

            <div class="option-list">
              ${(q.options || []).map((opt, idx) => {
                const optNum = idx + 1;
                const sel = answers[currentIndex] === optNum;
                return `
                  <button class="option-btn ${sel ? 'selected' : ''}" data-opt="${optNum}">
                    <span class="option-num">${optNum}</span>
                    <span>${esc(opt)}</span>
                  </button>
                `;
              }).join('')}
            </div>

            <div style="display:flex;justify-content:space-between;margin-top:20px">
              <button class="btn" id="exam-prev" ${currentIndex === 0 ? 'disabled' : ''}>← Câu trước</button>
              <button class="btn btn-primary" id="exam-next">
                ${currentIndex === examQs.length - 1 ? 'Nộp bài' : 'Câu tiếp →'}
              </button>
            </div>
          </div>

          <div class="card" style="padding:14px">
            <div class="stat-label" style="margin-bottom:10px">Danh sách câu hỏi</div>
            <div class="palette-grid">
              ${examQs.map((_, idx) => {
                const cls = [
                  idx === currentIndex ? 'current' : '',
                  answers[idx] ? 'answered' : '',
                  flags.has(idx) ? 'flagged' : ''
                ].join(' ');
                return `<button class="palette-dot ${cls}" data-jump="${idx}">${idx + 1}</button>`;
              }).join('')}
            </div>
          </div>
        </div>
      `;

      container.querySelectorAll('[data-opt]').forEach(btn => {
        btn.addEventListener('click', () => {
          answers[currentIndex] = Number(btn.dataset.opt);
          draw();
        });
      });

      container.querySelector('#exam-flag-btn').addEventListener('click', () => {
        if (flags.has(currentIndex)) flags.delete(currentIndex);
        else flags.add(currentIndex);
        draw();
      });

      container.querySelector('#exam-prev').addEventListener('click', () => {
        if (currentIndex > 0) { currentIndex--; draw(); }
      });

      container.querySelector('#exam-next').addEventListener('click', () => {
        if (currentIndex < examQs.length - 1) { currentIndex++; draw(); }
        else if (confirm('Bạn muốn nộp bài ngay bây giờ?')) submitExam();
      });

      container.querySelector('#exam-submit-btn').addEventListener('click', () => {
        if (confirm(`Nộp bài ngay? (Đã làm ${answeredCount}/${examQs.length} câu)`)) submitExam();
      });

      container.querySelectorAll('[data-jump]').forEach(b => {
        b.addEventListener('click', () => { currentIndex = Number(b.dataset.jump); draw(); });
      });
      return;
    }

    // Result Phase
    const latest = store.getState().examHistory[0];
    container.innerHTML = `
      <div class="page-header">
        <div>
          <h1 class="page-title">Kết quả: ${esc(modeLabel)}</h1>
          <p class="page-desc">Các câu làm sai đã được tự động thêm vào Mistake Bank.</p>
        </div>
        <button class="btn btn-primary" id="exam-again">Làm đề khác</button>
      </div>

      <div class="grid-3" style="margin-bottom:20px">
        <div class="stat-card">
          <div class="stat-label">Điểm ước tính BJT</div>
          <div class="stat-value">${latest?.estimatedScore || 0} / 800</div>
          <div class="stat-sub">Mục tiêu J1: 530+ • J1+: 600+</div>
        </div>
        <div class="stat-card">
          <div class="stat-label">Xếp hạng ước tính</div>
          <div class="stat-value" style="color:var(--matcha)">${latest?.level || '—'}</div>
          <div class="stat-sub">Số câu đúng: ${latest?.correct || 0}/${latest?.total || 0}</div>
        </div>
        <div class="stat-card">
          <div class="stat-label">Thời gian làm bài</div>
          <div class="stat-value">${formatTime(latest?.durationSec || 0)}</div>
          <div class="stat-sub">Trung bình ${Math.round((latest?.durationSec || 0) / Math.max(examQs.length, 1))}s / câu</div>
        </div>
      </div>

      <div style="display:flex;flex-direction:column;gap:12px">
        ${examQs.map((q, idx) => {
          const chosen = answers[idx];
          const ok = Number(chosen) === Number(q.answer);
          return `
            <div class="card" style="border-left:4px solid ${ok ? 'var(--matcha)' : 'var(--vermilion)'}">
              <div style="display:flex;justify-content:space-between;margin-bottom:8px">
                <span class="pill ${ok ? 'pill-matcha' : 'pill-vermilion'}">Câu ${idx + 1} • ${ok ? 'Đúng' : 'Sai'}</span>
                <span style="font-size:13px;color:var(--muted)">Chọn: ${chosen || 'Bỏ trống'} | Đáp án: ${q.answer}</span>
              </div>
              <div class="jp-text" style="font-weight:600;margin-bottom:8px">${esc(q.question)}</div>
              <div class="explanation-box">
                <b>Đáp án ${q.answer}: ${esc(q.answer_text || q.options[q.answer - 1])}</b><br>
                ${esc(q.explanation || '')}
              </div>
            </div>
          `;
        }).join('')}
      </div>
    `;

    container.querySelector('#exam-again').addEventListener('click', () => {
      phase = 'setup';
      draw();
    });
  }

  draw();
  return () => stopTimer();
}
