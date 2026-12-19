// Visual Keigo Studio — Uchi/Soto SVG Diagram + 62 NG-vs-OK Comparison Cards + Spot-the-NG Mini-Game
import { ICONS } from '../core/icons.js';
import { speakJapanese } from '../core/audioPlayer.js';
import { store, showToast } from '../core/store.js';
import { reflowJapanese } from '../core/formatJp.js';

function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

const CHAPTER_LABELS = {
  'Chapter 1 基本の挨拶': '1. Chào hỏi cơ bản',
  'Chapter 2 コミュニケーションの潤滑油に': '2. Đệm lời mềm mỏng',
  'Chapter 3 お祝い・お礼の場面で': '3. Cảm ơn & Chúc mừng',
  'Chapter 4 社外での敬語': '4. Với khách & đối tác',
  'Chapter 5 社内での敬語': '5. Nội bộ công ty',
  'Chapter 6 電話応対の敬語': '6. Kính ngữ điện thoại',
  'Chapter 7 ビジネスメールと就職・転職活動の敬語': '7. Email & Phỏng vấn',
  'Chapter 8 接客での敬語': '8. Tiếp đón khách',
  'Chapter 9 酒席・パーティ等での敬語': '9. Tiệc & Giao lưu',
  'Chapter 10 お詫びの敬語': '10. Xin lỗi khách hàng'
};

const UCHI_SOTO_SCENARIOS = [
  {
    id: 'client_about_boss',
    title: '1. Nói với Khách về Sếp mình',
    badge: 'Bẫy số 1 trong đề BJT',
    ruleVi: 'Trước mặt người ngoài (ソト), Sếp mình vẫn thuộc phe Nội bộ (ウチ). Phải bỏ chức danh sau tên sếp và dùng Khiêm nhường ngữ hạ phe mình xuống.',
    ng: '× 田中部長はもう帰られました。',
    ok: '◎ 部長の田中はすでに退社いたしました。',
    activeArrow: 'boss_to_client'
  },
  {
    id: 'direct_client',
    title: '2. Giao tiếp trực tiếp với Đối tác',
    badge: 'Quy tắc Nâng khách – Hạ mình',
    ruleVi: 'Hành động, tài sản của Khách (御社・貴社) nâng lên bằng Tôn kính ngữ. Hành động của bản thân & công ty mình (弊社) hạ xuống bằng Khiêm nhường ngữ.',
    ng: '× 御社の資料を見ましたので、明日行きます。',
    ok: '◎ 貴社の資料を拝見いたしましたので、明日伺います。',
    activeArrow: 'me_to_client'
  },
  {
    id: 'inside_company',
    title: '3. Nói chuyện với Sếp trong nội bộ',
    badge: 'Không có người ngoài',
    ruleVi: 'Khi chỉ nói chuyện nội bộ, ranh giới chuyển vào trong công ty: dùng Tôn kính ngữ với cấp trên, tuyệt đối tránh các câu bề trên như「ご苦労様」「了解です」.',
    ng: '× 部長、了解しました。出張ご苦労様でした。',
    ok: '◎ 部長、かしこまりました。出張お疲れ様でございました。',
    activeArrow: 'me_to_boss'
  }
];

const CORE_VERB_TABLE = [
  { base: '行く・来る (Đi / Đến)', sonkei: 'いらっしゃる / お越しになる', kenjo: '伺う (うかがう) / 参る' },
  { base: 'いる (Có mặt)', sonkei: 'いらっしゃる / おいでになる', kenjo: 'おる' },
  { base: '言う (Nói)', sonkei: 'おっしゃる', kenjo: '申し上げる / 申す' },
  { base: '見る (Xem)', sonkei: 'ご覧になる', kenjo: '拝見する (はいけんする)' },
  { base: '聞く・訪ねる (Hỏi / Thăm)', sonkei: 'お聞きになる', kenjo: '伺う / 拝聴する' },
  { base: '知っている (Biết)', sonkei: 'ご存じだ', kenjo: '存じておる / 存じ上げる' },
  { base: '食べる・飲む (Ăn / Uống)', sonkei: '召し上がる', kenjo: 'いただく' },
  { base: 'する (Làm)', sonkei: 'なさる', kenjo: 'いたす' }
];

