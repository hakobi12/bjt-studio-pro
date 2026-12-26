// Global Omni-Search & Command Palette (Ctrl+K) — Supports 15-book search AND '>' quick commands
import { loadAllBooksForSearch, loadQuizById } from './dataLoader.js';
import { store, showToast } from './store.js';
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
  return (start > 0 ? '…' : '') + str.slice(start, end).replace(/\n/g, ' ') + (end < str.length ? '…' : '');
}

let cachedCorpus = null;

function buildCorpus(loaded) {
  const items = [];
  for (const { entry, data } of loaded) {
    const bookTitle = entry.title;
    if (entry.id === '01_phone' && Array.isArray(data.units)) {
      data.units.forEach(u => items.push({
        bookId: entry.id, bookTitle, route: 'phone', label: `Unit ${u.unit}: ${u.title}`,
        text: `${u.key_sentence}\n${(u.points || []).join(' ')}\n${u.scripts_roleplay_and_notes || ''}\n${u.vocabulary || ''}`
      }));
    } else if (entry.id === '02_email') {
      (data.idiom_groups_11 || []).forEach(g => items.push({ bookId: entry.id, bookTitle, route: 'email', label: `Email #${g.id}: ${g.title}`, text: g.expressions }));
      (data.chapters || []).forEach(c => items.push({ bookId: entry.id, bookTitle, route: 'email', label: c.title, text: c.content }));
    } else if (entry.id === '03_keigo_guide') {
      (data.chapter3_qas || []).forEach(q => items.push({ bookId: entry.id, bookTitle, route: 'keigo', label: `敬語 Q${q.question_no}`, text: `${q.question}\n${q.explanation}` }));
      items.push({ bookId: entry.id, bookTitle, route: 'keigo', label: '5 loại Kính ngữ (Chương 2)', text: data.chapter2_5_types_system });
    } else if (entry.id === '04_dokkai_yellow' && Array.isArray(data.sections)) {
      data.sections.forEach(sec => (sec.questions || []).forEach(q => items.push({
        bookId: entry.id, bookTitle, route: 'dokkai', label: `${sec.name} — Câu ${q.id}`,
        text: `${q.passage || ''}\n${q.question}\n${(q.options || []).join(' ')}\n${q.explanation || ''}`
      })));
    } else if (entry.id === '16_workplace_manner') {
      (data.scenes || []).forEach(sc => items.push({
        bookId: entry.id, bookTitle, route: 'knowledge', params: { tab: 'manner', mode: 'scenes' },
        label: `Tình huống #${sc.num}: ${sc.title}`,
        text: `${sc.context}\n${(sc.turns || []).map(t => t.text).join('\n')}\n${sc.question || ''}`
      }));
      (data.mannerRules || []).forEach(r => items.push({
        bookId: entry.id, bookTitle, route: 'knowledge', params: { tab: 'manner', mode: 'rules' },
        label: `Tác phong: ${r.title}`,
        text: (r.points || []).join(' ')
      }));
    } else if (entry.id === '14_jp_expression_500' && Array.isArray(data.sections)) {
      data.sections.forEach(sec => items.push({ bookId: entry.id, bookTitle, route: 'knowledge', params: { tab: 'expressions' }, label: sec.title, text: sec.content }));
    } else if (entry.id === '13_business_jp_handbook' && Array.isArray(data.sections)) {
      data.sections.forEach(sec => items.push({ bookId: entry.id, bookTitle, route: 'knowledge', params: { tab: 'email' }, label: sec.title, text: sec.content }));
    } else if (Array.isArray(data.sections)) {
      data.sections.forEach(sec => items.push({ bookId: entry.id, bookTitle, route: 'knowledge', params: { tab: 'keigo' }, label: sec.title, text: sec.content }));
    } else if (Array.isArray(data.documents)) {
      data.documents.forEach(doc => (doc.sections || []).forEach(sec => items.push({
        bookId: entry.id, bookTitle, route: 'listening', secId: sec.section_id, label: `${doc.filename} — ${sec.title}`, text: sec.content
      })));
    }
  }
  return items;
}

