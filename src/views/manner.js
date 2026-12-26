// Tác phong & Tình huống Công sở — 45 Workplace Dialogue Scenes (TTS + Quick Quiz) & 21 Etiquette Rules
import { ICONS } from '../core/icons.js';
import { loadBookByEntry } from '../core/dataLoader.js';
import { speakJapanese } from '../core/audioPlayer.js';
import { store, renderSkeleton, showToast } from '../core/store.js';
import { reflowJapanese } from '../core/formatJp.js';

function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

export function renderManner(container, data, navigate, opts = {}) {
  const entry = (data.manifest?.datasets || []).find(b => b.id === '16_workplace_manner');
  let dataset = null;
  let mode = opts.mode === 'rules' ? 'rules' : 'scenes'; // 'scenes' | 'rules'
  let catFilter = 'all';
  let search = '';
  let selectedSceneId = null;
  const pickedAnswers = new Map(); // sceneId -> chosenOpt (1-indexed)

  async function initLoad() {
    container.innerHTML = renderSkeleton(3);
    if (entry) {
      dataset = await loadBookByEntry(entry);
      if (dataset?.scenes?.length && !selectedSceneId) {
        selectedSceneId = dataset.scenes[0].id;
      }
    }
    draw();
  }

  function draw() {
    if (!dataset) {
      container.innerHTML = `<div class="empty-state">Chưa tải được dữ liệu Tác phong &amp; Tình huống Công sở.</div>`;
      return;
    }

    const st = store.getState();
    const scenes = dataset.scenes || [];
    const rules = dataset.mannerRules || [];
    const sceneCats = [...new Set(scenes.map(s => s.categoryVi))];
    const ruleCats = [...new Set(rules.map(r => r.categoryVi))];

    const filteredScenes = scenes.filter(s => {
      if (catFilter !== 'all' && s.categoryVi !== catFilter) return false;
      if (search) {
        const hay = `${s.num} ${s.title} ${s.categoryVi} ${s.context} ${(s.turns || []).map(t => t.text).join(' ')}`.toLowerCase();
        if (!hay.includes(search.toLowerCase())) return false;
      }
      return true;
    });

    const filteredRules = rules.filter(r => {
      if (catFilter !== 'all' && r.categoryVi !== catFilter) return false;
      if (search) {
        const hay = `${r.title} ${r.categoryVi} ${(r.points || []).join(' ')}`.toLowerCase();
        if (!hay.includes(search.toLowerCase())) return false;
      }
      return true;
    });

    const curScene = filteredScenes.find(s => s.id === selectedSceneId) || filteredScenes[0] || null;
    if (curScene) selectedSceneId = curScene.id;

    container.innerHTML = `
      <div class="compact-control-bar">
        <div class="submode-group">
          <button class="submode-btn ${mode === 'scenes' ? 'active' : ''}" data-mmode="scenes">
            ${ICONS.user} ${scenes.length} Tình huống Hội thoại
          </button>
          <button class="submode-btn ${mode === 'rules' ? 'active' : ''}" data-mmode="rules">
            ${ICONS.building} ${rules.length} Quy tắc Tác phong
          </button>
        </div>
        <select class="search-input compact-select" id="manner-cat-select" aria-label="Lọc chủ đề">
          <option value="all" ${catFilter === 'all' ? 'selected' : ''}>Tất cả chủ đề (${mode === 'scenes' ? sceneCats.length : ruleCats.length} nhóm)</option>
          ${(mode === 'scenes' ? sceneCats : ruleCats).map(c => `<option value="${esc(c)}" ${catFilter === c ? 'selected' : ''}>${esc(c)}</option>`).join('')}
        </select>
        <input class="search-input compact-search" id="manner-search" type="search" placeholder="Tìm tình huống, quy tắc..." value="${esc(search)}">
      </div>

      ${mode === 'scenes' ? `
        <div class="phone-studio-grid">
          <div class="card phone-unit-rail">
            <div class="phone-unit-scroll">
              ${filteredScenes.map(sc => {
                const isAct = curScene && curScene.id === sc.id;
                const done = Boolean(st.dokkaiAnswers?.[`wp_${sc.id}`]?.correct || pickedAnswers.get(sc.id) === sc.answer);
                return `
                  <button class="unit-rail-btn ${isAct ? 'active' : ''}" data-scene-id="${sc.id}">
                    <span class="unit-num-badge ${done ? 'done' : ''}">${sc.num}</span>
                    <span class="unit-rail-title">${esc(sc.title)}</span>
                    ${done ? `<span style="color:var(--matcha);flex-shrink:0">${ICONS.check}</span>` : ''}
                  </button>
                `;
              }).join('') || `<div style="padding:14px;text-align:center;color:var(--muted);font-size:0.85rem">Không tìm thấy tình huống phù hợp.</div>`}
            </div>
          </div>

          <div class="card" style="min-width:0">
            ${!curScene ? `<div class="empty-state">Chọn một tình huống ở cột bên trái để bắt đầu.</div>` : (() => {
              const savedAns = pickedAnswers.get(curScene.id) || st.dokkaiAnswers?.[`wp_${curScene.id}`]?.selected || null;
              const isBm = store.isBookmarked(`manner_sc_${curScene.id}`);
              const speakers = [...new Set((curScene.turns || []).map(t => t.speaker))];
              const fullDialogue = (curScene.turns || []).map(t => t.text).join('。');
              return `
                <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;flex-wrap:wrap;margin-bottom:14px;padding-bottom:12px;border-bottom:1px solid var(--border)">
                  <div style="min-width:0">
                    <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:6px">
                      <span class="pill pill-indigo">Tình huống #${String(curScene.num).padStart(2, '0')}</span>
                      <span class="pill">${esc(curScene.categoryVi)}</span>
                    </div>
                    <h2 class="jp-text" style="margin:0;font-size:19px;font-weight:700;color:var(--ink)">${esc(curScene.title)}</h2>
                    ${curScene.context ? `<p class="jp-text" style="margin:6px 0 0;font-size:13.2px;color:var(--ink-2)">${esc(reflowJapanese(curScene.context))}</p>` : ''}
                  </div>
                  <div style="display:flex;gap:6px;flex-shrink:0">
                    ${fullDialogue ? `<button class="btn btn-sm btn-primary" id="sc-play-all">${ICONS.audio} Nghe cả đoạn</button>` : ''}
                    <button class="btn btn-icon btn-sm" id="sc-bm-btn" title="Lưu vào Sổ tay">${isBm ? ICONS.bookmarkFilled : ICONS.bookmark}</button>
                  </div>
                </div>

                <!-- 2-Way Workplace Chat Bubbles -->
                <div class="chat-thread" style="display:flex;flex-direction:column;gap:10px;margin-bottom:18px">
                  ${(curScene.turns || []).map((t, idx) => {
                    const isRight = speakers.indexOf(t.speaker) % 2 === 1;
                    return `
                      <div style="display:flex;flex-direction:column;align-items:${isRight ? 'flex-end' : 'flex-start'}">
                        <span style="font-size:11.5px;color:var(--muted);font-weight:600;margin-bottom:3px">${esc(t.speaker)}</span>
                        <div style="display:flex;align-items:center;gap:6px;max-width:88%;flex-direction:${isRight ? 'row-reverse' : 'row'}">
                          <div class="jp-text" style="padding:10px 14px;border-radius:12px;font-size:15px;line-height:1.65;border:1px solid ${isRight ? 'var(--indigo-border)' : 'var(--border)'};background:${isRight ? 'var(--indigo-soft)' : 'var(--bg-subtle)'};color:var(--ink)">
                            ${esc(t.text)}
                          </div>
                          <button class="btn-tts-inline" data-tts="${esc(t.text)}" title="Nghe câu này">${ICONS.audio}</button>
                        </div>
                      </div>
                    `;
                  }).join('')}
                </div>

                <!-- Inline Quick Check Question -->
                ${curScene.question && curScene.options?.length ? `
                  <div style="padding:16px;border-radius:12px;border:1px solid var(--border);background:var(--bg-subtle);margin-bottom:16px">
                    <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px;flex-wrap:wrap">
                      <span class="pill pill-indigo">Kiểm tra hiểu tình huống</span>
                      ${savedAns ? `<button class="btn btn-sm btn-ghost" id="sc-reset-q">Làm lại</button>` : ''}
                    </div>
                    <div class="jp-text" style="font-weight:700;font-size:15px;margin-bottom:10px;color:var(--ink)">${esc(curScene.question)}</div>
                    <div class="option-list">
                      ${curScene.options.map((opt, idx) => {
                        const n = idx + 1;
                        let cls = '';
                        if (savedAns) {
                          if (n === Number(curScene.answer)) cls = 'correct';
                          else if (n === Number(savedAns)) cls = 'wrong';
                        }
                        return `
                          <button class="option-btn ${cls}" data-sc-opt="${n}" ${savedAns ? 'disabled' : ''}>
                            <span class="option-num">${n}</span>
                            <span class="jp-text">${esc(opt)}</span>
                          </button>
                        `;
                      }).join('')}
                    </div>
                    ${savedAns ? `
                      <div class="explanation-box" style="margin-top:10px">
                        <strong style="color:${Number(savedAns) === Number(curScene.answer) ? 'var(--matcha)' : 'var(--vermilion)'}">
                          ${Number(savedAns) === Number(curScene.answer) ? 'Chính xác! (+5 XP)' : `Chưa đúng — Đáp án chuẩn: ${curScene.answer}. ${esc(curScene.answer_text)}`}
                        </strong>
                        ${curScene.tip ? `<div class="jp-text" style="margin-top:6px;font-size:13px">${esc(curScene.tip)}</div>` : ''}
                      </div>
                    ` : ''}
                  </div>
                ` : ''}

                <!-- Vocabulary Chips & Cultural Tip -->
                ${curScene.vocab?.length ? `
                  <div style="margin-bottom:${curScene.tip ? '14px' : '0'}">
                    <div class="stat-label" style="margin-bottom:8px">Từ vựng then chốt</div>
                    <div style="display:flex;flex-wrap:wrap;gap:8px">
                      ${curScene.vocab.map(v => `
                        <button class="btn btn-sm" data-tts="${esc(v.jp)}" title="Bấm để nghe phát âm" style="font-weight:500">
                          <strong class="jp-text">${esc(v.jp)}</strong>
                          <span style="color:var(--muted);font-size:12px">• ${esc(v.meaning)}</span>
                        </button>
                      `).join('')}
                    </div>
                  </div>
                ` : ''}

                ${curScene.tip && !curScene.question ? `
                  <div class="explanation-box" style="margin-top:12px">
                    <div class="stat-label" style="margin-bottom:4px">Ghi chú văn hóa công sở</div>
                    <div class="jp-text" style="font-size:13.2px">${esc(curScene.tip)}</div>
                  </div>
                ` : ''}
              `;
            })()}
          </div>
        </div>
      ` : `
        <div class="grid-2">
          ${filteredRules.map(r => {
            const bmId = `manner_rule_${r.id}`;
            const isBm = store.isBookmarked(bmId);
            return `
              <article class="card" style="display:flex;flex-direction:column;gap:10px">
                <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px">
                  <div style="min-width:0">
                    <span class="pill pill-indigo" style="margin-bottom:6px">${esc(r.categoryVi)}</span>
                    <h3 class="jp-text" style="margin:0;font-size:16.5px;font-weight:700;color:var(--ink);line-height:1.45">${esc(r.title)}</h3>
                  </div>
                  <div style="display:flex;gap:4px;flex-shrink:0">
                    <button class="btn-tts-inline" data-tts="${esc(r.title + '。' + (r.points[0] || ''))}" title="Nghe">${ICONS.audio}</button>
                    <button class="btn btn-icon btn-sm" data-bm-rule="${esc(r.id)}" title="Lưu vào Sổ tay">${isBm ? ICONS.bookmarkFilled : ICONS.bookmark}</button>
                  </div>
                </div>
                <ul style="margin:0;padding-left:18px;display:flex;flex-direction:column;gap:6px;font-size:13.5px;color:var(--ink-2);line-height:1.65" class="jp-text">
                  ${(r.points || []).map(pt => `<li>${esc(pt.replace(/^•\s*/, ''))}</li>`).join('')}
                </ul>
              </article>
            `;
          }).join('') || `<div class="empty-state">Không tìm thấy quy tắc phù hợp.</div>`}
        </div>
      `}
    `;

    // Events
    container.querySelectorAll('[data-mmode]').forEach(btn => {
      btn.addEventListener('click', () => {
        if (mode === btn.dataset.mmode) return;
        mode = btn.dataset.mmode;
        catFilter = 'all';
        draw();
      });
    });

    container.querySelector('#manner-cat-select')?.addEventListener('change', e => {
      catFilter = e.target.value;
      draw();
    });

    const sInput = container.querySelector('#manner-search');
    if (sInput) {
      sInput.addEventListener('input', e => {
        search = e.target.value;
        const pos = e.target.selectionStart;
        draw();
        const next = container.querySelector('#manner-search');
        if (next) { next.focus(); next.setSelectionRange(pos, pos); }
      });
    }

    container.querySelectorAll('[data-scene-id]').forEach(btn => {
      btn.addEventListener('click', () => { selectedSceneId = btn.dataset.sceneId; draw(); });
    });

    container.querySelector('#sc-play-all')?.addEventListener('click', () => {
      if (!curScene) return;
      const full = (curScene.turns || []).map(t => t.text).join('。');
      if (full) speakJapanese(full);
    });

    container.querySelector('#sc-bm-btn')?.addEventListener('click', () => {
      if (!curScene) return;
      const added = store.toggleBookmark({
        id: `manner_sc_${curScene.id}`,
        type: 'Tình huống Công sở',
        front: `[${curScene.categoryVi}] ${curScene.title}`,
        back: curScene.question ? `${curScene.question} → ${curScene.answer_text}` : (curScene.tip || '')
      });
      showToast(added ? 'Đã lưu tình huống vào Sổ tay.' : 'Đã bỏ lưu tình huống.');
      draw();
    });

    container.querySelectorAll('[data-sc-opt]').forEach(btn => {
      btn.addEventListener('click', () => {
        if (!curScene) return;
        const chosen = Number(btn.dataset.scOpt);
        pickedAnswers.set(curScene.id, chosen);
        const ok = store.recordDokkaiAnswer(`wp_${curScene.id}`, chosen, {
          source: 'Tình huống Giao tiếp Công sở',
          section: curScene.categoryVi,
          pillar: 'Tác phong & Giao tiếp',
          passage: (curScene.turns || []).map(t => `${t.speaker}：${t.text}`).join('\n'),
          question: curScene.question,
          options: curScene.options,
          answer: curScene.answer,
          answer_text: curScene.answer_text,
          explanation: curScene.tip || ''
        });
        showToast(ok ? 'Chính xác! +5 XP' : 'Chưa đúng — đã lưu vào Danh sách câu sai.');
        draw();
      });
    });

    container.querySelector('#sc-reset-q')?.addEventListener('click', () => {
      if (!curScene) return;
      pickedAnswers.delete(curScene.id);
      const stRef = store.getState();
      if (stRef.dokkaiAnswers) delete stRef.dokkaiAnswers[`wp_${curScene.id}`];
      draw();
    });

    container.querySelectorAll('[data-bm-rule]').forEach(btn => {
      btn.addEventListener('click', () => {
        const rule = rules.find(r => r.id === btn.dataset.bmRule);
        if (!rule) return;
        const added = store.toggleBookmark({
          id: `manner_rule_${rule.id}`,
          type: 'Quy tắc Tác phong',
          front: `[${rule.categoryVi}] ${rule.title}`,
          back: (rule.points || []).join(' • ')
        });
        showToast(added ? 'Đã lưu quy tắc vào Sổ tay.' : 'Đã bỏ lưu quy tắc.');
        draw();
      });
    });

    container.querySelectorAll('[data-tts]').forEach(el => {
      el.addEventListener('click', e => {
        e.stopPropagation();
        if (el.dataset.tts) speakJapanese(el.dataset.tts);
      });
    });
  }

  initLoad();
  return () => {};
}
