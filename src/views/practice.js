// Practice Hub — Organized by 4 BJT Skills (Vietnamese-First, Clean Filter Bar, Slide-Over Question Drawer)
import { ICONS } from '../core/icons.js';
import { loadQuizById } from '../core/dataLoader.js';
import { store, renderSkeleton, showToast } from '../core/store.js';
import { speakJapanese } from '../core/audioPlayer.js';
import { reflowJapanese } from '../core/formatJp.js';
import { bindLightboxImages } from '../core/lightbox.js';

function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function resolveCdnUrl(relPath) {
  if (!relPath) return '';
  if (/^https?:\/\//i.test(relPath)) return relPath;
  const isLocal = ['localhost', '127.0.0.1', ''].includes(window.location.hostname);
  const encodePath = p => p.split('/').map(seg => encodeURIComponent(seg)).join('/');
  if (isLocal && relPath.startsWith('audio/')) return encodePath(relPath);
  if (isLocal && relPath.startsWith('images/')) return encodePath(`audio/${relPath}`);
  const stripped = relPath.replace(/^\/?audio\//, '');
  return `https://raw.githubusercontent.com/hakobi12/bjt-audio-cdn/main/${encodePath(stripped)}`;
}

export function renderPractice(container, data, params = {}, navigate) {
  const getQuizCount = (id) => (data.manifest?.quizzes || []).find(q => q.id === id)?.total_items || 0;

  const SKILL_GROUPS = [
    {
      id: 'reading',
      label: 'Đọc hiểu',
      banks: [
        { id: '04_dokkai_yellow', label: 'Đọc hiểu Quyển Vàng (Part 3 — S1–S3)', type: 'mcq', count: data.dokkai.allQuestions.length }
      ]
    },
    {
      id: 'listening_mix',
      label: 'Nghe & Đề tổng hợp',
      banks: [
        { id: '11_practice_quiz', label: 'Đề trải nghiệm BJT (kèm Audio Part 1–3)', type: 'mcq', count: getQuizCount('11_practice_quiz') || 83 },
        { id: '09_mock_quiz', label: 'Đề thi thử chính thức BJT (Part 1–3)', type: 'mcq', count: getQuizCount('09_mock_quiz') },
        { id: '10_choukai_quiz', label: 'Nghe & Nghe-Đọc Quyển Vàng (đang cập nhật)', type: 'mcq', count: getQuizCount('10_choukai_quiz') }
      ]
    },
    {
      id: 'phone',
      label: 'Điện thoại & Giao tiếp',
      banks: [
        { id: '01_phone_quiz', label: 'Đối ứng điện thoại — 35 Units', type: 'mcq', count: getQuizCount('01_phone_quiz') || 163 }
      ]
    },
    {
      id: 'keigo',
      label: 'Kính ngữ chuẩn',
      banks: [
        { id: '03_keigo_qa_quiz', label: 'Hướng dẫn Kính ngữ Bộ Văn hóa (36 Q&A)', type: 'cards', count: getQuizCount('03_keigo_qa_quiz') || 36 }
      ]
    }
  ];

  // Resolve initial skill & bank from params
  let activeSkillId = SKILL_GROUPS.some(g => g.id === params.skill) ? params.skill : 'reading';
  if (params.bankId) {
    const foundGroup = SKILL_GROUPS.find(g => g.banks.some(b => b.id === params.bankId));
    if (foundGroup) activeSkillId = foundGroup.id;
  }

  let activeBankId = params.bankId || SKILL_GROUPS.find(g => g.id === activeSkillId).banks[0].id;
  let items = [];
  let partFilter = 'all';
  let limitCount = typeof params.limit === 'number' ? params.limit : 10; // Default 10 questions for clean, approachable sessions
  let activeIdx = 0;
  let cardRevealed = false;
  let drawerOpen = false;

  async function loadBank(id) {
    activeBankId = id;
    partFilter = 'all';
    activeIdx = 0;
    cardRevealed = false;
    drawerOpen = false;
    container.innerHTML = renderSkeleton(3);

    if (id === '04_dokkai_yellow') {
      items = data.dokkai.allQuestions.map(q => ({
        ...q,
        id: q.qKey,
        part: q.section,
        pillar: 'Đọc hiểu (Part 3)'
      }));
      draw();
      return;
    }

    const loaded = await loadQuizById(data.manifest, id);
    items = (loaded?.questions && loaded.questions.length) ? loaded.questions : (loaded?.cards || []);
    draw();
  }

  function draw() {
    const st = store.getState();
    const curSkill = SKILL_GROUPS.find(g => g.id === activeSkillId) || SKILL_GROUPS[0];
    const parts = [...new Set(items.map(x => x.part).filter(Boolean))];
    const baseFiltered = partFilter === 'all' ? items : items.filter(x => x.part === partFilter);
    const filtered = limitCount > 0 ? baseFiltered.slice(0, limitCount) : baseFiltered;
    if (activeIdx >= filtered.length) activeIdx = Math.max(0, filtered.length - 1);
    const cur = filtered[activeIdx];
    const isCardBank = cur && !Array.isArray(cur.options);
    const qKey = cur ? (cur.qKey || cur.id) : '';
    const saved = cur && !isCardBank ? st.dokkaiAnswers[qKey] : null;
    const progressPct = filtered.length ? Math.round(((activeIdx + 1) / filtered.length) * 100) : 0;

    container.innerHTML = `
      <div class="practice-focus">
        <div class="page-header" style="margin-bottom:16px;padding-bottom:14px">
          <div>
            <h1 class="page-title">Luyện tập theo kỹ năng</h1>
            <p class="page-desc">Chọn đúng kỹ năng bạn muốn cải thiện hôm nay. Mặc định mỗi lượt 10 câu để học gọn, dễ tập trung.</p>
          </div>
        </div>

        <!-- Level 1: 4 BJT Skills -->
        <div class="tab-bar" style="margin-bottom:12px">
          ${SKILL_GROUPS.map(g => {
            const total = g.banks.reduce((s, b) => s + (b.count || 0), 0);
            return `
              <button class="tab-btn ${g.id === activeSkillId ? 'active' : ''}" data-skill="${g.id}">
                ${esc(g.label)} (${total})
              </button>
            `;
          }).join('')}
        </div>

        <!-- Level 2: Clean Single-Row Filter Bar -->
        <div class="toolbar" style="margin-bottom:16px">
          <select class="search-input" id="ph-bank-select" style="flex:1.4;min-width:210px" aria-label="Chọn nguồn bài tập">
            ${curSkill.banks.map(b => `
              <option value="${b.id}" ${b.id === activeBankId ? 'selected' : ''}>
                ${esc(b.label)}${b.count > 0 ? ` — ${b.count} câu` : ''}
              </option>
            `).join('')}
          </select>

          ${parts.length > 1 ? `
            <select class="search-input" id="ph-part-filter" style="flex:1;min-width:160px" aria-label="Lọc theo phần">
              <option value="all">Tất cả phần (${items.length})</option>
              ${parts.map(p => `<option value="${esc(p)}" ${partFilter === p ? 'selected' : ''}>${esc(p)}</option>`).join('')}
            </select>
          ` : ''}

          <select class="search-input" id="ph-limit-select" style="flex:0 0 auto;width:155px" aria-label="Số câu mỗi lượt">
            <option value="5" ${limitCount === 5 ? 'selected' : ''}>5 câu nhanh</option>
            <option value="10" ${limitCount === 10 ? 'selected' : ''}>10 câu (Gợi ý)</option>
            <option value="20" ${limitCount === 20 ? 'selected' : ''}>20 câu chuyên sâu</option>
            <option value="0" ${limitCount === 0 ? 'selected' : ''}>Tất cả (${baseFiltered.length} câu)</option>
          </select>
        </div>

        ${!cur
          ? `<div class="empty-state">
              <div>Bộ câu hỏi trắc nghiệm cho cuốn này đang được hoàn thiện. Bạn có thể luyện nghe audio gốc ngay trong Phòng nghe & Shadowing.</div>
              <div style="display:flex;gap:8px;flex-wrap:wrap">
                <button class="btn btn-primary btn-sm" id="ph-go-listening">${ICONS.audio} Mở Phòng nghe (334 audio)</button>
                <button class="btn btn-sm" id="ph-switch-11">Làm đề trải nghiệm (83 câu)</button>
              </div>
            </div>`
          : `<div class="practice-progress-bar">
                <div class="practice-progress-fill" style="width:${progressPct}%"></div>
              </div>

              <article class="card" style="padding:16px 18px">
                <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:10px;flex-wrap:wrap">
                  <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap">
                    <span class="pill pill-indigo">Câu ${activeIdx + 1} / ${filtered.length}</span>
                    ${cur.part ? `<span class="pill">${esc(cur.part)}</span>` : ''}
                  </div>
                  <div style="display:flex;gap:6px;align-items:center">
                    <button class="btn btn-sm" id="ph-open-drawer" title="Xem danh sách câu hỏi">${ICONS.list} Danh sách</button>
                    <button class="btn btn-sm" id="ph-prev" ${activeIdx <= 0 ? 'disabled' : ''}>← Trước</button>
                    <button class="btn btn-sm btn-primary" id="ph-next" ${activeIdx >= filtered.length - 1 ? 'disabled' : ''}>Tiếp →</button>
                  </div>
                </div>

                ${cur.audio_track ? `
                  <div style="margin-bottom:12px;padding:6px 10px;border:1px solid var(--border);border-radius:8px;background:var(--bg-subtle);display:flex;align-items:center;gap:8px;flex-wrap:wrap">
                    <span class="pill pill-indigo">${ICONS.audio} Audio gốc</span>
                    <audio controls style="flex:1;min-width:200px;height:32px" src="${esc(resolveCdnUrl(cur.audio_track))}"></audio>
                  </div>
                ` : ''}

                <div class="${(cur.image_url || cur.passage) ? 'practice-stage' : ''}">
                  ${(cur.image_url || cur.passage) ? `
                    <div style="display:flex;flex-direction:column;gap:10px">
                      ${cur.image_url ? `
                        <div id="ph-img-wrap" class="visual-frame">
                          <img id="ph-q-img" data-zoomable data-caption="${esc(cur.part || `Câu ${activeIdx + 1}`)}" src="${esc(resolveCdnUrl(cur.image_url))}" alt="Hình minh họa câu hỏi">
                          <div class="visual-zoom-hint">${ICONS.search} Bấm vào ảnh để phóng to</div>
                        </div>
                      ` : ''}
                      ${cur.passage ? `<div class="jp-prompt">${esc(reflowJapanese(cur.passage))}</div>` : ''}
                    </div>
                  ` : ''}

                  <div>
                    <div class="jp-prompt" style="margin-bottom:10px">${esc(reflowJapanese(cur.question))}</div>

                    ${isCardBank ? `
                      ${!cardRevealed
                        ? `<button class="btn btn-primary" id="ph-reveal-card">Xem đáp án &amp; giải thích</button>`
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
                        <div class="explanation-box" style="margin-top:10px">
                          <div style="font-weight:700;margin-bottom:4px;color:${saved.correct ? 'var(--matcha)' : 'var(--vermilion)'}">
                            ${saved.correct ? 'Chính xác' : `Chưa đúng — Đáp án đúng: ${cur.answer}. ${esc(cur.answer_text)}`}
                          </div>
                          <div>${esc(cur.explanation || 'Chưa có giải thích.')}</div>
                        </div>
                      ` : ''}

                      ${cur.script ? `
                        <details style="margin-top:10px">
                          <summary style="cursor:pointer;font-weight:600;color:var(--indigo);font-size:13px">Xem hội thoại gốc (Script)</summary>
                          <div class="jp-text" style="margin-top:8px;padding:10px 12px;background:var(--bg-subtle);border-radius:8px;border:1px solid var(--border)">${esc(cur.script)}</div>
                        </details>
                      ` : ''}
                    `}
                  </div>
                </div>

                <div style="display:flex;gap:8px;margin-top:12px;padding-top:10px;border-top:1px solid var(--border);flex-wrap:wrap">
                  <button class="btn btn-sm btn-ghost" id="ph-tts">${ICONS.audio} Nghe đọc mẫu</button>
                  <button class="btn btn-sm btn-ghost" id="ph-bm">${ICONS.bookmark} Lưu ôn lại</button>
                </div>
              </article>`
        }
      </div>

      ${drawerOpen && cur ? `
        <div class="q-drawer-backdrop" id="ph-drawer-backdrop">
          <div class="q-drawer">
            <div style="display:flex;justify-content:space-between;align-items:center">
              <strong style="font-size:15px">Danh sách câu hỏi (${filtered.length})</strong>
              <button class="btn btn-sm btn-ghost" id="ph-close-drawer">Đóng</button>
            </div>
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
        </div>
      ` : ''}
    `;

    bindLightboxImages(container);

    // Graceful fallback if an illustration image fails to load (e.g. Book 11 Q1)
    const imgEl = container.querySelector('#ph-q-img');
    if (imgEl) {
      imgEl.addEventListener('error', () => {
        const wrap = container.querySelector('#ph-img-wrap');
        if (wrap) {
          wrap.style.background = 'transparent';
          wrap.style.border = 'none';
          wrap.style.padding = '0';
          wrap.innerHTML = `<div class="img-fallback-note">Hình minh họa cho câu này đang được cập nhật. Bạn vẫn có thể nghe Audio gốc ở phía trên để luyện tập.</div>`;
        }
      });
    }

    container.querySelectorAll('[data-skill]').forEach(btn => {
      btn.addEventListener('click', () => {
        activeSkillId = btn.dataset.skill;
        const grp = SKILL_GROUPS.find(g => g.id === activeSkillId);
        if (grp && grp.banks.length) loadBank(grp.banks[0].id);
      });
    });

    container.querySelector('#ph-bank-select')?.addEventListener('change', e => loadBank(e.target.value));
    container.querySelector('#ph-part-filter')?.addEventListener('change', e => { partFilter = e.target.value; activeIdx = 0; cardRevealed = false; draw(); });
    container.querySelector('#ph-limit-select')?.addEventListener('change', e => { limitCount = Number(e.target.value); activeIdx = 0; cardRevealed = false; draw(); });
    container.querySelector('#ph-go-listening')?.addEventListener('click', () => navigate?.('listening'));
    container.querySelector('#ph-switch-11')?.addEventListener('click', () => { activeSkillId = 'listening_mix'; loadBank('11_practice_quiz'); });
    container.querySelector('#ph-prev')?.addEventListener('click', () => { if (activeIdx > 0) { activeIdx--; cardRevealed = false; draw(); } });
    container.querySelector('#ph-next')?.addEventListener('click', () => { if (activeIdx < filtered.length - 1) { activeIdx++; cardRevealed = false; draw(); } });
    container.querySelector('#ph-reveal-card')?.addEventListener('click', () => { cardRevealed = true; draw(); });

    container.querySelector('#ph-open-drawer')?.addEventListener('click', () => { drawerOpen = true; draw(); });
    container.querySelector('#ph-close-drawer')?.addEventListener('click', () => { drawerOpen = false; draw(); });
    container.querySelector('#ph-drawer-backdrop')?.addEventListener('click', (e) => {
      if (e.target.id === 'ph-drawer-backdrop') { drawerOpen = false; draw(); }
    });
    container.querySelectorAll('[data-jump]').forEach(b => b.addEventListener('click', () => {
      activeIdx = Number(b.dataset.jump);
      cardRevealed = false;
      drawerOpen = false;
      draw();
    }));

    if (cur) {
      container.querySelectorAll('[data-opt]').forEach(b => {
        b.addEventListener('click', () => {
          const ok = store.recordDokkaiAnswer(qKey, Number(b.dataset.opt), cur);
          if (!ok) showToast('Đã lưu vào danh sách Ôn câu sai.');
          draw();
        });
      });
      container.querySelector('#ph-tts')?.addEventListener('click', () => speakJapanese(cur.question, `Câu ${activeIdx + 1}`));
      container.querySelector('#ph-bm')?.addEventListener('click', () => {
        store.toggleBookmark({
          id: qKey,
          type: 'practice',
          title: `${curSkill.label} #${activeIdx + 1}`,
          front: cur.question,
          back: cur.answer_text ? `${cur.answer_text} — ${cur.explanation || ''}` : (cur.explanation || ''),
          source: activeBankId
        });
        showToast('Đã lưu vào mục Ôn câu sai & Đã lưu.');
      });
    }
  }

  loadBank(activeBankId);
}