export function initOmniSearch(manifest, navigate) {
  const COMMANDS = [
    { cmd: '> roadmap', desc: 'Mở Lộ trình học BJT (4 chặng J2 → J1+)', run: () => navigate('roadmap') },
    { cmd: '> practice', desc: 'Mở Ngân hàng Bài tập theo kỹ năng', run: () => navigate('practice') },
    { cmd: '> exam', desc: 'Mở phòng Thi thử CBT Pearson VUE', run: () => navigate('exam') },
    { cmd: '> sprint', desc: 'Bắt đầu ngay Luyện nhanh Đọc hiểu 15 câu / 20p', run: () => navigate('exam', { autoSprint: true }) },
    { cmd: '> srs', desc: 'Vào mục Ôn câu sai hôm nay', run: () => navigate('mistakes', { tab: 'srs' }) },
    { cmd: '> bookmarks', desc: 'Mở Bookmark của tôi (Danh sách & Flashcard)', run: () => navigate('bookmarks') },
    { cmd: '> listening', desc: 'Mở Phòng Nghe & Shadowing (334 bài)', run: () => navigate('listening') },
    { cmd: '> manner', desc: 'Mở Tác phong & 45 Tình huống Công sở', run: () => navigate('knowledge', { tab: 'manner' }) },
    { cmd: '> dokkai', desc: 'Mở Đọc hiểu Thương mại (90 câu)', run: () => navigate('dokkai') },
    { cmd: '> porcelain', desc: 'Đổi màu: Apple Porcelain & Deep Teal', run: () => { store.setPalette('porcelain'); showToast('Đã đổi sang Porcelain & Deep Teal'); } },
    { cmd: '> obsidian', desc: 'Đổi màu: Executive Obsidian & Gold', run: () => { store.setPalette('obsidian'); showToast('Đã đổi sang Obsidian & Gold'); } },
    { cmd: '> placement', desc: 'Làm Bài Test Đầu Vào 10 Phút', run: () => navigate('placement') },
    { cmd: '> ai', desc: 'Mở VIP AI Sửa Email & Phỏng vấn', run: () => navigate('ai-coach') },
    { cmd: '> landing', desc: 'Mở Trang Giới thiệu & Bảng giá Pro', run: () => navigate('landing') },
    { cmd: '> iris', desc: 'Đổi màu: Midnight Iris', run: () => { store.setPalette('iris'); showToast('Đã đổi sang Midnight Iris'); } },
    { cmd: '> kyoto', desc: 'Đổi màu: Kyoto Pine & Bronze', run: () => { store.setPalette('kyoto'); showToast('Đã đổi sang Kyoto Pine & Bronze'); } },
    { cmd: '> royal', desc: 'Đổi màu: Royal Crisp Blue', run: () => { store.setPalette('royal'); showToast('Đã đổi sang Royal Crisp Blue'); } },
    { cmd: '> dark', desc: 'Bật giao diện Tối (Charcoal Ink)', run: () => { store.setTheme('dark'); showToast('Đã chuyển Dark Mode.'); } },
    { cmd: '> light', desc: 'Bật giao diện Sáng (Washi Paper)', run: () => { store.setTheme('light'); showToast('Đã chuyển Light Mode.'); } },
    { cmd: '> focus', desc: 'Thu gọn / Mở rộng Sidebar (Focus Mode)', run: () => store.toggleSidebarCollapsed() },
    { cmd: '> backup', desc: 'Xuất file Backup JSON tiến độ học', run: () => store.exportBackupJson() }
  ];

  const modal = document.createElement('div');
  modal.id = 'omni-modal';
  modal.style.cssText = 'display:none;position:fixed;inset:0;z-index:80;background:rgba(20,19,17,0.55);padding:64px 16px 24px;overflow-y:auto;';
  modal.innerHTML = `
    <div style="max-width:720px;margin:0 auto;background:var(--surface);border:1px solid var(--border-strong);border-radius:12px;overflow:hidden">
      <div style="display:flex;align-items:center;gap:10px;padding:12px 16px;border-bottom:1px solid var(--border)">
        <span style="color:var(--indigo);display:grid;place-items:center">${ICONS.search}</span>
        <input id="omni-input" type="search" placeholder="Tìm nhanh toàn bộ học liệu hoặc gõ '>' chạy lệnh (> exam, > manner, > obsidian, > dark)..." style="flex:1;border:none;background:transparent;font-size:14.5px;outline:none">
        <button class="btn btn-sm btn-ghost" id="omni-close">ESC</button>
      </div>
      <div id="omni-results" style="max-height:62vh;overflow-y:auto;padding:12px 16px"></div>
    </div>
  `;
  document.body.appendChild(modal);

  const input = modal.querySelector('#omni-input');
  const resultsEl = modal.querySelector('#omni-results');

  function renderResults() {
    const q = input.value.trim();
    if (q.startsWith('>')) {
      const qLow = q.toLowerCase();
      const matched = COMMANDS.filter(c => c.cmd.includes(qLow) || c.desc.toLowerCase().includes(qLow.slice(1).trim()));
      resultsEl.innerHTML = `
        <div style="font-size:11.5px;color:var(--muted);margin-bottom:8px">Lệnh nhanh (Command Palette)</div>
        <div style="display:flex;flex-direction:column;gap:6px">
          ${matched.map((c, i) => `
            <button class="card card-hover" data-cmd="${i}" style="display:flex;justify-content:space-between;align-items:center;padding:10px 14px;text-align:left">
              <strong style="color:var(--indigo);font-family:monospace">${esc(c.cmd)}</strong>
              <span style="font-size:13px;color:var(--ink-2)">${esc(c.desc)}</span>
            </button>
          `).join('') || `<div style="padding:18px;text-align:center;color:var(--muted)">Không có lệnh khớp.</div>`}
        </div>
      `;
      resultsEl.querySelectorAll('[data-cmd]').forEach(btn => {
        btn.addEventListener('click', () => {
          close();
          matched[Number(btn.dataset.cmd)]?.run();
        });
      });
      return;
    }

    if (!cachedCorpus || q.length < 2) {
      resultsEl.innerHTML = `<div style="padding:20px;text-align:center;color:var(--muted);font-size:13px">Nhập từ khóa tiếng Nhật (≥ 2 ký tự) để tìm trong toàn bộ học liệu, hoặc gõ <code>&gt;</code> để mở lệnh nhanh.</div>`;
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
      resultsEl.innerHTML = `<div style="padding:20px;text-align:center;color:var(--muted)">Không tìm thấy kết quả cho "${esc(q)}".</div>`;
      return;
    }
    resultsEl.innerHTML = `
      <div style="font-size:12px;color:var(--muted);margin-bottom:8px">Tìm thấy ${hits.length}${hits.length === 40 ? '+' : ''} kết quả</div>
      <div style="display:flex;flex-direction:column;gap:8px">
        ${hits.map((h, i) => `
          <button class="card card-hover" data-hit="${i}" style="text-align:left;padding:10px 14px">
            <div style="display:flex;justify-content:space-between;gap:8px;align-items:center;margin-bottom:4px">
              <span class="pill pill-indigo">${esc(h.bookTitle)}</span>
              <span style="font-size:11.5px;color:var(--muted)">${esc(h.label)}</span>
            </div>
            <div style="font-family:var(--font-jp-ui);font-size:13px;color:var(--ink-2);line-height:1.6">${esc(makeSnippet(h.text, q))}</div>
          </button>
        `).join('')}
      </div>
    `;
    resultsEl.querySelectorAll('[data-hit]').forEach(btn => {
      btn.addEventListener('click', () => {
        const h = hits[Number(btn.dataset.hit)];
        close();
        navigate(h.route, { ...(h.params || {}), bookId: h.bookId, secId: h.secId, bankId: h.bankId, search: q });
      });
    });
  }

  async function open(prefill = '') {
    modal.style.display = 'block';
    input.value = prefill;
    input.focus();
    if (!cachedCorpus && !prefill.startsWith('>')) {
      resultsEl.innerHTML = `<div style="padding:20px;text-align:center;color:var(--muted)">Đang nạp chỉ mục toàn bộ học liệu &amp; kho đề...</div>`;
      const [loaded, q05, q07, q09, q11, q15] = await Promise.all([
        loadAllBooksForSearch(manifest),
        loadQuizById(manifest, '05_keigo_drills_quiz'),
        loadQuizById(manifest, '07_keigo_1min_quiz'),
        loadQuizById(manifest, '09_mock_quiz'),
        loadQuizById(manifest, '11_practice_quiz'),
        loadQuizById(manifest, '15_workplace_scenes_quiz')
      ]);
      const base = buildCorpus(loaded);
      for (const [bankId, title, qObj] of [
        ['05_keigo_drills_quiz', 'Bài tập Chia & Chọn Kính ngữ (95 câu)', q05],
        ['07_keigo_1min_quiz', 'Phản xạ Kính ngữ Đối chiếu (62 câu)', q07],
        ['09_mock_quiz', 'Đề Mô phỏng Chuẩn BJT (99 câu)', q09],
        ['11_practice_quiz', 'Đề Tổng hợp Kèm Audio (83 câu)', q11],
        ['15_workplace_scenes_quiz', 'Tình huống Giao tiếp Công sở (39 câu)', q15]
      ]) {
        (qObj?.questions || []).forEach((q, idx) => base.push({
          bankId, bookId: q.book_id, bookTitle: title, route: 'practice',
          label: `${q.part || 'Câu'} #${idx + 1}`,
          text: `${q.passage || ''}\n${q.question || ''}\n${(q.options || []).join(' ')}\n${q.explanation || ''}`
        }));
      }
      cachedCorpus = base;
    }
    renderResults();
  }

  function close() { modal.style.display = 'none'; }

  modal.addEventListener('click', e => { if (e.target === modal) close(); });
  modal.querySelector('#omni-close').addEventListener('click', close);
  input.addEventListener('input', renderResults);
  input.addEventListener('keydown', e => {
    if (e.key === 'Enter' && input.value.trim().startsWith('>')) {
      const first = resultsEl.querySelector('[data-cmd]');
      if (first) first.click();
    }
  });

  document.addEventListener('keydown', e => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      open();
    } else if (e.key === 'Escape' && modal.style.display === 'block') {
      close();
    }
  });

  return { open, close };
}