function parseKeigoCards(questions) {
  return (questions || []).map((q, idx) => {
    const m = String(q.question || '').match(/【([^】]+)】/);
    const scene = m ? m[1] : `Tình huống ${idx + 1}`;
    const okText = q.answer_text || q.options?.[q.answer - 1] || '';
    const exp = String(q.explanation || '');
    const parts = exp.split(/【NG表現の解説】/);
    const okNote = (parts[0] || '')
      .replace(/^◎[^\n]*\n?/, '')
      .trim();

    const ngMap = new Map();
    const ngBlock = parts[1] || '';
    ngBlock.split(/\n(?=・×)/).forEach(line => {
      const mm = line.match(/・×「([^」]+)」\s*→\s*([\s\S]+)/);
      if (mm) ngMap.set(mm[1].trim(), mm[2].trim());
    });

    const ngItems = (q.options || [])
      .filter((_, i) => i + 1 !== q.answer)
      .map(opt => ({
        text: opt,
        reason: ngMap.get(opt.trim()) || 'Cách nói thiếu trang trọng hoặc sai vai vế trong môi trường công sở.'
      }));

    return {
      id: q.id || `keigo_${idx + 1}`,
      num: idx + 1,
      chapterKey: q.part || '',
      chapterLabel: CHAPTER_LABELS[q.part] || q.part || 'Thực chiến',
      scene,
      okText,
      okNote,
      ngItems,
      rawQuestion: q
    };
  });
}

function renderUchiSotoSvg(activeArrow) {
  const isBossClient = activeArrow === 'boss_to_client';
  const isMeClient = activeArrow === 'me_to_client';
  const isMeBoss = activeArrow === 'me_to_boss';

  return `
    <svg viewBox="0 0 540 205" class="keigo-diagram-svg" role="img" aria-label="Sơ đồ Uchi và Soto trong Kính ngữ Nhật Bản">
      <!-- UCHI Zone -->
      <rect x="12" y="14" width="265" height="176" rx="14" fill="var(--accent-indigo-soft)" stroke="var(--accent-indigo)" stroke-width="1.5" stroke-dasharray="5 3"/>
      <text x="26" y="36" font-size="12" font-weight="700" fill="var(--accent-indigo)">ウチ (PHE NỘI BỘ CÔNG TY MÌNH)</text>

      <!-- SOTO Zone -->
      <rect x="308" y="14" width="220" height="176" rx="14" fill="var(--accent-vermilion-soft)" stroke="var(--accent-vermilion)" stroke-width="1.5"/>
      <text x="324" y="36" font-size="12" font-weight="700" fill="var(--accent-vermilion)">ソト (KHÁCH HÀNG / ĐỐI TÁC)</text>

      <!-- Boss Node -->
      <g opacity="${isMeClient ? '0.55' : '1'}">
        <rect x="32" y="54" width="104" height="52" rx="10" fill="var(--bg-surface)" stroke="${isBossClient || isMeBoss ? 'var(--accent-indigo)' : 'var(--border-subtle)'}" stroke-width="${isBossClient || isMeBoss ? '2.2' : '1.2'}"/>
        <text x="84" y="76" text-anchor="middle" font-size="12.5" font-weight="700" fill="var(--text-primary)">Sếp (部長)</text>
        <text x="84" y="94" text-anchor="middle" font-size="10.5" fill="var(--text-muted)">${isBossClient ? 'Hạ xuống (謙譲語)' : 'Cấp trên nội bộ'}</text>
      </g>

      <!-- Me Node -->
      <g>
        <rect x="150" y="118" width="110" height="52" rx="10" fill="var(--accent-indigo)" stroke="var(--accent-indigo)"/>
        <text x="205" y="140" text-anchor="middle" font-size="12.5" font-weight="700" fill="#FFFFFF">Bạn (社員)</text>
        <text x="205" y="157" text-anchor="middle" font-size="10.5" fill="rgba(255,255,255,0.85)">Người đang nói</text>
      </g>

      <!-- Client Node -->
      <g opacity="${isMeBoss ? '0.45' : '1'}">
        <rect x="352" y="76" width="142" height="68" rx="12" fill="var(--bg-surface)" stroke="${!isMeBoss ? 'var(--accent-vermilion)' : 'var(--border-subtle)'}" stroke-width="${!isMeBoss ? '2.2' : '1.2'}"/>
        <text x="423" y="103" text-anchor="middle" font-size="13" font-weight="700" fill="var(--text-primary)">Khách hàng (様)</text>
        <text x="423" y="123" text-anchor="middle" font-size="11" fill="var(--accent-vermilion)" font-weight="600">Luôn nâng lên (尊敬語)</text>
      </g>

      ${isBossClient ? `
        <path d="M 260 136 C 300 136, 315 112, 348 112" fill="none" stroke="var(--accent-vermilion)" stroke-width="2.4"/>
        <polygon points="350,112 342,107 342,117" fill="var(--accent-vermilion)"/>
        <path d="M 84 108 L 84 134 L 146 134" fill="none" stroke="var(--accent-indigo)" stroke-width="1.8" stroke-dasharray="4 3"/>
        <rect x="246" y="54" width="102" height="24" rx="12" fill="var(--accent-vermilion)"/>
        <text x="297" y="70" text-anchor="middle" font-size="10.5" font-weight="700" fill="#FFF">Hạ cả Sếp mình</text>
      ` : ''}

      ${isMeClient ? `
        <path d="M 260 142 C 302 142, 316 112, 348 112" fill="none" stroke="var(--color-matcha)" stroke-width="2.5"/>
        <polygon points="350,112 342,107 342,117" fill="var(--color-matcha)"/>
        <rect x="246" y="54" width="104" height="24" rx="12" fill="var(--color-matcha)"/>
        <text x="298" y="70" text-anchor="middle" font-size="10.5" font-weight="700" fill="#FFF">Mình ↓ • Khách ↑</text>
      ` : ''}

      ${isMeBoss ? `
        <path d="M 150 142 C 110 142, 92 126, 86 110" fill="none" stroke="var(--accent-indigo)" stroke-width="2.5"/>
        <polygon points="85,107 82,116 91,114" fill="var(--accent-indigo)"/>
        <rect x="144" y="64" width="118" height="24" rx="12" fill="var(--accent-indigo)"/>
        <text x="203" y="80" text-anchor="middle" font-size="10.5" font-weight="700" fill="#FFF">Nâng Sếp nội bộ ↑</text>
      ` : ''}
    </svg>
  `;
}

