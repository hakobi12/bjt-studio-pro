// Global Omni-Search Modal (Ctrl+K) across all 15 BJT JSON Books
import { loadAllBooksForSearch } from './dataLoader.js';
import { ICONS } from './icons.js';

function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function makeSnippet(text, query) {
  const str = String(text || '');
  const idx = str.toLowerCase().indexOf(query.toLowerCase());
  if (idx < 0) return str.slice(0, 140);
  const start = Math.max(0, idx - 45);
  const end = Math.min(str.length, idx + query.length + 85);
  const prefix = start > 0 ? '…' : '';
  const suffix = end < str.length ? '…' : '';
  return prefix + str.slice(start, end).replace(/\n/g, ' ') + suffix;
}

let cachedCorpus = null;

function buildCorpus(loaded) {
  const items = [];
  for (const { entry, data } of loaded) {
    const bookTitle = entry.title;
    if (entry.id === '01_phone' && Array.isArray(data.units)) {
      data.units.forEach(u => {
        items.push({
          bookId: entry.id, bookTitle, route: 'phone',
          label: `Unit ${u.unit}: ${u.title}`,
          text: `${u.key_sentence}\n${(u.points || []).join(' ')}\n${u.scripts_roleplay_and_notes || ''}\n${u.vocabulary || ''}`
        });
      });
    } else if (entry.id === '02_email') {
      (data.idiom_groups_11 || []).forEach(g => {
        items.push({ bookId: entry.id, bookTitle, route: 'email', label: `Email mẫu câu #${g.id}: ${g.title}`, text: g.expressions });
      });
      (data.chapters || []).forEach(c => {
        items.push({ bookId: entry.id, bookTitle, route: 'email', label: c.title, text: c.content });
      });
    } else if (entry.id === '03_keigo_guide') {
      (data.chapter3_qas || []).forEach(q => {
        items.push({ bookId: entry.id, bookTitle, route: 'keigo', label: `敬語 Q${q.question_no}`, text: `${q.question}\n${q.explanation}` });
      });
      items.push({ bookId: entry.id, bookTitle, route: 'keigo', label: '5 loại Kính ngữ (Chương 2)', text: data.chapter2_5_types_system });
    } else if (entry.id === '04_dokkai_yellow' && Array.isArray(data.sections)) {
      data.sections.forEach(sec => {
        (sec.questions || []).forEach(q => {
          items.push({
            bookId: entry.id, bookTitle, route: 'dokkai',
            label: `${sec.name} — Câu ${q.id}`,
            text: `${q.passage || ''}\n${q.question}\n${(q.options || []).join(' ')}\n${q.explanation || ''}`
          });
        });
      });
    } else if (Array.isArray(data.sections)) {
      data.sections.forEach(sec => {
        items.push({ bookId: entry.id, bookTitle, route: 'library', secId: sec.section_id, label: sec.title, text: sec.content });
      });
    } else if (Array.isArray(data.documents)) {
      data.documents.forEach(doc => {
        (doc.sections || []).forEach(sec => {
          items.push({ bookId: entry.id, bookTitle, route: 'listening', secId: sec.section_id, label: `${doc.filename} — ${sec.title}`, text: sec.content });
        });
      });
    }
  }
  return items;
}

