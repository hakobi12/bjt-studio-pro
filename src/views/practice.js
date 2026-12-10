// Practice Hub — Unified Interactive Exercise Bank for ALL Digitized Books (01, 03, 04, 05-06, 09, 10, 11)
import { ICONS } from '../core/icons.js';
import { loadQuizById } from '../core/dataLoader.js';
import { store, renderSkeleton, showToast } from '../core/store.js';
import { speakJapanese } from '../core/audioPlayer.js';
import { reflowJapanese } from '../core/formatJp.js';

function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function resolveCdnUrl(relPath) {
  if (!relPath) return '';
  if (/^https?:\/\//i.test(relPath)) return relPath;
  const isLocal = ['localhost', '127.0.0.1', ''].includes(window.location.hostname);
  const encodePath = p => p.split('/').map(seg => encodeURIComponent(seg)).join('/');
  if (isLocal && relPath.startsWith('audio/')) return encodePath(relPath);
  const stripped = relPath.replace(/^\/?audio\//, '');
  return `https://raw.githubusercontent.com/hakobi12/bjt-audio-cdn/main/${encodePath(stripped)}`;
}

export function renderPractice(container, data, params = {}) {
  const banks = [
    { id: '11_practice_quiz', label: 'Sách 11: BJT 体験テスト (Audio + Part 1–3)', type: 'mcq', count: 83 },
    { id: '01_phone_quiz', label: 'Sách 01: 35 Units 電話応対', type: 'mcq', count: 163 },
    { id: '04_dokkai_yellow', label: 'Sách 04: Đọc hiểu Quyển Vàng (S1–S3)', type: 'mcq', count: data.dokkai.allQuestions.length },
    { id: '09_mock_quiz', label: 'Sách 09: BJT 公式模擬テスト', type: 'mcq', count: (data.manifest?.quizzes || []).find(q => q.id === '09_mock_quiz')?.total_items || 0 },
    { id: '10_choukai_quiz', label: 'Sách 10: 聴解・聴読解 Quyển Vàng', type: 'mcq', count: (data.manifest?.quizzes || []).find(q => q.id === '10_choukai_quiz')?.total_items || 0 },
    { id: '03_keigo_qa_quiz', label: 'Sách 03: 敬語の指針 (36 Q&A Cards)', type: 'cards', count: 36 },
    { id: '05_06_keigo_manner_quiz', label: 'Sách 05–06: Kính ngữ & Tác phong Drills', type: 'cards', count: 17 }
  ];

  let activeBankId = params.bankId && banks.some(b => b.id === params.bankId) ? params.bankId : '11_practice_quiz';
  let items = [];
  let bankMeta = null;
  let partFilter = 'all';
  let limitCount = 0; // 0 = all, or custom >= 3
  let activeIdx = 0;
  let cardRevealed = false;

  async function loadBank(id) {
    activeBankId = id;
    partFilter = 'all';
    activeIdx = 0;
    cardRevealed = false;
    container.innerHTML = renderSkeleton(3);

    if (id === '04_dokkai_yellow') {
      items = data.dokkai.allQuestions.map(q => ({
        ...q,
        id: q.qKey,
        part: q.section,
        pillar: 'Đọc hiểu (Part 3)'
      }));
      bankMeta = { title: data.dokkai.book_title, type: 'mcq' };
      draw();
      return;
    }

    const loaded = await loadQuizById(data.manifest, id);
    bankMeta = loaded || { title: id };
    items = (loaded?.questions && loaded.questions.length) ? loaded.questions : (loaded?.cards || []);
    draw();
  }

  function draw() {
    const st = store.getState();
    const parts = [...new Set(items.map(x => x.part).filter(Boolean))];
    const baseFiltered = partFilter === 'all' ? items : items.filter(x => x.part === partFilter);
    const filtered = limitCount >= 3 ? baseFiltered.slice(0, limitCount) : baseFiltered;
    if (activeIdx >= filtered.length) activeIdx = Math.max(0, filtered.length - 1);
    const cur = filtered[activeIdx];
    const isCardBank = cur && !Array.isArray(cur.options);
    const qKey = cur ? (cur.qKey || cur.id) : '';
    const saved = cur && !isCardBank ? st.dokkaiAnswers[qKey] : null;

    container.innerHTML = `
      <div class="page-header">
        <div>
          <h1 class="page-title">Kho Bài Tập Toàn Diện (Practice Hub)</h1>
          <p class="page-desc">Luyện trực tiếp toàn bộ câu hỏi trắc nghiệm & thẻ tình huống từ tất cả đầu sách đã bóc tách, kèm Audio, hình minh họa, Script & Giải thích.</p>
        </div>
      </div>

      <div class="tab-bar">
        ${banks.map(b => `
          <button class="tab-btn ${b.id === activeBankId ? 'active' : ''}" data-bank="${b.id}">
            ${esc(b.label)} ${b.count > 0 ? `(${b.count})` : ''}
          </button>
        `).join('')}
      </div>

      <div class="toolbar">
        ${parts.length > 1 ? `
          <select class="search-input" id="ph-part-filter" style="max-width:340px">
            <option value="all">Tất cả các phần (${items.length} mục)</option>
            ${parts.map(p => `<option value="${esc(p)}" ${partFilter === p ? 'selected' : ''}>${esc(p)}</option>`).join('')}
          </select>
        ` : ''}
        <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap">
          <span style="font-size:12.5px;color:var(--muted);font-weight:600">Số câu:</span>
          ${[0, 3, 5, 10, 20].map(n => `
            <button class="btn btn-sm ${limitCount === n ? 'btn-primary' : ''}" data-limit="${n}">${n === 0 ? 'Tất cả' : `${n} câu`}</button>
          `).join('')}
          <input id="ph-custom-limit" type="number" min="3" max="${Math.max(3, baseFiltered.length)}" placeholder="Khác…" value="${limitCount >= 3 && ![3,5,10,20].includes(limitCount) ? limitCount : ''}" class="search-input tabular" style="width:76px;flex:0 0 76px;padding:5px 8px;font-size:12.5px">
        </div>
      </div>

      ${!cur
        ? `<div class="empty-state">
            <div>${esc(bankMeta?.missing_tracks_report?.reason || 'Bộ câu hỏi này đang được cập nhật.')}</div>
            <button class="btn btn-primary btn-sm" id="ph-switch-11">Chuyển sang Sách 11 (83 câu kèm Audio)</button>
          </div>`
        : `<div class="split-pane" style="grid-template-columns:minmax(0,1fr) 260px">
            <article class="card">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:12px;flex-wrap:wrap">
                <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap">
                  <span class="pill pill-indigo">Câu ${activeIdx + 1} / ${filtered.length}</span>
                  ${cur.part ? `<span class="pill">${esc(cur.part)}</span>` : ''}
                  ${cur.pillar ? `<span class="pill pill-ocher">${esc(cur.pillar)}</span>` : ''}
                </div>
                <div style="display:flex;gap:6px">
                  <button class="btn btn-sm" id="ph-prev" ${activeIdx <= 0 ? 'disabled' : ''}>← Trước</button>
                  <button class="btn btn-sm btn-primary" id="ph-next" ${activeIdx >= filtered.length - 1 ? 'disabled' : ''}>Tiếp →</button>
                </div>
              </div>

              ${cur.audio_track ? `
                <div style="margin-bottom:14px;padding:10px 12px;border:1px solid var(--border);border-radius:8px;background:var(--bg-subtle);display:flex;align-items:center;gap:10px;flex-wrap:wrap">
                  <span class="pill pill-indigo">${ICONS.audio} Audio gốc</span>
                  <audio controls style="flex:1;min-width:220px;height:34px" src="${esc(resolveCdnUrl(cur.audio_track))}"></audio>
                </div>
              ` : ''}

              ${cur.image_url ? `
                <div style="margin-bottom:14px;border:1px solid var(--border);border-radius:8px;overflow:hidden;background:#fff;padding:8px;text-align:center">
                  <img src="${esc(resolveCdnUrl(cur.image_url))}" alt="Hình minh họa câu hỏi" style="max-width:100%;max-height:420px;object-fit:contain">
                </div>
              ` : ''}

              ${cur.passage ? `<div class="jp-prompt" style="margin-bottom:12px">${esc(reflowJapanese(cur.passage))}</div>` : ''}
              <div class="jp-prompt" style="margin-bottom:14px">${esc(reflowJapanese(cur.question))}</div>

              ${isCardBank ? `
                ${!cardRevealed
                  ? `<button class="btn btn-primary" id="ph-reveal-card">Hiện đáp án & phân tích chi tiết</button>`
                  : `<div class="explanation-box">
                      ${cur.key_takeaway ? `<div style="font-weight:700;color:var(--matcha);margin-bottom:6px">${esc(reflowJapanese(cur.key_takeaway))}</div>` : ''}
                      <div class="jp-text">${esc(reflowJapanese(cur.explanation || ''))}</div>
                    </div>`
                }
              ` : `
                <div class="option-list">
                  ${cur.options.map((opt, idx) => {
                    const n = idx + 1;
                    let cls = '';
                    if (saved) {
                      if (n === Number(cur.answer)) cls = 'correct';
                      else if (n === Number(saved.selected)) cls = 'wrong';
                    }
                    return `
                      <button class="option-btn ${cls}" data-opt="${n}" ${saved ? 'disabled' : ''}>
                        <span class="option-num">${n}</span>
                        <span>${esc(opt)}</span>
                      </button>
                    `;
                  }).join('')}
                </div>

                ${saved ? `
                  <div class="explanation-box">
                    <div style="font-weight:700;margin-bottom:4px;color:${saved.correct ? 'var(--matcha)' : 'var(--vermilion)'}">
                      ${saved.correct ? 'Chính xác' : `Chưa đúng — Đáp án: ${cur.answer}. ${esc(cur.answer_text)}`}
                    </div>
                    <div>${esc(cur.explanation || 'Chưa có giải thích.')}</div>
                  </div>
                ` : ''}

                ${cur.script ? `
                  <details style="margin-top:14px">
                    <summary style="cursor:pointer;font-weight:600;color:var(--indigo);font-size:13.5px">Xem Script hội thoại gốc</summary>
                    <div class="jp-text" style="margin-top:8px;padding:12px;background:var(--bg-subtle);border-radius:8px;border:1px solid var(--border)">${esc(cur.script)}</div>
                  </details>
                ` : ''}
              `}

              <div style="display:flex;gap:8px;margin-top:16px;padding-top:12px;border-top:1px solid var(--border)">
                <button class="btn btn-sm btn-ghost" id="ph-tts">${ICONS.audio} Đọc câu hỏi (TTS)</button>
                <button class="btn btn-sm btn-ghost" id="ph-bm">${ICONS.bookmark} Lưu vào SRS</button>
              </div>
            </article>

            <div class="card" style="padding:14px;max-height:68vh;overflow-y:auto">
              <div class="stat-label" style="margin-bottom:10px">Danh sách (${filtered.length})</div>
              <div class="palette-grid">
                ${filtered.map((item, i) => {
                  const k = item.qKey || item.id;
                  const a = st.dokkaiAnswers[k];
                  let stStyle = '';
                  if (i === activeIdx) stStyle = 'border-color:var(--indigo);background:var(--indigo-soft);color:var(--indigo)';
                  else if (a?.correct) stStyle = 'border-color:var(--matcha);background:var(--matcha-soft);color:var(--matcha)';
                  else if (a && !a.correct) stStyle = 'border-color:var(--vermilion);background:var(--vermilion-soft);color:var(--vermilion)';
                  return `<button class="palette-dot" style="${stStyle}" data-jump="${i}">${i + 1}</button>`;
                }).join('')}
              </div>
            </div>
          </div>`
      }
    `;

    container.querySelectorAll('[data-bank]').forEach(b => b.addEventListener('click', () => loadBank(b.dataset.bank)));
    container.querySelector('#ph-part-filter')?.addEventListener('change', e => { partFilter = e.target.value; activeIdx = 0; cardRevealed = false; draw(); });
    container.querySelectorAll('[data-limit]').forEach(b => b.addEventListener('click', () => { limitCount = Number(b.dataset.limit); activeIdx = 0; cardRevealed = false; draw(); }));
    container.querySelector('#ph-custom-limit')?.addEventListener('change', e => {
      const v = Number(e.target.value);
      limitCount = v >= 3 ? v : 0;
      activeIdx = 0;
      cardRevealed = false;
      draw();
    });
    container.querySelector('#ph-switch-11')?.addEventListener('click', () => loadBank('11_practice_quiz'));
    container.querySelector('#ph-prev')?.addEventListener('click', () => { if (activeIdx > 0) { activeIdx--; cardRevealed = false; draw(); } });
    container.querySelector('#ph-next')?.addEventListener('click', () => { if (activeIdx < filtered.length - 1) { activeIdx++; cardRevealed = false; draw(); } });
    container.querySelector('#ph-reveal-card')?.addEventListener('click', () => { cardRevealed = true; draw(); });
    container.querySelectorAll('[data-jump]').forEach(b => b.addEventListener('click', () => { activeIdx = Number(b.dataset.jump); cardRevealed = false; draw(); }));

    if (cur) {
      container.querySelectorAll('[data-opt]').forEach(b => {
        b.addEventListener('click', () => {
          const ok = store.recordDokkaiAnswer(qKey, Number(b.dataset.opt), cur);
          if (!ok) showToast('Đã lưu vào Mistake Bank (SRS SM-2).');
          draw();
        });
      });
      container.querySelector('#ph-tts')?.addEventListener('click', () => speakJapanese(cur.question, `Câu ${activeIdx + 1}`));
      container.querySelector('#ph-bm')?.addEventListener('click', () => {
        store.toggleBookmark({
          id: qKey,
          type: 'practice',
          title: `${activeBankId} #${activeIdx + 1}`,
          front: cur.question,
          back: cur.answer_text ? `${cur.answer_text} — ${cur.explanation || ''}` : (cur.explanation || ''),
          source: activeBankId
        });
        showToast('Đã lưu vào hàng đợi SRS SM-2.');
      });
    }
  }

  loadBank(activeBankId);
}