export function renderKeigo(container, data, navigate, opts = {}) {
  const embedded = Boolean(opts.embedded);
  const cards = parseKeigoCards(data.keigoPractical?.questions || []);
  let mode = opts.initialSubTab || 'cards'; // cards | game | cheat
  let scenarioIdx = 0;
  let chapterFilter = 'all';
  let search = '';
  const selectedNgIdx = new Map(); // cardId -> index of NG option shown
  const openWhySet = new Set();
  const openQaSet = new Set();

  // Mini-game state ("Bắt lỗi Kính ngữ")
  let gameDeck = [];
  let gameIdx = 0;
  let gameScore = 0;
  let gameStreak = 0;
  let gameBestStreak = 0;
  let gameAnswered = null; // { userSaysOk: boolean, isCorrect: boolean }
  let gameFinished = false;
  let gameTimed = true;
  let timeLeft = 10;
  let timerId = null;

  function stopTimer() {
    if (timerId) {
      clearInterval(timerId);
      timerId = null;
    }
  }

  function buildGameDeck(size = 12) {
    const pool = [];
    cards.forEach(c => {
      pool.push({
        cardId: c.id,
        scene: c.scene,
        chapterLabel: c.chapterLabel,
        phrase: c.okText,
        isOk: true,
        correctPhrase: c.okText,
        reason: c.okNote || 'Câu kính ngữ chuẩn mực, đúng vai vế trong môi trường công sở Nhật.',
        rawQuestion: c.rawQuestion
      });
      c.ngItems.forEach(ng => {
        pool.push({
          cardId: c.id,
          scene: c.scene,
          chapterLabel: c.chapterLabel,
          phrase: ng.text,
          isOk: false,
          correctPhrase: c.okText,
          reason: ng.reason,
          rawQuestion: c.rawQuestion
        });
      });
    });
    // Balanced 50% OK / 50% NG shuffle
    const oks = pool.filter(x => x.isOk).sort(() => Math.random() - 0.5).slice(0, Math.ceil(size / 2));
    const ngs = pool.filter(x => !x.isOk).sort(() => Math.random() - 0.5).slice(0, Math.floor(size / 2));
    return [...oks, ...ngs].sort(() => Math.random() - 0.5);
  }

  function startNewGame() {
    stopTimer();
    gameDeck = buildGameDeck(12);
    gameIdx = 0;
    gameScore = 0;
    gameStreak = 0;
    gameBestStreak = 0;
    gameAnswered = null;
    gameFinished = false;
    startCardTimer();
    draw();
  }

  function startCardTimer() {
    stopTimer();
    if (!gameTimed || mode !== 'game' || gameFinished || gameAnswered) return;
    timeLeft = 10;
    timerId = setInterval(() => {
      timeLeft -= 1;
      const bar = container.querySelector('#keigo-timer-fill');
      const lbl = container.querySelector('#keigo-timer-lbl');
      if (bar) bar.style.width = `${Math.max(0, (timeLeft / 10) * 100)}%`;
      if (lbl) lbl.textContent = `${Math.max(0, timeLeft)}s`;
      if (timeLeft <= 0) {
        stopTimer();
        submitGameChoice(null); // timeout
      }
    }, 1000);
  }

  function submitGameChoice(userSaysOk) {
    if (gameAnswered || gameFinished) return;
    stopTimer();
    const item = gameDeck[gameIdx];
    if (!item) return;
    const isCorrect = userSaysOk !== null && userSaysOk === item.isOk;
    if (isCorrect) {
      gameScore += 1;
      gameStreak += 1;
      if (gameStreak > gameBestStreak) gameBestStreak = gameStreak;
    } else {
      gameStreak = 0;
      if (item.rawQuestion) {
        store.recordAnswer(item.rawQuestion.id, false, {
          source: 'Game Bắt lỗi Kính ngữ',
          section: item.chapterLabel,
          question: item.rawQuestion.question,
          options: item.rawQuestion.options,
          answer: item.rawQuestion.answer,
          answer_text: item.rawQuestion.answer_text,
          explanation: item.rawQuestion.explanation
        });
      }
    }
    gameAnswered = { userSaysOk, isCorrect };
    draw();
  }

  function nextGameCard() {
    if (gameIdx + 1 >= gameDeck.length) {
      gameFinished = true;
      stopTimer();
    } else {
      gameIdx += 1;
      gameAnswered = null;
      startCardTimer();
    }
    draw();
  }

  function onKeyDown(e) {
    if (mode !== 'game') return;
    if (['INPUT', 'TEXTAREA'].includes(document.activeElement?.tagName)) return;
    if (!gameFinished && !gameAnswered) {
      if (e.key === '1' || e.key === 'ArrowLeft') {
        e.preventDefault();
        submitGameChoice(false);
      } else if (e.key === '2' || e.key === 'ArrowRight') {
        e.preventDefault();
        submitGameChoice(true);
      }
    } else if (!gameFinished && gameAnswered && (e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault();
      nextGameCard();
    }
  }
  window.addEventListener('keydown', onKeyDown);

  function draw() {
    const chapters = Object.keys(CHAPTER_LABELS);
    const filteredCards = cards.filter(c => {
      if (chapterFilter !== 'all' && c.chapterKey !== chapterFilter) return false;
      if (!search) return true;
      const hay = `${c.scene} ${c.chapterLabel} ${c.okText} ${c.okNote} ${c.ngItems.map(n => n.text).join(' ')}`.toLowerCase();
      return hay.includes(search.toLowerCase());
    });

    const sc = UCHI_SOTO_SCENARIOS[scenarioIdx] || UCHI_SOTO_SCENARIOS[0];

    container.innerHTML = `
      ${!embedded ? `
        <div class="page-header">
          <div>
            <h1 class="page-title">Kính ngữ Thực chiến (ウチ・ソト & 62 Tình huống)</h1>
            <p class="page-desc">Học nhanh bằng sơ đồ vai vế, thẻ đối chiếu Câu sai – Câu chuẩn và trò chơi bắt lỗi phản xạ.</p>
          </div>
        </div>
      ` : ''}

      <div class="submode-bar">
        <button class="submode-btn ${mode === 'cards' ? 'active' : ''}" data-mode="cards">
          ${ICONS.layers} Thẻ Đối chiếu × Sai / ◎ Chuẩn (${cards.length})
        </button>
        <button class="submode-btn ${mode === 'game' ? 'active' : ''}" data-mode="game">
          ${ICONS.zap} Mini-Game: Bắt lỗi Kính ngữ
        </button>
        <button class="submode-btn ${mode === 'cheat' ? 'active' : ''}" data-mode="cheat">
          ${ICONS.book} Bảng quy đổi 8 động từ & Tra cứu sâu
        </button>
      </div>

      ${mode === 'cards' ? `
        <!-- Visual Uchi-Soto Interactive Banner -->
        <div class="card visual-diagram-card">
          <div class="diagram-grid">
            <div class="diagram-svg-wrap">
              ${renderUchiSotoSvg(sc.activeArrow)}
            </div>
            <div class="diagram-info">
              <div class="diagram-pills">
                ${UCHI_SOTO_SCENARIOS.map((item, idx) => `
                  <button class="chip-btn ${idx === scenarioIdx ? 'active' : ''}" data-sc="${idx}">${esc(item.title)}</button>
                `).join('')}
              </div>
              <div style="margin-top:10px">
                <span class="pill pill-vermilion">${esc(sc.badge)}</span>
                <p style="margin:8px 0 10px;font-size:0.9rem;line-height:1.55;color:var(--text-primary)">${esc(sc.ruleVi)}</p>
                <div class="mini-compare-pair">
                  <div class="mini-ng">${esc(sc.ng)}</div>
                  <div class="mini-ok">
                    <span>${esc(sc.ok)}</span>
                    <button class="btn-tts-inline" data-tts="${esc(sc.ok.replace(/^◎\s*/, ''))}" title="Nghe câu chuẩn">${ICONS.audio}</button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- Chapter Chips & Search -->
        <div class="filter-strip">
          <button class="chip-btn ${chapterFilter === 'all' ? 'active' : ''}" data-chap="all">Tất cả (${cards.length})</button>
          ${chapters.map(ch => `
            <button class="chip-btn ${chapterFilter === ch ? 'active' : ''}" data-chap="${esc(ch)}">${esc(CHAPTER_LABELS[ch])}</button>
          `).join('')}
        </div>

        <div class="toolbar" style="margin-bottom:14px">
          <input class="search-input" id="keigo-card-search" type="search" placeholder="Tìm tình huống hoặc mẫu câu (vd: 申します, いただく, お詫び, 電話...)" value="${esc(search)}">
        </div>

        <div class="keigo-cards-grid">
          ${filteredCards.map(c => {
            const ngIdx = selectedNgIdx.get(c.id) || 0;
            const curNg = c.ngItems[ngIdx] || c.ngItems[0] || { text: '', reason: '' };
            const showWhy = openWhySet.has(c.id);
            const bmId = `keigo_card_${c.id}`;
            const isBm = store.isBookmarked(bmId);
            return `
              <div class="keigo-vs-card">
                <div class="keigo-vs-head">
                  <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
                    <span class="pill pill-indigo">#${c.num}</span>
                    <span class="keigo-scene-title">${esc(c.scene)}</span>
                    <span class="pill">${esc(c.chapterLabel)}</span>
                  </div>
                  <button class="btn btn-icon btn-sm" data-bm="${esc(c.id)}" title="Lưu vào Sổ tay">
                    ${isBm ? ICONS.bookmarkFilled : ICONS.bookmark}
                  </button>
                </div>

                <div class="keigo-vs-body">
                  <!-- NG Column -->
                  <div class="vs-box vs-ng">
                    <div class="vs-box-top">
                      <span class="vs-badge vs-badge-ng">× Hay nói sai</span>
                      ${c.ngItems.length > 1 ? `
                        <div class="ng-dots">
                          ${c.ngItems.map((_, i) => `
                            <button class="ng-dot ${i === ngIdx ? 'active' : ''}" data-card="${esc(c.id)}" data-ng="${i}" title="Ví dụ sai ${i + 1}">Lỗi ${i + 1}</button>
                          `).join('')}
                        </div>
                      ` : ''}
                    </div>
                    <div class="vs-jp-text">${esc(curNg.text)}</div>
                  </div>

                  <!-- OK Column -->
                  <div class="vs-box vs-ok">
                    <div class="vs-box-top">
                      <span class="vs-badge vs-badge-ok">◎ Chuẩn BJT J1+</span>
                      <button class="btn btn-sm btn-tts-pill" data-tts="${esc(c.okText)}" title="Nghe phát âm chuẩn">
                        ${ICONS.audio} Nghe
                      </button>
                    </div>
                    <div class="vs-jp-text vs-jp-ok">${esc(c.okText)}</div>
                  </div>
                </div>

                <div class="keigo-vs-foot">
                  <button class="btn-link-subtle" data-why="${esc(c.id)}">
                    ${showWhy ? 'Ẩn giải thích' : 'Vì sao câu bên trái sai? Xem lưu ý'}
                  </button>
                  ${showWhy ? `
                    <div class="keigo-why-panel">
                      <div class="why-row why-ng"><strong>Điểm sai:</strong> <span style="font-family:var(--font-jp)">${esc(reflowJapanese(curNg.reason))}</span></div>
                      ${c.okNote ? `<div class="why-row why-ok"><strong>Ghi nhớ:</strong> <span style="font-family:var(--font-jp)">${esc(reflowJapanese(c.okNote))}</span></div>` : ''}
                    </div>
                  ` : ''}
                </div>
              </div>
            `;
          }).join('')}
        </div>
      ` : ''}

      ${mode === 'game' ? renderGameSection() : ''}

      ${mode === 'cheat' ? renderCheatSection() : ''}
    `;

    bindEvents();
  }

  function renderGameSection() {
    if (!gameDeck.length) {
      gameDeck = buildGameDeck(12);
    }
    if (gameFinished) {
      const pct = Math.round((gameScore / gameDeck.length) * 100);
      return `
        <div class="card game-arena-card" style="text-align:center;padding:32px 20px">
          <span class="pill pill-indigo">KẾT QUẢ LƯỢT CHƠI</span>
          <h2 style="font-size:1.8rem;margin:12px 0 6px;font-variant-numeric:tabular-nums">
            Đúng ${gameScore} / ${gameDeck.length} câu (${pct}%)
          </h2>
          <p style="color:var(--text-secondary);margin-bottom:20px">
            Chuỗi Combo cao nhất: <strong>${gameBestStreak} câu liên tiếp</strong>.
            ${pct >= 80 ? 'Phản xạ kính ngữ công sở của bạn rất sắc bén!' : 'Các câu nhầm đã được tự động lưu vào Sổ tay để bạn ôn lại.'}
          </p>
          <div style="display:flex;justify-content:center;gap:10px;flex-wrap:wrap">
            <button class="btn btn-primary" id="game-restart-btn">${ICONS.refresh} Chơi lượt mới (12 câu khác)</button>
            <button class="btn" data-mode="cards">Xem lại Thẻ đối chiếu</button>
          </div>
        </div>
      `;
    }

    const item = gameDeck[gameIdx];
    return `
      <div class="card game-arena-card">
        <div class="game-top-bar">
          <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap">
            <span class="pill pill-indigo">Câu ${gameIdx + 1} / ${gameDeck.length}</span>
            <span class="pill">${esc(item.chapterLabel)}</span>
            <span class="combo-badge ${gameStreak >= 3 ? 'hot' : ''}">${ICONS.zap} Combo: ${gameStreak}</span>
          </div>
          <div style="display:flex;align-items:center;gap:10px">
            <label style="font-size:0.8rem;color:var(--text-secondary);display:flex;align-items:center;gap:5px;cursor:pointer">
              <input type="checkbox" id="game-timed-toggle" ${gameTimed ? 'checked' : ''}> Đếm ngược 10s
            </label>
            <span class="pill" style="font-variant-numeric:tabular-nums">Điểm: ${gameScore}</span>
          </div>
        </div>

        ${gameTimed ? `
          <div class="game-timer-track">
            <div class="game-timer-fill" id="keigo-timer-fill" style="width:${Math.max(0, (timeLeft / 10) * 100)}%"></div>
          </div>
        ` : ''}

        <div class="game-stage">
          <div class="game-context-tag">Bối cảnh: <strong>${esc(item.scene)}</strong> ${gameTimed && !gameAnswered ? `<span id="keigo-timer-lbl" class="timer-pill">${timeLeft}s</span>` : ''}</div>
          <div class="game-speech-bubble">
            <p class="game-phrase-jp">「${esc(item.phrase)}」</p>
            <button class="btn btn-sm btn-tts-pill" data-tts="${esc(item.phrase)}">${ICONS.audio} Nghe câu này</button>
          </div>
          <p class="game-prompt-vi">Trong môi trường công sở Nhật, nói câu trên là <strong>Thất lễ / Sai</strong> hay <strong>Chuẩn mực</strong>?</p>

          ${!gameAnswered ? `
            <div class="game-choice-row">
              <button class="game-choice-btn choice-ng" id="btn-guess-ng">
                <span class="choice-symbol">×</span>
                <span>
                  <strong>Thất lễ / Sai</strong>
                  <small>Phím ← hoặc 1</small>
                </span>
              </button>
              <button class="game-choice-btn choice-ok" id="btn-guess-ok">
                <span class="choice-symbol">◎</span>
                <span>
                  <strong>Chuẩn công sở</strong>
                  <small>Phím → hoặc 2</small>
                </span>
              </button>
            </div>
          ` : `
            <div class="game-feedback ${gameAnswered.isCorrect ? 'fb-correct' : 'fb-wrong'}">
              <div class="fb-headline">
                <strong>
                  ${gameAnswered.userSaysOk === null
                    ? 'Hết giờ!'
                    : (gameAnswered.isCorrect ? 'Chính xác!' : 'Chưa đúng!')}
                </strong>
                <span>Câu trên là: <strong>${item.isOk ? '◎ CÂU CHUẨN BJT' : '× CÂU SAI / THẤT LỄ'}</strong></span>
              </div>
              ${!item.isOk ? `
                <div class="fb-fix">
                  <span>Phải sửa thành:</span>
                  <strong style="font-family:var(--font-jp)">◎ ${esc(item.correctPhrase)}</strong>
                  <button class="btn-tts-inline" data-tts="${esc(item.correctPhrase)}" title="Nghe câu chuẩn">${ICONS.audio}</button>
                </div>
              ` : ''}
              <p class="fb-reason" style="font-family:var(--font-jp)">${esc(reflowJapanese(item.reason))}</p>
              <div style="margin-top:12px;display:flex;justify-content:flex-end">
                <button class="btn btn-primary" id="btn-game-next">
                  ${gameIdx + 1 >= gameDeck.length ? 'Xem tổng kết' : 'Câu tiếp theo →'} (Enter)
                </button>
              </div>
            </div>
          `}
        </div>
      </div>
    `;
  }

  function renderCheatSection() {
    const qas = data.keigo?.chapter3_qas || [];
    return `
      <div class="card" style="margin-bottom:16px">
        <h3 style="font-size:1.05rem;margin-bottom:4px">Bảng quy đổi 8 động từ Kính ngữ hay ra thi nhất</h3>
        <p style="font-size:0.84rem;color:var(--text-secondary);margin-bottom:12px">Nắm chắc 8 cặp biến đổi đặc biệt này sẽ giải quyết được hơn 70% câu ngữ pháp kính ngữ trong BJT.</p>
        <div class="clean-table-wrap">
          <table class="clean-table">
            <thead>
              <tr>
                <th>Động từ gốc</th>
                <th>Tôn kính ngữ (Nâng Khách ↑)</th>
                <th>Khiêm nhường ngữ (Hạ Mình ↓)</th>
              </tr>
            </thead>
            <tbody>
              ${CORE_VERB_TABLE.map(r => `
                <tr>
                  <td><strong>${esc(r.base)}</strong></td>
                  <td style="color:var(--accent-indigo);font-family:var(--font-jp);font-weight:600">${esc(r.sonkei)}</td>
                  <td style="color:var(--color-matcha);font-family:var(--font-jp);font-weight:600">${esc(r.kenjo)}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>

      <div class="card">
        <h3 style="font-size:1.02rem;margin-bottom:4px">36 Tình huống hỏi đáp chuyên sâu (Bộ Văn hóa Nhật Bản)</h3>
        <p style="font-size:0.83rem;color:var(--text-secondary);margin-bottom:12px">Tài liệu tham khảo nâng cao dành cho mục tiêu J1+ khi gặp các ca kính ngữ tranh cãi (như させていただく, ご〜いただく).</p>
        <div>
          ${qas.map(q => {
            const isOpen = openQaSet.has(q.question_no);
            return `
              <div class="accordion-item ${isOpen ? 'open' : ''}" data-qno="${q.question_no}">
                <button class="accordion-header">
                  <span style="display:flex;align-items:flex-start;gap:10px">
                    <span class="pill pill-indigo" style="flex-shrink:0">Q${q.question_no}</span>
                    <span style="font-family:var(--font-jp);line-height:1.55">${esc(reflowJapanese(q.question))}</span>
                  </span>
                  <span style="flex-shrink:0;transform:${isOpen ? 'rotate(180deg)' : 'none'};transition:transform 0.15s">${ICONS.chevron}</span>
                </button>
                <div class="accordion-body">
                  <div class="jp-prose" style="font-size:0.9rem">${esc(reflowJapanese(q.explanation))}</div>
                </div>
              </div>
            `;
          }).join('')}
        </div>
      </div>
    `;
  }

  function bindEvents() {
    container.querySelectorAll('[data-mode]').forEach(btn => {
      btn.addEventListener('click', () => {
        mode = btn.dataset.mode;
        if (mode === 'game') {
          if (!gameDeck.length || gameFinished) startNewGame();
          else startCardTimer();
        } else {
          stopTimer();
        }
        draw();
      });
    });

    container.querySelectorAll('[data-sc]').forEach(btn => {
      btn.addEventListener('click', () => {
        scenarioIdx = Number(btn.dataset.sc);
        draw();
      });
    });

    container.querySelectorAll('[data-chap]').forEach(btn => {
      btn.addEventListener('click', () => {
        chapterFilter = btn.dataset.chap;
        draw();
      });
    });

    const sInput = container.querySelector('#keigo-card-search');
    if (sInput) {
      sInput.addEventListener('input', e => {
        search = e.target.value;
        const pos = e.target.selectionStart;
        draw();
        const next = container.querySelector('#keigo-card-search');
        if (next) {
          next.focus();
          next.setSelectionRange(pos, pos);
        }
      });
    }

    container.querySelectorAll('[data-ng]').forEach(btn => {
      btn.addEventListener('click', () => {
        selectedNgIdx.set(btn.dataset.card, Number(btn.dataset.ng));
        draw();
      });
    });

    container.querySelectorAll('[data-why]').forEach(btn => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.why;
        if (openWhySet.has(id)) openWhySet.delete(id);
        else openWhySet.add(id);
        draw();
      });
    });

    container.querySelectorAll('[data-tts]').forEach(btn => {
      btn.addEventListener('click', e => {
        e.stopPropagation();
        speakJapanese(btn.dataset.tts);
      });
    });

    container.querySelectorAll('[data-bm]').forEach(btn => {
      btn.addEventListener('click', () => {
        const c = cards.find(x => x.id === btn.dataset.bm);
        if (!c) return;
        const added = store.toggleBookmark({
          id: `keigo_card_${c.id}`,
          type: 'keigo',
          title: `Kính ngữ #${c.num}: ${c.scene}`,
          jp: `◎ ${c.okText}\n× ${c.ngItems[0]?.text || ''}`,
          note: c.okNote,
          route: 'knowledge',
          params: { tab: 'keigo' }
        });
        showToast(added ? 'Đã lưu thẻ Kính ngữ vào Sổ tay' : 'Đã bỏ lưu thẻ');
        draw();
      });
    });

    // Game controls
    container.querySelector('#btn-guess-ng')?.addEventListener('click', () => submitGameChoice(false));
    container.querySelector('#btn-guess-ok')?.addEventListener('click', () => submitGameChoice(true));
    container.querySelector('#btn-game-next')?.addEventListener('click', () => nextGameCard());
    container.querySelector('#game-restart-btn')?.addEventListener('click', () => startNewGame());
    container.querySelector('#game-timed-toggle')?.addEventListener('change', e => {
      gameTimed = e.target.checked;
      if (gameTimed) startCardTimer();
      else stopTimer();
      draw();
    });

    // Cheat-sheet QAs
    container.querySelectorAll('.accordion-item').forEach(item => {
      const qno = Number(item.dataset.qno);
      item.querySelector('.accordion-header')?.addEventListener('click', () => {
        if (openQaSet.has(qno)) openQaSet.delete(qno);
        else openQaSet.add(qno);
        draw();
      });
    });
  }

  draw();

  return () => {
    stopTimer();
    window.removeEventListener('keydown', onKeyDown);
  };
}