export function initOmniSearch(manifest, navigate) {
  const modal = document.createElement('div');
  modal.id = 'omni-modal';
  modal.style.cssText = 'display:none;position:fixed;inset:0;z-index:80;background:rgba(20,19,17,0.55);backdrop-filter:blur(4px);padding:64px 16px 24px;overflow-y:auto;';
  modal.innerHTML = `
    <div style="max-width:720px;margin:0 auto;background:var(--surface);border:1px solid var(--border-strong);border-radius:16px;box-shadow:var(--shadow-lg);overflow:hidden">
      <div style="display:flex;align-items:center;gap:10px;padding:14px 18px;border-bottom:1px solid var(--border)">
        <span style="color:var(--indigo)">${ICONS.dokkai}</span>
        <input id="omni-input" type="search" placeholder="Tìm xuyên 15 đầu sách BJT (vd: させていただく, ご査収, どころじゃない, 保留)..." style="flex:1;border:none;background:transparent;font-size:15px;outline:none">
        <button class="btn btn-sm btn-ghost" id="omni-close">ESC</button>
      </div>
      <div id="omni-results" style="max-height:62vh;overflow-y:auto;padding:12px 16px">
        <div style="padding:24px;text-align:center;color:var(--muted);font-size:13.5px">Nhập từ khóa tiếng Nhật hoặc tiếng Việt để tra cứu đồng thời toàn bộ 15 cuốn sách BJT.</div>
      </div>
    </div>
  `;
  document.body.appendChild(modal);

  const input = modal.querySelector('#omni-input');
  const resultsEl = modal.querySelector('#omni-results');

  async function open() {
    modal.style.display = 'block';
    input.focus();
    if (!cachedCorpus) {
      resultsEl.innerHTML = `<div style="padding:24px;text-align:center;color:var(--muted)">Đang nạp chỉ mục 15 cuốn sách (~2.9 MB)...</div>`;
      const loaded = await loadAllBooksForSearch(manifest);
      cachedCorpus = buildCorpus(loaded);
      resultsEl.innerHTML = `<div style="padding:24px;text-align:center;color:var(--muted)">Đã sẵn sàng tra cứu <b>${cachedCorpus.length}</b> mục từ 15 đầu sách BJT.</div>`;
    }
  }

  function close() {
    modal.style.display = 'none';
  }

  modal.addEventListener('click', e => { if (e.target === modal) close(); });
  modal.querySelector('#omni-close').addEventListener('click', close);

  document.addEventListener('keydown', e => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      open();
    } else if (e.key === 'Escape' && modal.style.display === 'block') {
      close();
    }
  });

  input.addEventListener('input', () => {
    const q = input.value.trim();
    if (!cachedCorpus || q.length < 2) {
      resultsEl.innerHTML = `<div style="padding:24px;text-align:center;color:var(--muted)">Nhập ít nhất 2 ký tự để tìm kiếm...</div>`;
      return;
    }
    const qLow = q.toLowerCase();
    const hits = [];
    for (const item of cachedCorpus) {
      if (item.text.toLowerCase().includes(qLow) || item.label.toLowerCase().includes(qLow)) {
        hits.push(item);
        if (hits.length >= 40) break;
      }
    }
    if (!hits.length) {
      resultsEl.innerHTML = `<div style="padding:24px;text-align:center;color:var(--muted)">Không tìm thấy kết quả nào cho "${esc(q)}".</div>`;
      return;
    }
    resultsEl.innerHTML = `
      <div style="font-size:12px;color:var(--muted);margin-bottom:8px">Tìm thấy ${hits.length}${hits.length === 40 ? '+' : ''} kết quả</div>
      <div style="display:flex;flex-direction:column;gap:8px">
        ${hits.map((h, i) => `
          <button class="card card-hover" data-hit="${i}" style="text-align:left;padding:12px 14px">
            <div style="display:flex;justify-content:space-between;gap:8px;align-items:center;margin-bottom:4px">
              <span class="pill pill-indigo">${esc(h.bookTitle)}</span>
              <span style="font-size:12px;color:var(--muted)">${esc(h.label)}</span>
            </div>
            <div style="font-family:var(--font-jp);font-size:13.5px;color:var(--ink-2);line-height:1.6">${esc(makeSnippet(h.text, q))}</div>
          </button>
        `).join('')}
      </div>
    `;
    resultsEl.querySelectorAll('[data-hit]').forEach(btn => {
      btn.addEventListener('click', () => {
        const h = hits[Number(btn.dataset.hit)];
        close();
        navigate(h.route, { bookId: h.bookId, search: q });
      });
    });
  });

  return { open, close };
}
