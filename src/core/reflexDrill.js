// Quick Reflex Drill 60s (10s / question) for Phone, Keigo & Business Manner
import { loadQuizById } from './dataLoader.js';
import { store, showToast } from './store.js';

function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export async function launchReflexDrill(manifest, quizId = '01_phone_quiz') {
  const qData = await loadQuizById(manifest, quizId);
  const pool = qData?.questions || [];
  if (!pool.length) {
    showToast('Chưa có câu hỏi trắc nghiệm cho Reflex Drill.');
    return;
  }
  const items = shuffle(pool).slice(0, 6); // 6 questions x 10s = 60s Reflex Drill
  let idx = 0;
  let score = 0;
  let qSec = 10;
  let timer = null;

  const overlay = document.createElement('div');
  overlay.style.cssText = 'position:fixed;inset:0;z-index:85;background:rgba(20,19,17,0.62);display:grid;place-items:center;padding:16px;';
  document.body.appendChild(overlay);

  function close() {
    if (timer) clearInterval(timer);
    document.removeEventListener('keydown', onKey);
    overlay.remove();
  }

  function onKey(e) {
    if (e.key === 'Escape') { close(); return; }
    if (idx < items.length && ['1', '2', '3', '4'].includes(e.key)) {
      const n = Number(e.key);
      if (n <= (items[idx].options || []).length) answer(n);
    }
  }

  document.addEventListener('keydown', onKey);

  function answer(choice) {
    const cur = items[idx];
    const ok = Number(choice) === Number(cur.answer);
    if (ok) {
      score++;
      store.recordPillarAttempt(cur.pillar || 'phone_mail', true);
    } else {
      store.recordDokkaiAnswer(cur.id, choice || 0, cur);
    }
    idx++;
    if (idx >= items.length) {
      clearInterval(timer);
      renderDone();
    } else {
      qSec = 10;
      renderQ();
    }
  }

  function renderQ() {
    const cur = items[idx];
    overlay.innerHTML = `
      <div class="card" style="width:100%;max-width:640px">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px">
          <div style="display:flex;gap:6px;align-items:center">
            <span class="pill pill-vermilion">Luyện phản xạ 60 giây</span>
            <span class="pill">Câu ${idx + 1} / ${items.length}</span>
          </div>
          <div style="display:flex;gap:8px;align-items:center">
            <span class="pill pill-ocher tabular" id="rfx-sec">${qSec}s</span>
            <button class="btn btn-sm btn-ghost" id="rfx-close">Thoát</button>
          </div>
        </div>
        <div class="progress-bar" style="margin-bottom:14px"><div class="progress-fill" id="rfx-bar" style="width:${qSec * 10}%;background:var(--vermilion)"></div></div>
        <div class="jp-prompt">${esc(cur.question)}</div>
        <div class="option-list">
          ${cur.options.map((o, i) => `
            <button class="option-btn" data-ans="${i + 1}">
              <span class="option-num">${i + 1}</span>
              <span>${esc(o)}</span>
            </button>
          `).join('')}
        </div>
      </div>
    `;
    overlay.querySelector('#rfx-close').addEventListener('click', close);
    overlay.querySelectorAll('[data-ans]').forEach(b => b.addEventListener('click', () => answer(Number(b.dataset.ans))));
  }

  function renderDone() {
    overlay.innerHTML = `
      <div class="card" style="width:100%;max-width:480px;text-align:center">
        <span class="pill pill-matcha" style="margin-bottom:10px">Hoàn tất Luyện phản xạ 60 giây</span>
        <h2 style="margin:6px 0;font-family:var(--font-serif);font-size:28px" class="tabular">${score} / ${items.length} đúng</h2>
        <p style="font-size:13.5px;color:var(--muted);margin:0 0 18px">Các câu trả lời sai hoặc hết giờ đã được tự động lưu vào mục Ôn câu sai.</p>
        <div style="display:flex;gap:8px;justify-content:center">
          <button class="btn btn-primary" id="rfx-again">Luyện lại 60 giây</button>
          <button class="btn" id="rfx-close">Đóng</button>
        </div>
      </div>
    `;
    overlay.querySelector('#rfx-close').addEventListener('click', close);
    overlay.querySelector('#rfx-again').addEventListener('click', () => { close(); launchReflexDrill(manifest, quizId); });
  }

  renderQ();
  timer = setInterval(() => {
    qSec--;
    const secEl = overlay.querySelector('#rfx-sec');
    const barEl = overlay.querySelector('#rfx-bar');
    if (secEl) secEl.textContent = `${Math.max(0, qSec)}s`;
    if (barEl) barEl.style.width = `${Math.max(0, qSec) * 10}%`;
    if (qSec <= 0) answer(0);
  }, 1000);
}
