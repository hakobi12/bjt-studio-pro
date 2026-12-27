// Biểu đạt J1+ View — Interactive Pattern Cards from Book #14 (日本語表現文型５００, 42 thematic groups)
import { ICONS } from '../core/icons.js';
import { loadBookByEntry } from '../core/dataLoader.js';
import { speakJapanese } from '../core/audioPlayer.js';
import { store, renderSkeleton, showToast } from '../core/store.js';
import { reflowJapanese } from '../core/formatJp.js';

function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function parseSectionPatterns(content) {
  const text = String(content || '');
  const lines = text.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  const titleLine = lines[0] || '';
  const descLine = lines.find((l, i) => i > 0 && !l.startsWith('【') && l.length > 8 && !/^[a-e]\s/.test(l)) || '';

  // Extract pattern badges from 【知っていますか】 block
  const patterns = [];
  const knowMatch = text.match(/【知っていますか】\s*\n([^\n]+)/);
  if (knowMatch) {
    const rawLine = knowMatch[1];
    const parts = rawLine.split(/\s*(?=[a-h]\s+)/).map(s => s.trim()).filter(Boolean);
    for (const p of parts) {
      const m = p.match(/^([a-h])\s+(.+)$/);
      if (m) patterns.push({ key: m[1], pattern: m[2].trim() });
    }
  }

  // Extract numbered example sentences (1..10)
  const examples = [];
  for (const ln of lines) {
    const m = ln.match(/^([1-9]|1[0-5])\s+(.{6,140})$/);
    if (m && /[ぁ-んァ-ヶ一-龥]/.test(m[2])) {
      examples.push({ num: m[1], sentence: reflowJapanese(m[2]) });
    }
  }

  // Remaining full explanation snippet
  const bodyIdx = text.indexOf('【説明】') >= 0 ? text.indexOf('【説明】') : (text.indexOf('■') >= 0 ? text.indexOf('■') : -1);
  const noteText = bodyIdx >= 0 ? reflowJapanese(text.slice(bodyIdx, bodyIdx + 1200)) : '';

  return { titleLine, descLine, patterns, examples: examples.slice(0, 8), noteText };
}

