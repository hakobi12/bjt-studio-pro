// Practice Hub — Minimalist 4-Tab Skill Studio (14-inch Laptop & Mobile First)
// Tabs: Đọc hiểu (124) | Nghe & Nghe-Đọc (281) | Điện thoại (163) | Shadowing (334)
import { ICONS } from '../core/icons.js';
import { loadQuizById, loadBookByEntry } from '../core/dataLoader.js';
import { store, renderSkeleton, showToast } from '../core/store.js';
import { speakJapanese } from '../core/audioPlayer.js';
import { reflowJapanese, formatExplanationHtml, highlightReadingConnectorsHtml } from '../core/formatJp.js';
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
  const dokkaiCount = data.dokkai.allQuestions.length;
  const mockCount = getQuizCount('09_mock_quiz') || 99;
  const keigoMcqCount = getQuizCount('07_keigo_1min_quiz') || 62;
  const keigoDrillsCount = getQuizCount('05_keigo_drills_quiz') || 95;
  const workplaceCount = getQuizCount('15_workplace_scenes_quiz') || 39;
  const phoneCount = getQuizCount('01_phone_quiz') || 163;

  const SKILL_GROUPS = [
    {
      id: 'reading',
      label: 'Đọc hiểu',
      totalBadge: dokkaiCount,
      banks: [
        { id: '04_dokkai_yellow', label: 'Đọc hiểu Thương mại (Part 3 — S1–S3)', type: 'mcq', count: dokkaiCount }
      ]
    },
    {
      id: 'listening_mix',
      label: 'Nghe & Đề tổng hợp',
      totalBadge: 83 + mockCount + 127,
      banks: [
        { id: '09_mock_quiz', label: 'Đề Mô phỏng Chuẩn BJT — Part 1–3 (Audio & Ảnh)', type: 'mcq', count: mockCount },
        { id: '11_practice_quiz', label: 'Đề Tổng hợp Chấm điểm (Audio & Ảnh)', type: 'mcq', count: getQuizCount('11_practice_quiz') || 83 },
        { id: '10_choukai_visual', label: 'Luyện Nghe Biểu đồ (127 bài • Ảnh biểu đồ)', type: 'self_audio', count: 127, datasetId: '10_bjt_choukai_yellow' }
      ]
    },
    {
      id: 'phone',
      label: 'Kính ngữ & Giao tiếp',
      totalBadge: keigoMcqCount + keigoDrillsCount + workplaceCount + phoneCount,
      banks: [
        { id: '07_keigo_1min_quiz', label: 'Phản xạ Kính ngữ Đối chiếu (NG/OK)', type: 'mcq', count: keigoMcqCount },
        { id: '05_keigo_drills_quiz', label: 'Bài tập Chia & Chọn Kính ngữ', type: 'mcq', count: keigoDrillsCount },
        { id: '15_workplace_scenes_quiz', label: 'Tình huống Giao tiếp Công sở', type: 'mcq', count: workplaceCount },
        { id: '01_phone_quiz', label: 'Đối ứng Điện thoại Doanh nghiệp', type: 'mcq', count: phoneCount }
      ]
    },
    {
      id: 'shadowing',
      label: 'Shadowing',
      totalBadge: 334,
      banks: []
    }
  ];

  let activeSkillId = SKILL_GROUPS.some(g => g.id === params.skill) ? params.skill : 'reading';
  if (params.bankId) {
    const found = SKILL_GROUPS.find(g => g.banks.some(b => b.id === params.bankId));
    if (found) activeSkillId = found.id;
  }
  const activeGroup = () => SKILL_GROUPS.find(g => g.id === activeSkillId) || SKILL_GROUPS[0];
  let activeBankId = params.bankId && activeGroup().banks.some(b => b.id === params.bankId)
    ? params.bankId
    : activeGroup().banks[0]?.id;

  let items = [];
  let partFilter = 'all';
  let tagFilter = params.tag || 'all';
  let statusFilter = 'all'; // all | unanswered | wrong
  let limitCount = 10; // Default 10 questions for compact, focused sessions
  const TAG_LABELS = {
    uchi_soto: 'Bẫy ウチ・ソト',
    double_keigo: 'Bẫy Kính ngữ kép',
    sonkei_kenjo: 'Tôn kính / Khiêm nhường',
    cushion_polite: 'Từ đệm & Từ chối',
    phone_etiquette: 'Đối ứng Điện thoại',
    email_doc: 'Email & Văn bản',
    chart_data: 'Biểu đồ Part 2',
    listening_scene: 'Nghe tình huống',
    grammar_vocab: 'Ngữ pháp & Sắc thái'
  };
  let activeIdx = 0;
  let drawerOpen = false;
  let spotlightOn = false; // Soi mạch văn (tắt mặc định)
  const SELF_KEY = 'bjt_self_audio_choices_v1';
  let selfChoices = (() => {
    try { return JSON.parse(localStorage.getItem(SELF_KEY) || '{}') || {}; } catch { return {}; }
  })();
  const saveSelfChoices = () => {
    try { localStorage.setItem(SELF_KEY, JSON.stringify(selfChoices)); } catch {}
  };
  const shuffleList = (arr) => {
    const a = [...arr];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };

  async function loadBank(id) {
    if (activeSkillId === 'shadowing') {
      if (navigate) navigate('listening');
      return;
    }
    activeBankId = id;
    partFilter = 'all';
    if (!params.keepTag) tagFilter = 'all';
    params.keepTag = false;
    activeIdx = 0;
    drawerOpen = false;
    container.innerHTML = renderSkeleton(2);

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

    const bankDef = activeGroup().banks.find(b => b.id === id);
    if (bankDef?.type === 'self_audio') {
      const entry = (data.manifest?.datasets || []).find(d => d.id === bankDef.datasetId);
      const book = entry ? await loadBookByEntry(entry) : null;
      const tracks = book?.audio_tracks || [];
      const meta = book?.track_meta || {};
      items = tracks.map((t, idx) => {
        const m = meta[t] || {};
        const label = m.label || `Bài ${idx + 1}`;
        const partMatch = label.match(/^(第[12]部\s*セクション[123])/);
        return {
          id: `${id}_t${idx + 1}`,
          part: partMatch ? partMatch[1] : '聴解・聴読解',
          audio_track: t,
          image_url: m.image_url || '',
          question: `${label} — Nghe âm thanh, xem hình biểu đồ bên trái và chọn đáp án 1–4.`,
          selfAudio: true
        };
      });
      draw();
      return;
    }

    const loaded = await loadQuizById(data.manifest, id);
    items = (loaded?.questions && loaded.questions.length) ? loaded.questions : [];
    draw();
  }

  function draw() {
    const st = store.getState();
    const grp = activeGroup();
    const parts = [...new Set(items.map(x => x.part).filter(Boolean))];
    const tagCounts = {};
    items.forEach(x => (x.tags || []).forEach(t => { tagCounts[t] = (tagCounts[t] || 0) + 1; }));
    const availableTags = Object.keys(tagCounts).sort((a, b) => tagCounts[b] - tagCounts[a]);

    const baseFiltered = items.filter(x => {
      if (partFilter !== 'all' && x.part !== partFilter) return false;
      if (tagFilter !== 'all' && !(x.tags || []).includes(tagFilter)) return false;
      const k = x.qKey || x.id;
      if (statusFilter === 'unanswered') {
        return x.selfAudio ? !selfChoices[k] : !st.dokkaiAnswers[k];
      }
      if (statusFilter === 'wrong') {
        const a = st.dokkaiAnswers[k];
        return !x.selfAudio && a && !a.correct;
      }
      return true;
    });
    const filtered = limitCount >= 3 ? baseFiltered.slice(0, limitCount) : baseFiltered;
    if (activeIdx >= filtered.length) activeIdx = Math.max(0, filtered.length - 1);
    const cur = filtered[activeIdx];
    const qKey = cur ? (cur.qKey || cur.id) : '';
    const saved = cur && !cur.selfAudio ? st.dokkaiAnswers[qKey] : null;
    const isBookmarked = cur ? Boolean(st.bookmarks?.[qKey]) : false;
    const selfPick = cur && cur.selfAudio ? selfChoices[qKey] : null;
    const progressPct = filtered.length ? Math.round(((activeIdx + 1) / filtered.length) * 100) : 0;
    const validImg = cur && cur.image_url && String(cur.image_url).trim().length > 0 ? resolveCdnUrl(cur.image_url) : '';

    container.innerHTML = `
      <div class="practice-shell">
        <div class="tab-bar parent-switcher-strip" style="margin-bottom:10px">
          ${SKILL_GROUPS.map(g => `
            <button class="tab-btn ${g.id === activeSkillId ? 'active' : ''}" data-skill="${g.id}">
              ${esc(g.label)} (${g.totalBadge})
            </button>
          `).join('')}
          <button class="tab-btn" data-skill="exam">${ICONS.exam} Thi thử CBT</button>
        </div>

        <div class="practice-filter-bar" style="margin-bottom:10px">
          ${grp.banks.length > 1 ? `
            <select class="search-input" id="ph-bank-select" aria-label="Chọn bộ đề">
              ${grp.banks.map(b => `
                <option value="${b.id}" ${b.id === activeBankId ? 'selected' : ''}>
                  ${esc(b.label)} (${b.count})
                </option>
              `).join('')}
            </select>
          ` : ''}

          ${parts.length > 1 ? `
            <select class="search-input" id="ph-part-filter" aria-label="Lọc theo phần">
              <option value="all">Tất cả phần (${items.length})</option>
              ${parts.map(p => `<option value="${esc(p)}" ${partFilter === p ? 'selected' : ''}>${esc(p)}</option>`).join('')}
            </select>
          ` : ''}

          ${availableTags.length > 1 ? `
            <select class="search-input" id="ph-tag-filter" aria-label="Lọc theo loại bẫy BJT">
              <option value="all">Mọi loại bẫy</option>
              ${availableTags.map(t => `<option value="${esc(t)}" ${tagFilter === t ? 'selected' : ''}>${esc(TAG_LABELS[t] || t)} (${tagCounts[t]})</option>`).join('')}
            </select>
          ` : ''}

          <select class="search-input" id="ph-status-filter" style="flex:0 0 auto;min-width:125px" aria-label="Lọc trạng thái">
            <option value="all" ${statusFilter === 'all' ? 'selected' : ''}>Mọi trạng thái</option>
            <option value="unanswered" ${statusFilter === 'unanswered' ? 'selected' : ''}>Chưa làm</option>
            <option value="wrong" ${statusFilter === 'wrong' ? 'selected' : ''}>Câu từng sai</option>
          </select>

          <select class="search-input" id="ph-limit-select" style="flex:0 0 auto;min-width:120px" aria-label="Số câu mỗi lượt">
            <option value="3" ${limitCount === 3 ? 'selected' : ''}>3 câu nhanh</option>
            <option value="5" ${limitCount === 5 ? 'selected' : ''}>5 câu</option>
            <option value="10" ${limitCount === 10 ? 'selected' : ''}>10 câu (Gợi ý)</option>
            <option value="20" ${limitCount === 20 ? 'selected' : ''}>20 câu</option>
            <option value="0" ${limitCount === 0 ? 'selected' : ''}>Tất cả (${baseFiltered.length})</option>
          </select>

          <button class="btn btn-sm" id="ph-shuffle-btn" title="Trộn ngẫu nhiên thứ tự câu hỏi">Trộn đề</button>
        </div>

        ${!cur
          ? `<div class="empty-state">
              <div>Không có câu hỏi trong mục này.</div>
              <button class="btn btn-primary btn-sm" id="ph-switch-11">Mở Đề Tổng hợp (83 câu)</button>
            </div>`
          : `<div class="practice-progress-bar" style="margin-bottom:10px">
                <div class="practice-progress-fill" style="width:${progressPct}%"></div>
              </div>

              <article class="card" style="padding:14px 16px">
                <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:10px;flex-wrap:wrap">
                  <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap">
                    <span class="pill pill-indigo mono">Câu ${activeIdx + 1} / ${filtered.length}</span>
                    ${cur.difficulty ? `<span class="pill mono ${cur.difficulty === 'J1+' ? 'pill-vermilion' : cur.difficulty === 'J1' ? 'pill-ocher' : 'pill-matcha'}">${esc(cur.difficulty)}</span>` : ''}
                    ${(cur.tags || []).slice(0, 2).map(t => `<span class="pill">${esc(TAG_LABELS[t] || t)}</span>`).join('')}
                    ${cur.part ? `<span class="pill">${esc(cur.part)}</span>` : ''}
                    ${cur.selfAudio ? `<span class="pill pill-ocher">Tự luyện nghe</span>` : ''}
                  </div>
                  <div style="display:flex;gap:6px;align-items:center">
                    <button class="btn btn-sm" id="ph-open-drawer" title="Danh sách câu">${ICONS.list} Danh sách</button>
                    <button class="btn btn-sm" id="ph-prev" ${activeIdx <= 0 ? 'disabled' : ''}>← Trước</button>
                    <button class="btn btn-sm btn-primary" id="ph-next" ${activeIdx >= filtered.length - 1 ? 'disabled' : ''}>Tiếp →</button>
                  </div>
                </div>

                ${cur.audio_track ? `
                  <div style="margin-bottom:10px;padding:6px 10px;border:1px solid var(--border);border-radius:8px;background:var(--bg-subtle);display:flex;align-items:center;gap:8px;flex-wrap:wrap">
                    <span class="pill pill-indigo">${ICONS.audio} Audio</span>
                    <audio controls style="flex:1;min-width:190px;height:32px" src="${esc(resolveCdnUrl(cur.audio_track))}"></audio>
                  </div>
                ` : ''}

                <div class="${(validImg || cur.passage) ? 'practice-stage' : ''}">
                  ${(validImg || cur.passage) ? `
                    <div style="display:flex;flex-direction:column;gap:8px">
                      ${validImg ? `
                        <div id="ph-img-wrap" class="visual-frame">
                          <img id="ph-q-img" data-zoomable data-caption="${esc(cur.part || `Câu ${activeIdx + 1}`)}" src="${esc(validImg)}" alt="Hình minh họa câu hỏi">
                          <div class="visual-zoom-hint">${ICONS.search} Bấm vào ảnh để phóng to</div>
                        </div>
                      ` : ''}
                      ${cur.passage ? `
                        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap">
                          <span class="stat-label" style="margin:0">Đoạn văn / Tình huống</span>
                          <button class="btn btn-sm ${spotlightOn ? 'btn-primary' : 'btn-ghost'}" id="ph-spotlight-btn" title="Tô màu từ nối đảo ý & kết luận">
                            ${ICONS.zap} Soi mạch văn: ${spotlightOn ? 'Bật' : 'Tắt'}
                          </button>
                        </div>
                        <div class="jp-prompt">${spotlightOn ? highlightReadingConnectorsHtml(cur.passage) : esc(reflowJapanese(cur.passage))}</div>
                      ` : ''}
                    </div>
                  ` : ''}

                  <div>
                    <div class="jp-prompt" style="margin-bottom:10px">${esc(reflowJapanese(cur.question))}</div>

                    ${cur.selfAudio ? `
                      <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin-bottom:10px">
                        ${[1, 2, 3, 4].map(n => `
                          <button class="option-btn ${selfPick === n ? 'selected' : ''}" data-self-opt="${n}" style="justify-content:center;padding:12px 8px">
                            <span class="option-num">${n}</span>
                          </button>
                        `).join('')}
                      </div>
                      <div style="font-size:12.5px;color:var(--muted);padding:8px 10px;background:var(--bg-subtle);border-radius:6px;border:1px solid var(--border)">
                        ${selfPick
                          ? `Bạn đã chọn phương án <b>${selfPick}</b>. Bấm <b>Tiếp →</b> để chuyển sang bài nghe kế tiếp.`
                          : 'Nghe audio gốc, xem hình biểu đồ bên trái rồi bấm chọn phương án 1–4 để ghi lại đáp án của bạn.'}
                      </div>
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
                          <div style="font-weight:700;margin-bottom:6px;color:${saved.correct ? 'var(--matcha)' : 'var(--vermilion)'}">
                            ${saved.correct ? 'Chính xác' : `Chưa đúng — Đáp án đúng: ${cur.answer}. ${esc(cur.answer_text)}`}
                          </div>
                          <div>${formatExplanationHtml(cur.explanation || 'Chưa có giải thích.')}</div>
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
                  ${!cur.audio_track ? `<button class="btn btn-sm btn-ghost" id="ph-tts">${ICONS.audio} Nghe đọc mẫu</button>` : ''}
                  <button class="btn btn-sm ${isBookmarked ? 'btn-ocher' : 'btn-ghost'}" id="ph-bm">${isBookmarked ? ICONS.bookmarkFilled : ICONS.bookmark} ${isBookmarked ? 'Đã lưu' : 'Lưu ôn lại'}</button>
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
                const a = item.selfAudio ? (selfChoices[k] ? { self: true } : null) : st.dokkaiAnswers[k];
                let stStyle = '';
                if (i === activeIdx) stStyle = 'border-color:var(--indigo);background:var(--indigo-soft);color:var(--indigo)';
                else if (a?.self) stStyle = 'border-color:var(--ocher);background:var(--ocher-soft);color:var(--ocher)';
                else if (a?.correct) stStyle = 'border-color:var(--matcha);background:var(--matcha-soft);color:var(--matcha)';
                else if (a && !a.correct) stStyle = 'border-color:var(--vermilion);background:var(--vermilion-soft);color:var(--vermilion)';
                return `<button class="palette-dot tabular" style="${stStyle}" data-jump="${i}">${i + 1}</button>`;
              }).join('')}
            </div>
          </div>
        </div>
      ` : ''}
    `;

    bindLightboxImages(container);

    const imgEl = container.querySelector('#ph-q-img');
    if (imgEl) {
      imgEl.addEventListener('error', () => {
        const wrap = container.querySelector('#ph-img-wrap');
        if (wrap) {
          wrap.style.background = 'transparent';
          wrap.style.border = 'none';
          wrap.style.padding = '0';
          wrap.innerHTML = `<div class="img-fallback-note">Không tải được hình minh họa. Bạn vẫn có thể nghe Audio gốc ở phía trên.</div>`;
        }
      });
    }

    container.querySelectorAll('[data-skill]').forEach(btn => {
      btn.addEventListener('click', () => {
        const nextSkill = btn.dataset.skill;
        if (nextSkill === 'shadowing') {
          if (navigate) navigate('listening');
          return;
        }
        if (nextSkill === 'exam') {
          if (navigate) navigate('exam');
          return;
        }
        if (navigate) {
          navigate('practice', { skill: nextSkill });
          return;
        }
        activeSkillId = nextSkill;
        const firstBank = activeGroup().banks[0]?.id;
        if (firstBank) loadBank(firstBank);
      });
    });

    container.querySelector('#ph-bank-select')?.addEventListener('change', e => loadBank(e.target.value));
    container.querySelector('#ph-part-filter')?.addEventListener('change', e => { partFilter = e.target.value; activeIdx = 0; draw(); });
    container.querySelector('#ph-tag-filter')?.addEventListener('change', e => { tagFilter = e.target.value; activeIdx = 0; draw(); });
    container.querySelector('#ph-status-filter')?.addEventListener('change', e => { statusFilter = e.target.value; activeIdx = 0; draw(); });
    container.querySelector('#ph-limit-select')?.addEventListener('change', e => { limitCount = Number(e.target.value); activeIdx = 0; draw(); });
    container.querySelector('#ph-shuffle-btn')?.addEventListener('click', () => { items = shuffleList(items); activeIdx = 0; showToast('Đã trộn ngẫu nhiên thứ tự câu hỏi.'); draw(); });
    container.querySelector('#ph-switch-11')?.addEventListener('click', () => { activeSkillId = 'listening_mix'; loadBank('11_practice_quiz'); });

    container.querySelector('#ph-spotlight-btn')?.addEventListener('click', () => { spotlightOn = !spotlightOn; draw(); });
    container.querySelector('#ph-open-drawer')?.addEventListener('click', () => { drawerOpen = true; draw(); });
    container.querySelector('#ph-close-drawer')?.addEventListener('click', () => { drawerOpen = false; draw(); });
    container.querySelector('#ph-drawer-backdrop')?.addEventListener('click', e => {
      if (e.target.id === 'ph-drawer-backdrop') { drawerOpen = false; draw(); }
    });

    container.querySelector('#ph-prev')?.addEventListener('click', () => { if (activeIdx > 0) { activeIdx--; draw(); } });
    container.querySelector('#ph-next')?.addEventListener('click', () => { if (activeIdx < filtered.length - 1) { activeIdx++; draw(); } });
    container.querySelectorAll('[data-jump]').forEach(b => b.addEventListener('click', () => { activeIdx = Number(b.dataset.jump); drawerOpen = false; draw(); }));

    if (cur) {
      container.querySelectorAll('[data-self-opt]').forEach(b => {
        b.addEventListener('click', () => {
          selfChoices[qKey] = Number(b.dataset.selfOpt);
          saveSelfChoices();
          draw();
        });
      });
      container.querySelectorAll('[data-opt]').forEach(b => {
        b.addEventListener('click', () => {
          const ok = store.recordDokkaiAnswer(qKey, Number(b.dataset.opt), cur);
          if (!ok) showToast('Đã lưu vào mục Ôn câu sai.');
          draw();
        });
      });
      container.querySelector('#ph-tts')?.addEventListener('click', () => speakJapanese(cur.question, `Câu ${activeIdx + 1}`));
      container.querySelector('#ph-bm')?.addEventListener('click', () => {
        const added = store.toggleBookmark({
          id: qKey,
          type: 'question',
          title: cur.question,
          question: cur.question,
          passage: cur.passage || '',
          answer_text: cur.answer_text || '',
          explanation: cur.explanation || '',
          level: cur.level || '',
          source: activeBankId,
          route: 'practice',
          params: { bankId: activeBankId }
        });
        showToast(added ? 'Đã lưu vào Bookmark của tôi.' : 'Đã bỏ khỏi Bookmark của tôi.');
        draw();
      });
    }
  }

  function onKey(e) {
    if (['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.key.toLowerCase();
    if (['1', '2', '3', '4'].includes(e.key)) {
      const btn = container.querySelector(`[data-opt="${e.key}"]:not([disabled]), [data-self-opt="${e.key}"]`);
      if (btn) { e.preventDefault(); btn.click(); }
    } else if (e.key === 'ArrowRight' || e.key === 'Enter') {
      const nextBtn = container.querySelector('#ph-next:not([disabled])');
      if (nextBtn && (e.key === 'ArrowRight' || container.querySelector('.explanation-box'))) {
        e.preventDefault(); nextBtn.click();
      }
    } else if (e.key === 'ArrowLeft') {
      const prevBtn = container.querySelector('#ph-prev:not([disabled])');
      if (prevBtn) { e.preventDefault(); prevBtn.click(); }
    } else if (k === 'b') {
      const bmBtn = container.querySelector('#ph-bm');
      if (bmBtn) { e.preventDefault(); bmBtn.click(); }
    } else if (k === 'r') {
      const audioEl = container.querySelector('audio');
      if (audioEl) { e.preventDefault(); audioEl.currentTime = 0; audioEl.play().catch(() => {}); }
      else { container.querySelector('#ph-tts')?.click(); }
    }
  }
  document.addEventListener('keydown', onKey);

  if (params.tag) params.keepTag = true;
  loadBank(activeBankId);
  return () => document.removeEventListener('keydown', onKey);
}
