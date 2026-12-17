// Keigo Guide View — 敬語の指針 (文化審議会答申: 5 Categories + 36 Q&As)
import { ICONS } from '../core/icons.js';
import { speakJapanese } from '../core/audioPlayer.js';
import { launchReflexDrill } from '../core/reflexDrill.js';
import { store, showToast } from '../core/store.js';
import { reflowJapanese } from '../core/formatJp.js';

function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function fmt(s) {
  return esc(reflowJapanese(s));
}

export function renderKeigo(container, data, navigate) {
  let tab = 'qa'; // qa | system | philosophy
  let search = '';
  const openSet = new Set([1]);

  function draw() {
    const qas = (data.keigo.chapter3_qas || []).filter(q => {
      if (!search) return true;
      return `${q.question_no} ${q.question} ${q.explanation}`.toLowerCase().includes(search.toLowerCase());
    });

    container.innerHTML = `
      <div class="page-header">
        <div>
          <h1 class="page-title">Hướng dẫn Kính ngữ chuẩn (敬語の指針)</h1>
          <p class="page-desc">Tài liệu chuẩn Bộ Văn hóa Nhật Bản về hệ thống 5 loại Kính ngữ và 36 tình huống xử lý thực tế trong BJT.</p>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          ${navigate ? `<button class="btn btn-sm btn-primary" id="keigo-practice-btn">${ICONS.check} Luyện 62 câu NG/OK</button>` : ''}
          <button class="btn btn-sm btn-vermilion" id="keigo-reflex-btn">${ICONS.exam} Luyện phản xạ 60 giây</button>
        </div>
      </div>

      <div class="tab-bar">
        <button class="tab-btn ${tab === 'qa' ? 'active' : ''}" data-tab="qa">36 Tình huống hỏi đáp (${data.keigo.chapter3_qas.length})</button>
        <button class="tab-btn ${tab === 'system' ? 'active' : ''}" data-tab="system">Chương 2: Hệ thống 5 loại Kính ngữ</button>
        <button class="tab-btn ${tab === 'philosophy' ? 'active' : ''}" data-tab="philosophy">Chương 1: Triết lý Kính ngữ</button>
      </div>

      ${tab === 'qa' ? `
        <div class="toolbar">
          <input class="search-input" id="keigo-search" type="search" placeholder="Tìm tình huống (vd: いただく, させていただく, ご〜, 社外...)" value="${esc(search)}">
        </div>
        <div>
          ${qas.map(q => {
            const isOpen = openSet.has(q.question_no);
            return `
              <div class="accordion-item ${isOpen ? 'open' : ''}" data-qno="${q.question_no}">
                <button class="accordion-header">
                  <span style="display:flex;align-items:flex-start;gap:10px">
                    <span class="pill pill-indigo" style="flex-shrink:0">Q${q.question_no}</span>
                    <span style="font-family:var(--font-jp);line-height:1.6">${fmt(q.question)}</span>
                  </span>
                  <span style="flex-shrink:0;transform:${isOpen ? 'rotate(180deg)' : 'none'};transition:transform 0.15s">${ICONS.chevron}</span>
                </button>
                <div class="accordion-body">
                  <div style="display:flex;justify-content:flex-end;gap:8px;flex-wrap:wrap;margin:10px 0 6px">
                    <button class="btn btn-sm btn-ghost" data-speak-qa="${q.question_no}">${ICONS.audio} Đọc câu hỏi</button>
                    <button class="btn btn-sm ${store.getState().bookmarks?.['keigo_q' + q.question_no] ? 'btn-primary' : ''}" data-bm-qa="${q.question_no}">
                      ${store.getState().bookmarks?.['keigo_q' + q.question_no] ? ICONS.bookmarkFilled : ICONS.bookmark} Lưu Bookmark
                    </button>
                  </div>
                  <div class="jp-text">${fmt(q.explanation)}</div>
                </div>
              </div>
            `;
          }).join('') || `<div class="empty-state">Không tìm thấy tình huống phù hợp.</div>`}
        </div>
      ` : ''}

      ${tab === 'system' ? `
        <div class="card">
          <h2 style="margin:0 0 14px;font-family:var(--font-serif);font-size:20px">Chương 2: Hệ thống 5 loại Kính ngữ (第2章 敬語の仕組み)</h2>
          <div class="jp-text">${fmt(data.keigo.chapter2_5_types_system)}</div>
        </div>
      ` : ''}

      ${tab === 'philosophy' ? `
        <div class="card">
          <h2 style="margin:0 0 14px;font-family:var(--font-serif);font-size:20px">Chương 1: Triết lý &amp; Cách dùng Kính ngữ (第1章 敬語についての考え方)</h2>
          <div class="jp-text">${fmt(data.keigo.chapter1_philosophy)}</div>
        </div>
      ` : ''}
    `;

    container.querySelector('#keigo-practice-btn')?.addEventListener('click', () => navigate?.('practice', { bankId: '07_keigo_1min_quiz' }));
    container.querySelectorAll('[data-bm-qa]').forEach(btn => {
      btn.addEventListener('click', () => {
        const qno = Number(btn.dataset.bmQa);
        const item = (data.keigo.chapter3_qas || []).find(x => x.question_no === qno);
        if (!item) return;
        const added = store.toggleBookmark({
          id: 'keigo_q' + qno,
          type: 'phrase',
          source: `Sách #03 • Kính ngữ Q${qno}`,
          level: 'J1–J1+',
          title: item.question,
          jp: item.question,
          explanation: item.explanation,
          route: 'keigo'
        });
        showToast(added ? 'Đã lưu Q&A Kính ngữ vào Bookmark' : 'Đã bỏ Bookmark');
        draw();
      });
    });
    container.querySelector('#keigo-reflex-btn')?.addEventListener('click', () => launchReflexDrill(data.manifest, '07_keigo_1min_quiz'));
    container.querySelectorAll('[data-tab]').forEach(b => b.addEventListener('click', () => { tab = b.dataset.tab; draw(); }));
    container.querySelector('#keigo-search')?.addEventListener('input', e => { search = e.target.value; draw(); });

    container.querySelectorAll('[data-qno]').forEach(item => {
      const qno = Number(item.dataset.qno);
      item.querySelector('.accordion-header').addEventListener('click', () => {
        if (openSet.has(qno)) openSet.delete(qno);
        else openSet.add(qno);
        draw();
      });
      item.querySelector('[data-speak-qa]')?.addEventListener('click', e => {
        e.stopPropagation();
        const q = (data.keigo.chapter3_qas || []).find(x => x.question_no === qno);
        if (q) speakJapanese(q.question, `敬語 Q${qno}`);
      });
    });
  }

  draw();
}