export function renderExpressions(container, data, navigate, opts = {}) {
  const entry = (data.manifest?.datasets || []).find(b => b.id === '14_jp_expression_500');
  let bookData = null;
  let activeSecIdx = 0;
  let search = '';
  let showFullText = false;
  let drillMode = false;
  const drillChoices = {}; // `${secIdx}_${num}` -> key ('a'..'e')

  async function initLoad() {
    container.innerHTML = renderSkeleton(3);
    if (entry) {
      bookData = await loadBookByEntry(entry);
    }
    draw();
  }

  function draw() {
    const sections = bookData?.sections || [];
    if (!sections.length) {
      container.innerHTML = `<div class="empty-state">Chưa tải được dữ liệu Biểu đạt Công sở Cao cấp (J1+).</div>`;
      return;
    }

    const q = search.trim().toLowerCase();
    const filteredSecs = q
      ? sections.filter(s => `${s.title} ${s.content}`.toLowerCase().includes(q))
      : sections;

    if (activeSecIdx >= filteredSecs.length) activeSecIdx = 0;
    const curSec = filteredSecs[activeSecIdx] || sections[0];
    const parsed = parseSectionPatterns(curSec?.content || '');
    const patternsList = (Array.isArray(curSec?.structured_patterns) && curSec.structured_patterns.length)
      ? curSec.structured_patterns
      : parsed.patterns;
    const drillsList = Array.isArray(curSec?.blank_drills) ? curSec.blank_drills : [];
    const bmId = `expr_${curSec?.section_id || activeSecIdx}`;
    const isBm = store.isBookmarked(bmId);

    container.innerHTML = `
      <div class="compact-control-bar">
        <select class="search-input compact-select" id="expr-sec-select" style="flex:1 1 280px" aria-label="Chọn nhóm biểu đạt J1+">
          ${filteredSecs.map((s, i) => `<option value="${i}" ${i === activeSecIdx ? 'selected' : ''}>${esc(s.topic_vi || s.title)}${s.topic_vi ? ` (${esc(s.title)})` : ''}</option>`).join('')}
        </select>
        <input class="search-input compact-search" id="expr-search" type="search" placeholder="Tìm mẫu câu (vd: に際して, を通じて, 折に...)" value="${esc(search)}">
        ${drillsList.length ? `<button class="btn btn-sm ${drillMode ? 'btn-primary' : ''}" id="expr-toggle-drill">${ICONS.zap} Điền khuyết (${drillsList.length})</button>` : ''}
        <button class="btn btn-sm" id="expr-toggle-raw">${showFullText ? 'Xem dạng thẻ' : 'Xem toàn văn'}</button>
      </div>

      <div class="card" style="margin-bottom:12px">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px;flex-wrap:wrap;margin-bottom:10px">
          <div>
            <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;margin-bottom:4px">
              <span class="pill pill-indigo">Biểu đạt Công sở J1+ • 500 mẫu câu</span>
              <span class="pill">${filteredSecs.length} / ${sections.length} nhóm</span>
            </div>
            <h2 style="margin:0;font-size:1.15rem;color:var(--ink)">${esc(curSec.topic_vi || curSec.title)}</h2>
            <div style="font-family:var(--font-jp);font-size:0.86rem;color:var(--muted);margin-top:2px">${esc(curSec.title)} ${parsed.descLine ? `• ${esc(parsed.descLine)}` : ''}</div>
          </div>
          <div style="display:flex;gap:6px">
            <button class="btn btn-sm ${isBm ? 'btn-primary' : ''}" id="expr-bm-btn">
              ${isBm ? ICONS.bookmarkFilled : ICONS.bookmark} Lưu nhóm
            </button>
          </div>
        </div>

        ${drillMode && drillsList.length ? `
          <div style="margin-bottom:14px;padding:14px;border-radius:12px;background:var(--bg-subtle);border:1px solid var(--border)">
            <div style="font-size:12px;font-weight:700;color:var(--indigo);margin-bottom:8px">Luyện nhanh điền khuyết từ 【知っていますか】 (Bấm chọn a–${esc(patternsList[patternsList.length - 1]?.key || 'e')} cho từng câu)</div>
            <div style="display:flex;flex-direction:column;gap:10px">
              ${drillsList.map(d => {
                const dk = `${activeSecIdx}_${d.num}`;
                const pickedKey = drillChoices[dk];
                const pickedPat = patternsList.find(p => p.key === pickedKey)?.pattern;
                const filled = pickedPat ? d.prompt.replace(/[＿_]{2,}/, `【 ${pickedPat} 】`) : d.prompt;
                return `
                  <div style="padding:10px 12px;border-radius:9px;background:var(--surface);border:1px solid var(--border)">
                    <div class="jp-text" style="font-size:14.5px;margin-bottom:8px"><strong class="mono">${d.num}.</strong> ${esc(filled)}</div>
                    <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center">
                      ${patternsList.map(pt => `
                        <button class="btn btn-sm ${pickedKey === pt.key ? 'btn-primary' : ''}" data-drill-key="${dk}" data-drill-pick="${esc(pt.key)}">
                          <span class="mono">${esc(pt.key)}</span> ${esc(pt.pattern)}
                        </button>
                      `).join('')}
                      <button class="btn-tts-inline" data-tts="${esc(filled.replace(/[＿_【】]+/g, ' '))}" title="Nghe câu đã điền">${ICONS.audio}</button>
                    </div>
                  </div>
                `;
              }).join('')}
            </div>
          </div>
        ` : ''}

        ${showFullText ? `
          <div class="jp-prose">${esc(reflowJapanese(curSec.content))}</div>
        ` : `
          ${parsed.patterns.length ? `
            <div style="margin-bottom:14px">
              <div style="font-size:11px;font-weight:700;color:var(--muted);text-transform:uppercase;margin-bottom:8px">Mẫu câu trọng tâm trong nhóm</div>
              <div class="clean-vocab-grid">
                ${parsed.patterns.map(pt => `
                  <div class="clean-vocab-card" style="border-left:3px solid var(--indigo)">
                    <div style="display:flex;align-items:center;gap:8px;min-width:0">
                      <span class="pill pill-indigo" style="flex-shrink:0">${esc(pt.key)}</span>
                      <span class="vocab-jp" style="font-size:15.5px">${esc(pt.pattern)}</span>
                    </div>
                    <div style="display:flex;gap:4px;flex-shrink:0">
                      <button class="btn-tts-inline" data-tts="${esc(pt.pattern)}" title="Nghe phát âm">${ICONS.audio}</button>
                      <button class="btn-tts-inline" data-copy="${esc(pt.pattern)}" title="Sao chép">${ICONS.copy}</button>
                    </div>
                  </div>
                `).join('')}
              </div>
            </div>
          ` : ''}

          ${parsed.examples.length ? `
            <div style="margin-bottom:12px">
              <div style="font-size:11px;font-weight:700;color:var(--muted);text-transform:uppercase;margin-bottom:8px">Câu ví dụ vận dụng (Bấm loa nghe giọng Nhật bản xứ)</div>
              <div style="display:flex;flex-direction:column;gap:8px">
                ${parsed.examples.map(ex => `
                  <div class="phrase-copy-card">
                    <div style="display:flex;align-items:flex-start;gap:8px">
                      <span class="pill" style="flex-shrink:0;margin-top:2px">${esc(ex.num)}</span>
                      <span class="phrase-jp">${esc(ex.sentence)}</span>
                    </div>
                    <button class="btn-tts-inline" data-tts="${esc(ex.sentence.replace(/＿+/g, '、'))}" title="Nghe câu">${ICONS.audio}</button>
                  </div>
                `).join('')}
              </div>
            </div>
          ` : ''}

          ${parsed.noteText ? `
            <details>
              <summary style="cursor:pointer;font-weight:600;color:var(--indigo);font-size:13px">Xem giải thích chi tiết sắc thái từng mẫu</summary>
              <div class="explanation-box" style="margin-top:8px">${esc(parsed.noteText)}</div>
            </details>
          ` : ''}
        `}
      </div>
    `;

    container.querySelector('#expr-sec-select')?.addEventListener('change', e => {
      activeSecIdx = Number(e.target.value);
      draw();
    });

    const sInput = container.querySelector('#expr-search');
    if (sInput) {
      sInput.addEventListener('input', e => {
        search = e.target.value;
        activeSecIdx = 0;
        const pos = e.target.selectionStart;
        draw();
        const next = container.querySelector('#expr-search');
        if (next) { next.focus(); next.setSelectionRange(pos, pos); }
      });
    }

    container.querySelector('#expr-toggle-drill')?.addEventListener('click', () => {
      drillMode = !drillMode;
      showFullText = false;
      draw();
    });

    container.querySelectorAll('[data-drill-key]').forEach(btn => {
      btn.addEventListener('click', () => {
        drillChoices[btn.dataset.drillKey] = btn.dataset.drillPick;
        draw();
      });
    });

    container.querySelector('#expr-toggle-raw')?.addEventListener('click', () => {
      showFullText = !showFullText;
      draw();
    });

    container.querySelector('#expr-bm-btn')?.addEventListener('click', () => {
      const added = store.toggleBookmark({
        id: bmId,
        type: 'phrase',
        title: `Biểu đạt J1+: ${curSec.title}`,
        jp: parsed.patterns.map(p => `${p.key}. ${p.pattern}`).join(' / ') || curSec.title,
        note: parsed.descLine,
        route: 'knowledge',
        params: { tab: 'expressions' }
      });
      showToast(added ? 'Đã lưu nhóm biểu đạt vào Sổ tay' : 'Đã bỏ lưu');
      draw();
    });

    container.querySelectorAll('[data-tts]').forEach(btn => {
      btn.addEventListener('click', e => { e.stopPropagation(); speakJapanese(btn.dataset.tts); });
    });

    container.querySelectorAll('[data-copy]').forEach(btn => {
      btn.addEventListener('click', e => {
        e.stopPropagation();
        navigator.clipboard?.writeText(btn.dataset.copy);
        showToast('Đã sao chép mẫu câu');
      });
    });
  }

  initLoad();
}
