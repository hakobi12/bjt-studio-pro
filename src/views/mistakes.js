// Mistake Bank & SM-2 SRS Review Queue + Bookmarks + Anki CSV Export (Vietnamese-First)
import { ICONS } from '../core/icons.js';
import { reflowJapanese, formatExplanationHtml } from '../core/formatJp.js';
import { store, showToast } from '../core/store.js';
import { speakJapanese } from '../core/audioPlayer.js';
import { exportMistakesToAnki, exportBookmarksToAnki } from '../core/ankiExport.js';

function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function fmtNextReview(ts) {
  if (!ts || ts <= Date.now()) return 'Đến hạn ngay';
  const days = Math.ceil((ts - Date.now()) / 86400000);
  return days <= 1 ? 'Ngày mai' : `${days} ngày nữa`;
}

export function renderMistakes(container, _data, navigate, params = {}) {
  let tab = params.tab || 'srs'; // srs | mistakes | bookmarks
  let srsRevealed = false;
  const revealed = new Set();

  function onKey(e) {
    if (tab !== 'srs') return;
    if (['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) return;
    const due = store.getDueSrsItems();
    const cur = due[0];
    if (!cur) return;
    if (e.code === 'Space' && !srsRevealed) {
      e.preventDefault();
      srsRevealed = true;
      draw();
      return;
    }
    if (srsRevealed && ['1', '2', '3', '4'].includes(e.key)) {
      e.preventDefault();
      rateCurrent(cur, Number(e.key));
    }
  }

  function rateCurrent(cur, quality) {
    const res = store.reviewSrsItem(cur.bucket, cur.key, quality);
    const labels = { 1: 'Quên (ôn lại sau 10 phút)', 2: `Khó (ôn sau ${res?.interval || 1} ngày)`, 3: `Tốt (ôn sau ${res?.interval || 1} ngày)`, 4: `Dễ (ôn sau ${res?.interval || 3} ngày)` };
    showToast(`Đã lưu lịch ôn: ${labels[quality]}`);
    srsRevealed = false;
    draw();
  }

  document.addEventListener('keydown', onKey);

  function draw() {
    const st = store.getState();
    const due = store.getDueSrsItems();
    const mistakes = Object.values(st.mistakeBank).sort((a, b) => (a.nextReviewAt || 0) - (b.nextReviewAt || 0));
    const bookmarks = Object.values(st.bookmarks).sort((a, b) => (a.nextReviewAt || 0) - (b.nextReviewAt || 0));
    const cur = due[0];

    const TRAP_META = {
      double_keigo: { label: 'Bẫy Kính ngữ kép', skill: 'phone' },
      uchi_soto: { label: 'Bẫy ウチ・ソト', skill: 'phone' },
      sonkei_kenjo: { label: 'Tôn kính / Khiêm nhường', skill: 'reading' },
      cushion_polite: { label: 'Từ đệm & Từ chối', skill: 'phone' },
      phone_etiquette: { label: 'Đối ứng Điện thoại', skill: 'phone' },
      email_doc: { label: 'Email & Văn bản', skill: 'reading' },
      chart_data: { label: 'Biểu đồ Part 2', skill: 'listening_mix' },
      listening_scene: { label: 'Nghe tình huống', skill: 'listening_mix' },
      grammar_vocab: { label: 'Ngữ pháp & Sắc thái', skill: 'reading' }
    };
    const trapCounts = {};
    for (const m of mistakes) {
      let tags = Array.isArray(m.tags) && m.tags.length ? m.tags : [];
      if (!tags.length) {
        const hay = `${m.source || ''} ${m.section || ''} ${m.question || ''} ${m.explanation || ''}`;
        if (/ウチ|ソト|社内|社外|弊社|貴社/.test(hay)) tags = ['uchi_soto'];
        else if (/二重敬語|おっしゃられ|ご覧になられ/.test(hay)) tags = ['double_keigo'];
        else if (/尊敬|謙譲|拝見|伺う/.test(hay)) tags = ['sonkei_kenjo'];
        else if (/電話|取り次/.test(hay)) tags = ['phone_etiquette'];
        else if (/メール|宛名/.test(hay)) tags = ['email_doc'];
        else if (/Part 2|聴読解|グラフ/.test(hay)) tags = ['chart_data'];
        else tags = ['grammar_vocab'];
      }
      tags.forEach(t => { if (TRAP_META[t]) trapCounts[t] = (trapCounts[t] || 0) + 1; });
    }
    const topTraps = Object.entries(trapCounts).sort((a, b) => b[1] - a[1]).slice(0, 4);

    container.innerHTML = `
      <div class="page-header">
        <div>
          <h1 class="page-title">Sổ tay của tôi (Câu sai &amp; Thẻ đã lưu)</h1>
          <p class="page-desc">Tự động nhắc ôn lại các câu từng nhầm và mẫu câu Kính ngữ / Điện thoại / Email bạn đã lưu.</p>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <button class="btn btn-primary btn-sm" id="mb-export-mistakes">${ICONS.download} Xuất Anki (Câu sai)</button>
          <button class="btn btn-sm" id="mb-export-bm">${ICONS.download} Xuất Anki (Đã lưu)</button>
        </div>
      </div>

      <div class="tab-bar">
        <button class="tab-btn ${tab === 'srs' ? 'active' : ''}" data-tab="srs">Cần ôn hôm nay (${due.length})</button>
        <button class="tab-btn ${tab === 'mistakes' ? 'active' : ''}" data-tab="mistakes">Danh sách câu sai (${mistakes.length})</button>
        <button class="tab-btn ${tab === 'bookmarks' ? 'active' : ''}" data-tab="bookmarks">Mẫu câu đã lưu (${bookmarks.length})</button>
      </div>

      ${topTraps.length ? `
        <div class="card" style="padding:12px 14px;margin-bottom:14px;background:var(--bg-subtle);display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap">
          <div style="font-size:12.5px;font-weight:700;color:var(--ink-2)">Bẫy hay sai nhất — Luyện xoáy sâu:</div>
          <div style="display:flex;gap:6px;flex-wrap:wrap">
            ${topTraps.map(([tag, cnt]) => `
              <button class="btn btn-sm" data-drill-trap="${tag}" data-drill-skill="${TRAP_META[tag].skill}">
                <span>${esc(TRAP_META[tag].label)}</span>
                <span class="pill pill-vermilion mono" style="padding:0 6px;font-size:10.5px">${cnt}</span>
              </button>
            `).join('')}
          </div>
        </div>
      ` : ''}

      ${tab === 'srs' ? `
        ${!cur
          ? `<div class="empty-state">
              <div>Tuyệt vời! Bạn đã ôn xong toàn bộ câu đến hạn hôm nay.</div>
              <div style="display:flex;gap:8px;flex-wrap:wrap">
                <button class="btn btn-primary btn-sm" id="mb-go-practice">${ICONS.check} Luyện nhanh 10 câu</button>
                <button class="btn btn-sm" id="mb-go-exam">${ICONS.exam} Làm đề Thi thử CBT</button>
              </div>
            </div>`
          : `<div class="fc3d-shell">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:12px;flex-wrap:wrap">
                <div style="display:flex;gap:6px;align-items:center">
                  <span class="pill pill-indigo">Còn ${due.length} thẻ đến hạn</span>
                  <span class="pill">${esc(cur.section || cur.title || 'Ôn tập')}</span>
                </div>
                <div style="display:flex;gap:6px;align-items:center">
                  <button class="btn btn-sm btn-ghost" id="srs-tts-btn">${ICONS.audio} Nghe tiếng Nhật</button>
                  <span style="font-size:12px;color:var(--muted)">Space: Lật thẻ • 1–4: Chấm nhớ</span>
                </div>
              </div>

              <div class="fc3d-scene" id="srs-flip-card" role="button" tabindex="0" aria-label="Bấm để lật thẻ Flashcard">
                <div class="fc3d-card ${srsRevealed ? 'is-flipped' : ''}">
                  <div class="fc3d-face fc3d-front card">
                    <div class="fc3d-corner-tag">MẶT TRƯỚC • Bấm để lật thẻ</div>
                    ${cur.passage ? `<div class="jp-prompt" style="margin-bottom:10px;font-size:14.5px">${esc(reflowJapanese(cur.passage))}</div>` : ''}
                    <div class="jp-prompt" style="font-size:17px">${esc(reflowJapanese(cur.question || cur.front || cur.jp || cur.title))}</div>
                    ${Array.isArray(cur.options) && cur.options.length ? `
                      <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin-top:12px;font-family:var(--font-jp-ui);font-size:13.5px">
                        ${cur.options.map((o, i) => `
                          <div style="padding:8px 10px;border-radius:6px;border:1px solid var(--border);background:var(--bg-subtle)">
                            <b>${i + 1}.</b> ${esc(o)}
                          </div>
                        `).join('')}
                      </div>
                    ` : ''}
                    <div style="margin-top:18px;text-align:center">
                      <button class="btn btn-primary" id="srs-reveal-btn" type="button">Lật xem đáp án &amp; giải thích (Space)</button>
                    </div>
                  </div>

                  <div class="fc3d-face fc3d-back card">
                    <div class="fc3d-corner-tag" style="color:var(--matcha)">MẶT SAU • ĐÁP ÁN &amp; GIẢI THÍCH</div>
                    ${cur.answer_text ? `<div style="font-weight:700;color:var(--matcha);font-size:16px;margin-bottom:8px;font-family:var(--font-jp)">◎ Đáp án ${cur.answer}: ${esc(cur.answer_text)}</div>` : ''}
                    <div class="explanation-box" style="margin-top:0">${formatExplanationHtml(cur.explanation || cur.back || cur.note || cur.vi || '')}</div>
                    <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin-top:16px">
                      <button class="btn btn-vermilion" data-rate="1" type="button">1. Quên</button>
                      <button class="btn btn-ocher" data-rate="2" type="button">2. Khó</button>
                      <button class="btn btn-matcha" data-rate="3" type="button">3. Tốt</button>
                      <button class="btn btn-primary" data-rate="4" type="button">4. Dễ</button>
                    </div>
                  </div>
                </div>
              </div>
            </div>`
        }
      ` : ''}

      ${tab === 'mistakes' ? `
        ${mistakes.length === 0
          ? `<div class="empty-state">
              <div>Chưa có câu sai nào. Mọi câu làm sai trong lúc Luyện tập hoặc Thi thử sẽ tự động lưu vào đây.</div>
              <div style="display:flex;gap:8px;flex-wrap:wrap">
                <button class="btn btn-primary btn-sm" id="mb-go-practice">${ICONS.check} Vào Luyện tập</button>
                <button class="btn btn-sm" id="mb-go-exam">${ICONS.exam} Vào Thi thử CBT</button>
              </div>
            </div>`
          : `<div style="display:flex;flex-direction:column;gap:14px">
              ${mistakes.map(m => {
                const showAns = revealed.has(m.qKey);
                return `
                  <div class="card">
                    <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:10px;flex-wrap:wrap">
                      <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap">
                        <span class="pill pill-vermilion">Sai ${m.wrongCount || 1} lần</span>
                        <span class="pill pill-indigo">${fmtNextReview(m.nextReviewAt)}</span>
                        <span class="pill">${esc(m.section)}</span>
                      </div>
                      <div style="display:flex;gap:6px">
                        <button class="btn btn-sm" data-toggle-ans="${esc(m.qKey)}">${showAns ? 'Ẩn đáp án' : 'Xem đáp án'}</button>
                        <button class="btn btn-sm btn-ghost" data-remove="${esc(m.qKey)}">${ICONS.check} Đã thuộc</button>
                      </div>
                    </div>
                    <div class="jp-prompt">${esc(reflowJapanese(m.question))}</div>
                    ${showAns ? `<div class="explanation-box"><b>Đáp án ${m.answer}: ${esc(m.answer_text)}</b>${formatExplanationHtml(m.explanation || '')}</div>` : ''}
                  </div>
                `;
              }).join('')}
            </div>`
        }
      ` : ''}

      ${tab === 'bookmarks' ? `
        ${bookmarks.length === 0
          ? `<div class="empty-state">
              <div>Chưa có câu nào được đánh dấu. Bấm "Lưu ôn lại" khi học để tạo sổ tay ghi nhớ riêng.</div>
              <button class="btn btn-primary btn-sm" id="mb-go-practice">${ICONS.check} Vào Luyện tập</button>
            </div>`
          : `<div style="display:flex;flex-direction:column;gap:12px">
              ${bookmarks.map(b => {
                const frontText = b.front || b.jp || b.title || '';
                const backText = b.back || b.note || b.vi || '';
                return `
                <div class="card">
                  <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;flex-wrap:wrap;gap:6px">
                    <div style="display:flex;gap:6px;flex-wrap:wrap">
                      <span class="pill pill-ocher">${esc(b.title || 'Thẻ đã lưu')}</span>
                      <span class="pill pill-indigo">${fmtNextReview(b.nextReviewAt)}</span>
                    </div>
                    <div style="display:flex;gap:6px">
                      ${frontText ? `<button class="btn btn-sm btn-ghost" data-tts-bm="${esc(frontText)}">${ICONS.audio} Nghe</button>` : ''}
                      <button class="btn btn-sm btn-ghost" data-unbm="${esc(b.id)}">${ICONS.trash} Bỏ lưu</button>
                    </div>
                  </div>
                  <div class="jp-prompt" style="margin-bottom:${backText ? '10px' : '0'}">${esc(reflowJapanese(frontText))}</div>
                  ${backText ? `<div class="explanation-box">${esc(reflowJapanese(backText))}</div>` : ''}
                </div>
              `;
              }).join('')}
            </div>`
        }
      ` : ''}
    `;

    container.querySelector('#mb-export-mistakes').addEventListener('click', () => exportMistakesToAnki(store.getState().mistakeBank));
    container.querySelector('#mb-export-bm').addEventListener('click', () => exportBookmarksToAnki(store.getState().bookmarks));
    container.querySelector('#mb-go-practice')?.addEventListener('click', () => navigate?.('practice'));
    container.querySelector('#mb-go-exam')?.addEventListener('click', () => navigate?.('exam'));
    container.querySelectorAll('[data-drill-trap]').forEach(b => b.addEventListener('click', () => {
      navigate?.('practice', { skill: b.dataset.drillSkill, tag: b.dataset.drillTrap });
    }));
    container.querySelectorAll('[data-tab]').forEach(b => b.addEventListener('click', () => { tab = b.dataset.tab; srsRevealed = false; draw(); }));
    container.querySelector('#srs-reveal-btn')?.addEventListener('click', (e) => { e.stopPropagation(); srsRevealed = true; draw(); });
    container.querySelector('#srs-flip-card')?.addEventListener('click', (e) => {
      if (e.target.closest('[data-rate]')) return;
      srsRevealed = !srsRevealed;
      draw();
    });
    container.querySelector('#srs-tts-btn')?.addEventListener('click', (e) => {
      e.stopPropagation();
      if (cur) speakJapanese(cur.question || cur.front || cur.jp || cur.answer_text || '');
    });
    container.querySelectorAll('[data-rate]').forEach(b => b.addEventListener('click', (e) => { e.stopPropagation(); cur && rateCurrent(cur, Number(b.dataset.rate)); }));
    container.querySelectorAll('[data-toggle-ans]').forEach(b => b.addEventListener('click', () => {
      const k = b.dataset.toggleAns;
      if (revealed.has(k)) revealed.delete(k); else revealed.add(k);
      draw();
    }));
    container.querySelectorAll('[data-remove]').forEach(b => b.addEventListener('click', () => {
      store.removeMistake(b.dataset.remove);
      showToast('Đã đánh dấu thuộc & gỡ khỏi danh sách ôn.');
      draw();
    }));
    container.querySelectorAll('[data-tts-bm]').forEach(b => b.addEventListener('click', () => speakJapanese(b.dataset.ttsBm)));
    container.querySelectorAll('[data-unbm]').forEach(b => b.addEventListener('click', () => {
      store.toggleBookmark({ id: b.dataset.unbm });
      draw();
    }));
  }

  draw();
  return () => document.removeEventListener('keydown', onKey);
}
