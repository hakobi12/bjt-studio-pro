// Duolingo-Style 3-Minute Micro-Lesson Map & Player (12 Levels • 3 Interactive Mechanics • XP & Stars • Zero Heart Lockout)
import { ICONS } from '../core/icons.js';
import { store, showToast, setFocusTheater } from '../core/store.js';
import { loadQuizById } from '../core/dataLoader.js';
import { speakJapanese } from '../core/audioPlayer.js';
import { playCorrectSfx, playWrongSfx, playLevelClearSfx } from '../core/sfx.js';
import { reflowJapanese, formatExplanationHtml } from '../core/formatJp.js';
import { renderMinigames } from './minigames.js';
import { requirePro } from '../core/paywall.js';

function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

export const QUEST_CHAPTERS = [
  { id: 'ch1', badge: 'Chương 1 • J2', title: 'Chào hỏi & Kính ngữ căn bản', accent: 'indigo' },
  { id: 'ch2', badge: 'Chương 2 • J2→J1', title: 'Phản xạ Điện thoại công sở', accent: 'matcha' },
  { id: 'ch3', badge: 'Chương 3 • J1', title: 'Email & Tác phong Tiếp khách', accent: 'ocher' },
  { id: 'ch4', badge: 'Chương 4 • J1→J1+', title: 'Thực chiến Đề BJT (Ngữ pháp & Đọc)', accent: 'vermilion' }
];

export const QUEST_LEVELS = [
  { id: 'lv01', num: 1, chapter: 'ch1', title: 'Chào hỏi & Xưng danh đầu giờ', desc: 'Phân biệt cách chào lịch sự với khách & trao danh thiếp', source: 'keigo', parts: ['Chapter 1 基本の挨拶'], tipVi: 'Lần đầu gặp khách luôn xưng họ tên đầy đủ +「と申します」, tránh「どうも」.' },
  { id: 'lv02', num: 2, chapter: 'ch1', title: 'Đệm lời mềm mỏng & Cảm ơn', desc: 'Dùng từ đệm cushion word & lời cảm ơn chuyên nghiệp', source: 'keigo', parts: ['Chapter 2 コミュニケーションの潤滑油に', 'Chapter 3 お祝い・お礼の場面で'], tipVi: 'Trước khi nhờ vả hay từ chối, luôn lót từ đệm「恐れ入りますが」「お手数ですが」.' },
  { id: 'lv03', num: 3, chapter: 'ch1', title: 'ウチ・ソト: Đối tác & Cấp trên', desc: 'Bẫy hạ sếp mình trước mặt khách & kính ngữ nội bộ', source: 'keigo', parts: ['Chapter 4 社外での敬語', 'Chapter 5 社内での敬語'], tipVi: 'Nói với khách về sếp mình: bỏ「様/部長」sau tên, dùng Khiêm nhường ngữ hạ phe mình.' },

  { id: 'lv04', num: 4, chapter: 'ch2', title: 'Bắt máy, Xưng danh & Chuyển máy', desc: 'Phản xạ 5 giây đầu khi nhấc điện thoại công ty', source: 'phone', unitRange: [1, 7], tipVi: 'Nhấc máy xưng tên công ty +「でございます」, lặp lại tên khách để xác nhận.' },
  { id: 'lv05', num: 5, chapter: 'ch2', title: 'Xử lý vắng mặt & Hẹn gọi lại', desc: 'Báo đồng nghiệp đi vắng, ra ngoài hay đang nghe máy khác', source: 'phone', unitRange: [8, 18], tipVi: 'Dùng「あいにく〜は席を外しておりまして」kèm đề nghị gọi lại chủ động.' },
  { id: 'lv06', num: 6, chapter: 'ch2', title: 'Đặt lịch hẹn & Xử lý sự cố', desc: 'Hẹn lịch khách hàng, xin lỗi và kết thúc cuộc gọi', source: 'phone', unitRange: [19, 35], tipVi: 'Đề xuất lịch nhẹ nhàng bằng「いかがでしょうか」, tuyệt đối không đổ lỗi cho khách.' },

  { id: 'lv07', num: 7, chapter: 'ch3', title: 'Lắp câu Mở đầu & Cảm ơn Email', desc: 'Ghép 5–6 mảnh câu mở đầu Email chuẩn mực công sở', source: 'email', idiomIds: [1, 9], tipVi: 'Thứ tự câu mở đầu Email chuẩn: Thời điểm → Mức độ → Ân tình → Nhận được → Lời cảm ơn.' },
  { id: 'lv08', num: 8, chapter: 'ch3', title: 'Kết thư, Xin lỗi & Chúc phát triển', desc: 'Ghép câu kết thư & kính ngữ Email/Xin lỗi khách hàng', source: 'email_keigo', idiomIds: [10, 11], parts: ['Chapter 7 ビジネスメールと就職・転職活動の敬語', 'Chapter 10 お詫びの敬語'], tipVi: 'Xin lỗi khách dùng「大変申し訳ございません」, không dùng「すみません」.' },
  { id: 'lv09', num: 9, chapter: 'ch3', title: 'Tiếp khách, Tiệc & Điện thoại nâng cao', desc: 'Tác phong dẫn khách, tiệc công sở và đối ứng khó', source: 'keigo', parts: ['Chapter 6 電話応対の敬語', 'Chapter 8 接客での敬語', 'Chapter 9 酒席・パーティ等での敬語'], tipVi: 'Dẫn khách vào phòng luôn mời ngồi vị trí 上座 (xa cửa nhất).' },

  { id: 'lv10', num: 10, chapter: 'ch4', title: 'Bẫy Ngữ pháp & Từ vựng BJT', desc: 'Săn điểm nhanh phần Đọc hiểu Ngữ pháp–Từ vựng', source: 'dokkai', sectionIndex: 1, tipVi: 'Đọc kỹ chủ ngữ và quan hệ nhân quả (ため・ことから・によって) trước khi chọn.' },
  { id: 'lv11', num: 11, chapter: 'ch4', title: 'Biểu đạt sắc thái công sở J1', desc: 'Chọn câu diễn đạt đúng ý & đúng thái độ doanh nghiệp', source: 'dokkai', sectionIndex: 2, tipVi: 'Loại trừ ngay các phương án quá trực diện, áp đặt hoặc sai chủ thể hành động.' },
  { id: 'lv12', num: 12, chapter: 'ch4', title: 'Thử thách Tổng hợp J1+', desc: 'Tổng ôn hỗn hợp Kính ngữ + Điện thoại + Email + Đọc hiểu', source: 'mix', tipVi: 'Giữ nhịp bình tĩnh: xác định phe ウチ/ソト trước rồi mới chọn cấu trúc câu.' }
];

export function getQuestSummary() {
  const st = store.getState();
  const prog = st.questProgress || {};
  let cleared = 0;
  let totalStars = 0;
  let nextLevel = QUEST_LEVELS[0];
  for (const lv of QUEST_LEVELS) {
    const p = prog[lv.id];
    if (p && p.stars > 0) {
      cleared += 1;
      totalStars += p.stars;
    } else if (nextLevel === QUEST_LEVELS[0] && cleared > 0 && !prog[lv.id]) {
      nextLevel = lv;
    }
  }
  const firstUnfinished = QUEST_LEVELS.find(lv => !(prog[lv.id]?.stars > 0));
  if (firstUnfinished) nextLevel = firstUnfinished;
  else nextLevel = QUEST_LEVELS[QUEST_LEVELS.length - 1];

  return {
    xp: st.xp || 0,
    cleared,
    totalLevels: QUEST_LEVELS.length,
    totalStars,
    maxStars: QUEST_LEVELS.length * 3,
    nextLevel
  };
}

function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// Split an authentic Japanese sentence into 3–5 natural phrase tiles using Intl.Segmenter (never mid-word)
const jpWordSegmenter = (typeof Intl !== 'undefined' && Intl.Segmenter)
  ? new Intl.Segmenter('ja', { granularity: 'word' })
  : null;

function splitIntoTiles(sentence) {
  const clean = String(sentence || '').replace(/\s+/g, '').trim();
  if (clean.length < 8) return null;

  let rawParts;
  if (jpWordSegmenter) {
    rawParts = Array.from(jpWordSegmenter.segment(clean), s => s.segment).filter(Boolean);
    // Attach standalone punctuation & tiny particles/auxiliaries onto the preceding word
    const merged = [];
    for (const seg of rawParts) {
      if (merged.length > 0 && (/^[、。！？）」』・]+$/.test(seg) || seg.length === 1)) {
        merged[merged.length - 1] += seg;
      } else {
        merged.push(seg);
      }
    }
    rawParts = merged;
  } else {
    rawParts = clean
      .split(/(?<=[、。！？]|は|が|を|に|で|と|ので|から|まして|ですが)/)
      .filter(Boolean);
  }

  const tiles = [...rawParts];
  // Merge shortest adjacent pairs until we have 3–5 balanced natural tiles
  const targetMax = clean.length <= 14 ? 3 : (clean.length <= 22 ? 4 : 5);
  while (tiles.length > targetMax) {
    let minIdx = 0;
    let minLen = Infinity;
    for (let i = 0; i < tiles.length - 1; i++) {
      const sum = tiles[i].length + tiles[i + 1].length;
      if (sum < minLen) { minLen = sum; minIdx = i; }
    }
    tiles.splice(minIdx, 2, tiles[minIdx] + tiles[minIdx + 1]);
  }
  return tiles.length >= 2 ? tiles : null;
}

function parseEmailSlots(group) {
  const raw = String(group?.expressions || '');
  const slotRegex = /([①②③④⑤⑥])\s*\n([\s\S]*?)(?=\n[①②③④⑤⑥]\s*\n|$)/g;
  const slots = [];
  let m;
  while ((m = slotRegex.exec(raw)) !== null) {
    const chips = reflowJapanese(m[2]).replace(/\n+/g, '').split('／').map(s => s.trim()).filter(Boolean);
    if (chips.length) slots.push(chips);
  }
  return slots;
}

function buildStepsForLevel(level, data, phoneQuizQs) {
  const keigoQs = data.keigoPractical?.questions || [];
  const dokkaiQs = data.dokkai?.allQuestions || [];
  const phoneUnits = data.phone?.units || [];
  const emailGroups = data.email?.idiom_groups_11 || [];
  const steps = [];

  const makeJudgeStep = (q, pickNg) => {
    const m = String(q.question || '').match(/【([^】]+)】/);
    const scene = m ? m[1] : (q.part || 'Tình huống công sở');
    const ngOpts = (q.options || []).filter((_, i) => i + 1 !== q.answer);
    const phrase = pickNg && ngOpts.length ? ngOpts[Math.floor(Math.random() * ngOpts.length)] : q.answer_text;
    return {
      kind: 'judge',
      badge: 'Phản xạ Đúng / Sai',
      context: scene,
      phrase,
      isOk: !pickNg,
      correctPhrase: q.answer_text,
      explanation: q.explanation || '',
      rawQuestion: q
    };
  };

  const makeAssembleStep = (tiles, context, tipVi, rawQuestion = null) => {
    const target = tiles.join('');
    let pool = tiles.map((text, idx) => ({ id: idx, text }));
    // Ensure shuffled order differs from original
    for (let tries = 0; tries < 5; tries++) {
      pool = shuffle(pool);
      if (pool.map(x => x.text).join('') !== target) break;
    }
    return {
      kind: 'assemble',
      badge: 'Ghép mảnh câu chuẩn',
      context,
      tiles,
      pool,
      target,
      tipVi,
      rawQuestion
    };
  };

  const makeMcqStep = (q, badge = 'Trắc nghiệm tình huống') => ({
    kind: 'mcq',
    badge,
    passage: q.passage || '',
    question: q.question || '',
    options: q.options || [],
    answer: Number(q.answer),
    answer_text: q.answer_text || (q.options || [])[Number(q.answer) - 1] || '',
    explanation: q.explanation || '',
    rawQuestion: q
  });

  if (level.source === 'keigo') {
    const pool = shuffle(keigoQs.filter(q => level.parts.includes(q.part)));
    if (pool[0]) steps.push(makeJudgeStep(pool[0], true));
    if (pool[1]) steps.push(makeMcqStep(pool[1], 'Chọn câu Kính ngữ chuẩn'));
    if (pool[2]) {
      const tiles = splitIntoTiles(pool[2].answer_text);
      if (tiles) steps.push(makeAssembleStep(tiles, `Ghép câu chuẩn: ${pool[2].question.match(/【([^】]+)】/)?.[1] || 'Kính ngữ'}`, level.tipVi, pool[2]));
      else steps.push(makeMcqStep(pool[2]));
    }
    if (pool[3]) steps.push(makeJudgeStep(pool[3], false));
    if (pool[4]) steps.push(makeMcqStep(pool[4], 'Chọn câu Kính ngữ chuẩn'));
    if (pool[5]) {
      const tiles = splitIntoTiles(pool[5].answer_text);
      if (tiles) steps.push(makeAssembleStep(tiles, `Ghép câu chuẩn: ${pool[5].question.match(/【([^】]+)】/)?.[1] || 'Kính ngữ'}`, level.tipVi, pool[5]));
      else steps.push(makeJudgeStep(pool[5], true));
    }
  } else if (level.source === 'phone') {
    const [uMin, uMax] = level.unitRange;
    const unitsIn = shuffle(phoneUnits.filter(u => u.unit >= uMin && u.unit <= uMax));
    const qsIn = shuffle((phoneQuizQs || []).filter(q => {
      const m = String(q.id || '').match(/^01_u(\d+)_/);
      const uno = m ? Number(m[1]) : 0;
      return uno >= uMin && uno <= uMax;
    }));
    if (unitsIn[0]) {
      const tiles = splitIntoTiles(unitsIn[0].key_sentence);
      if (tiles) steps.push(makeAssembleStep(tiles, `Bài ${unitsIn[0].unit}: ${unitsIn[0].title}`, level.tipVi));
    }
    if (qsIn[0]) steps.push(makeMcqStep(qsIn[0], 'Phản xạ Điện thoại'));
    if (qsIn[1]) steps.push(makeMcqStep(qsIn[1], 'Phản xạ Điện thoại'));
    if (unitsIn[1]) {
      const tiles = splitIntoTiles(unitsIn[1].key_sentence);
      if (tiles) steps.push(makeAssembleStep(tiles, `Bài ${unitsIn[1].unit}: ${unitsIn[1].title}`, level.tipVi));
    }
    if (qsIn[2]) steps.push(makeMcqStep(qsIn[2], 'Phản xạ Điện thoại'));
    if (qsIn[3]) steps.push(makeMcqStep(qsIn[3], 'Phản xạ Điện thoại'));
  } else if (level.source === 'email' || level.source === 'email_keigo') {
    const groups = emailGroups.filter(g => (level.idiomIds || []).includes(g.id));
    groups.forEach(g => {
      const slots = parseEmailSlots(g);
      if (slots.length >= 3) {
        const picked1 = slots.map(ch => ch[Math.floor(Math.random() * Math.min(ch.length, 4))]);
        steps.push(makeAssembleStep(picked1, `Ghép câu Email: ${g.title}`, level.tipVi));
        const picked2 = slots.map(ch => ch[Math.floor(Math.random() * ch.length)]);
        steps.push(makeAssembleStep(picked2, `Biến tấu câu Email: ${g.title}`, level.tipVi));
      }
    });
    const kPool = shuffle(
      level.parts
        ? keigoQs.filter(q => level.parts.includes(q.part))
        : keigoQs.filter(q => q.part.includes('メール') || q.part.includes('お礼'))
    );
    if (kPool[0]) steps.push(makeJudgeStep(kPool[0], true));
    if (kPool[1]) steps.push(makeMcqStep(kPool[1], 'Tình huống Email & Xin lỗi'));
  } else if (level.source === 'dokkai') {
    const secQs = shuffle(dokkaiQs.filter(q => q.sectionIndex === level.sectionIndex));
    secQs.slice(0, 6).forEach(q => steps.push(makeMcqStep(q, `Đọc hiểu Section ${level.sectionIndex}`)));
  } else {
    // Mixed J1+ Boss Challenge
    const kPool = shuffle(keigoQs);
    const pPool = shuffle(phoneQuizQs || []);
    const dPool = shuffle(dokkaiQs);
    if (kPool[0]) steps.push(makeJudgeStep(kPool[0], true));
    if (emailGroups[0]) {
      const slots = parseEmailSlots(emailGroups[0]);
      if (slots.length >= 3) steps.push(makeAssembleStep(slots.map(ch => ch[0]), 'Ghép câu Email mở đầu chuẩn VIP', level.tipVi));
    }
    if (pPool[0]) steps.push(makeMcqStep(pPool[0], 'Điện thoại công sở'));
    if (dPool[0]) steps.push(makeMcqStep(dPool[0], 'Đọc hiểu BJT J1+'));
    if (kPool[1]) steps.push(makeJudgeStep(kPool[1], false));
    if (dPool[1]) steps.push(makeMcqStep(dPool[1], 'Đọc hiểu BJT J1+'));
  }

  return steps.slice(0, 6);
}

function renderStarsHtml(count = 0, max = 3) {
  let out = '';
  for (let i = 1; i <= max; i++) {
    out += `<span class="quest-star ${i <= count ? 'filled' : ''}">${i <= count ? ICONS.starFilled : ICONS.star}</span>`;
  }
  return out;
}

export function renderQuest(container, data, navigate, opts = {}) {
  let subMode = opts.subMode === 'minigames' || opts.gameId ? 'minigames' : 'map';
  let initialGameId = opts.gameId || null;
  let mgCleanup = null;
  let phoneQuizQs = null;
  let activeLevel = null;
  let steps = [];
  let stepIdx = 0;
  let correctCount = 0;
  let stepAnswered = null; // { isCorrect, userChoice }
  let selectedTileIds = []; // for 'assemble'
  let finishedResult = null;

  function clearMg() {
    if (typeof mgCleanup === 'function') { mgCleanup(); mgCleanup = null; }
  }

  const quizPromise = loadQuizById(data.manifest, '01_phone_quiz').then(q => {
    phoneQuizQs = q?.questions || [];
  }).catch(() => { phoneQuizQs = []; });

  async function startLevel(levelId) {
    const lv = QUEST_LEVELS.find(x => x.id === levelId) || QUEST_LEVELS[0];
    if (!phoneQuizQs) await quizPromise;
    activeLevel = lv;
    steps = buildStepsForLevel(lv, data, phoneQuizQs);
    stepIdx = 0;
    correctCount = 0;
    stepAnswered = null;
    selectedTileIds = [];
    finishedResult = null;
    draw();
  }

  function finishCurrentStep(isCorrect, userChoice, step) {
    if (stepAnswered) return;
    stepAnswered = { isCorrect, userChoice };
    if (isCorrect) {
      correctCount += 1;
      playCorrectSfx();
    } else {
      playWrongSfx();
      if (step.rawQuestion) {
        const rq = step.rawQuestion;
        store.recordAnswer(rq.qKey || rq.id, false, {
          source: `Màn ${activeLevel?.num}: ${activeLevel?.title}`,
          section: rq.part || rq.section || 'Học qua màn',
          question: rq.question,
          passage: rq.passage || '',
          options: rq.options,
          answer: rq.answer,
          answer_text: rq.answer_text,
          explanation: rq.explanation
        });
      }
    }
    draw();
  }

  function goNextStep() {
    if (stepIdx + 1 >= steps.length) {
      finishedResult = store.recordQuestResult(activeLevel.id, correctCount, steps.length);
      playLevelClearSfx();
    } else {
      stepIdx += 1;
      stepAnswered = null;
      selectedTileIds = [];
    }
    draw();
  }

  function renderModeTabs() {
    return `
      <div class="compact-control-bar" style="margin-bottom:14px">
        <div class="submode-group">
          <button class="submode-btn ${subMode === 'map' ? 'active' : ''}" data-qsub="map">${ICONS.compass} Bản đồ 12 Màn</button>
          <button class="submode-btn ${subMode === 'minigames' ? 'active' : ''}" data-qsub="minigames">${ICONS.zap} 7 Game Phản xạ</button>
        </div>
      </div>
    `;
  }

  function bindModeTabs() {
    container.querySelectorAll('[data-qsub]').forEach(btn => {
      btn.addEventListener('click', () => {
        if (subMode === btn.dataset.qsub) return;
        clearMg();
        subMode = btn.dataset.qsub;
        initialGameId = null;
        draw();
      });
    });
  }

  function draw() {
    if (activeLevel) {
      clearMg();
      setFocusTheater(true);
      drawPlayer();
    } else if (subMode === 'minigames') {
      clearMg();
      container.innerHTML = `${renderModeTabs()}<div id="quest-mg-stage"></div>`;
      bindModeTabs();
      const stage = container.querySelector('#quest-mg-stage');
      mgCleanup = renderMinigames(stage, data, navigate, { gameId: initialGameId });
      initialGameId = null;
    } else {
      clearMg();
      setFocusTheater(false);
      drawMap();
    }
  }

  function drawMap() {
    const st = store.getState();
    const sum = getQuestSummary();
    const prog = st.questProgress || {};

    container.innerHTML = `
      ${renderModeTabs()}
      <div class="card quest-hero-banner">
        <div>
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:6px">
            <span class="pill pill-indigo">Học ngắn 3 phút / màn</span>
            <span class="pill pill-ocher tabular">${ICONS.zap} ${sum.xp} XP</span>
            <span class="pill pill-matcha tabular">${sum.totalStars} / ${sum.maxStars} Sao</span>
          </div>
          <h2 style="margin:0 0 4px;font-family:var(--font-serif);font-size:20px">Lộ trình Qua màn BJT (Level 1 → Level 12)</h2>
          <p style="margin:0;font-size:13.5px;color:var(--ink-2)">
            Mỗi màn gồm 6 bước ngắn xen kẽ Phản xạ Đúng–Sai, Ghép mảnh câu &amp; Tình huống công sở. Không phạt tim — làm sai lưu ngay vào Sổ tay.
          </p>
        </div>
        <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
          <button class="btn btn-sm" id="quest-sound-btn" title="Bật / tắt âm thanh phản hồi">
            ${st.soundEnabled ? ICONS.audio : ICONS.volumeOff} ${st.soundEnabled ? 'Âm thanh: Bật' : 'Âm thanh: Tắt'}
          </button>
          <button class="btn btn-primary" id="quest-play-next">
            ${ICONS.zap} Chơi Màn ${sum.nextLevel.num}: ${esc(sum.nextLevel.title)} →
          </button>
        </div>
      </div>

      <div class="quest-chapters-stack">
        ${QUEST_CHAPTERS.map(ch => {
          const chLevels = QUEST_LEVELS.filter(lv => lv.chapter === ch.id);
          return `
            <section class="quest-chapter-block">
              <div class="quest-chapter-head">
                <span class="pill pill-${ch.accent}">${esc(ch.badge)}</span>
                <h3>${esc(ch.title)}</h3>
              </div>
              <div class="quest-nodes-grid">
                ${chLevels.map(lv => {
                  const p = prog[lv.id];
                  const isDone = Boolean(p && p.stars > 0);
                  const isNext = sum.nextLevel.id === lv.id;
                  const isLocked = lv.num > 3 && !store.isPro();
                  return `
                    <button class="quest-node-card ${isDone ? 'is-done' : ''} ${isNext ? 'is-next' : ''} ${isLocked ? 'is-locked-pro' : ''}" data-start-lv="${lv.id}">
                      <div class="quest-node-top">
                        <span class="quest-lv-badge">Màn ${lv.num} ${isLocked ? '• PRO' : ''}</span>
                        <div class="quest-stars-row">${isLocked ? ICONS.lock : renderStarsHtml(p?.stars || 0, 3)}</div>
                      </div>
                      <div class="quest-node-title">${esc(lv.title)}</div>
                      <div class="quest-node-desc">${esc(lv.desc)}</div>
                      <div class="quest-node-foot">
                        <span>${isDone ? `Kỷ lục: ${p.bestPct}%` : '~3 phút • 6 bước'}</span>
                        <strong style="color:var(--indigo)">${isDone ? 'Ôn lại →' : (isNext ? 'Học ngay →' : 'Bắt đầu →')}</strong>
                      </div>
                    </button>
                  `;
                }).join('')}
              </div>
            </section>
          `;
        }).join('')}
      </div>
    `;

    bindModeTabs();
    container.querySelector('#quest-sound-btn')?.addEventListener('click', () => {
      const on = store.toggleSound();
      showToast(on ? 'Đã bật âm thanh phản hồi nhẹ' : 'Đã tắt âm thanh phản hồi');
      draw();
    });
    container.querySelector('#quest-play-next')?.addEventListener('click', () => startLevel(sum.nextLevel.id));
    container.querySelectorAll('[data-start-lv]').forEach(btn => {
      btn.addEventListener('click', () => {
        const lv = QUEST_LEVELS.find(l => l.id === btn.dataset.startLv);
        if (lv && lv.num > 3 && !requirePro(`Màn ${lv.num}: ${lv.title}`)) return;
        startLevel(btn.dataset.startLv);
      });
    });
  }

  function drawPlayer() {
    const st = store.getState();
    const pct = steps.length ? Math.round(((stepIdx + (stepAnswered || finishedResult ? 1 : 0)) / steps.length) * 100) : 0;

    if (finishedResult) {
      const nextLv = QUEST_LEVELS.find(l => l.num === activeLevel.num + 1);
      container.innerHTML = `
        <div class="card quest-clear-card">
          <span class="pill pill-matcha">HOÀN THÀNH MÀN ${activeLevel.num}</span>
          <div class="quest-clear-stars">${renderStarsHtml(finishedResult.stars, 3)}</div>
          <h2 style="margin:6px 0 4px;font-family:var(--font-serif);font-size:24px">${esc(activeLevel.title)}</h2>
          <p style="margin:0 0 18px;color:var(--ink-2)">
            Đúng <strong>${correctCount} / ${steps.length}</strong> bước (${finishedResult.pct}%) • Nhận thưởng <strong style="color:var(--ocher)">+${finishedResult.earnedXp} XP</strong>
          </p>
          <div class="quest-tip-takeaway">
            <strong>Mẹo ghi nhớ của màn này:</strong> ${esc(activeLevel.tipVi)}
          </div>
          <div style="display:flex;justify-content:center;gap:10px;flex-wrap:wrap;margin-top:20px">
            <button class="btn" id="q-back-map">${ICONS.arrowLeft} Về Bản đồ 12 Màn</button>
            <button class="btn" id="q-replay-lv">${ICONS.refresh} ${finishedResult.stars >= 3 ? 'Chơi lại màn này' : 'Chơi lại lấy 3 Sao'}</button>
            ${nextLv ? `<button class="btn btn-primary" id="q-next-lv">Màn ${nextLv.num}: ${esc(nextLv.title)} →</button>` : ''}
          </div>
        </div>
      `;
      container.querySelector('#q-back-map')?.addEventListener('click', () => { activeLevel = null; draw(); });
      container.querySelector('#q-replay-lv')?.addEventListener('click', () => startLevel(activeLevel.id));
      container.querySelector('#q-next-lv')?.addEventListener('click', () => startLevel(nextLv.id));
      return;
    }

    const step = steps[stepIdx];
    if (!step) {
      activeLevel = null;
      draw();
      return;
    }

    const assembledText = step.kind === 'assemble'
      ? selectedTileIds.map(id => step.pool.find(t => t.id === id)?.text || '').join('')
      : '';

    container.innerHTML = `
      <div class="card quest-player-shell">
        <div class="quest-player-top">
          <button class="btn btn-sm btn-ghost" id="q-exit-btn">${ICONS.arrowLeft} Bản đồ</button>
          <div class="quest-prog-track">
            <div class="quest-prog-fill" style="width:${pct}%"></div>
          </div>
          <span class="pill pill-indigo tabular">${stepIdx + 1} / ${steps.length}</span>
          <button class="btn btn-icon btn-sm" id="q-sound-toggle" title="Bật / tắt âm thanh">
            ${st.soundEnabled ? ICONS.audio : ICONS.volumeOff}
          </button>
        </div>

        <div class="quest-step-meta">
          <span class="pill">Màn ${activeLevel.num}: ${esc(activeLevel.title)}</span>
          <span class="pill pill-ocher">${esc(step.badge)}</span>
        </div>

        ${step.kind === 'judge' ? `
          <div class="quest-prompt-box">
            <div class="quest-sub-lbl">BỐI CẢNH: ${esc(step.context)}</div>
            <div class="quest-big-jp">「${esc(step.phrase)}」</div>
            <button class="btn btn-sm" data-tts="${esc(step.phrase)}">${ICONS.audio} Nghe phát âm bản xứ</button>
          </div>
          <p style="text-align:center;font-size:13.5px;color:var(--ink-2);margin:12px 0">Câu nói này trong công sở Nhật là <strong>Thất lễ / Sai</strong> hay <strong>Chuẩn BJT</strong>?</p>
          ${!stepAnswered ? `
            <div class="game-choice-row">
              <button class="game-choice-btn choice-ng" id="q-judge-ng">
                <span class="choice-symbol">×</span>
                <span><strong>Thất lễ / Sai</strong><small>Không nên dùng</small></span>
              </button>
              <button class="game-choice-btn choice-ok" id="q-judge-ok">
                <span class="choice-symbol">◎</span>
                <span><strong>Chuẩn công sở</strong><small>Dùng được ngay</small></span>
              </button>
            </div>
          ` : ''}
        ` : ''}

        ${step.kind === 'assemble' ? `
          <div class="quest-prompt-box" style="text-align:left">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:8px">
              <div class="quest-sub-lbl" style="margin:0">GHÉP CÁC MẢNH THÀNH CÂU CHUẨN: ${esc(step.context)}</div>
              <button class="btn btn-sm" data-tts="${esc(step.target)}">${ICONS.audio} Nghe gợi ý</button>
            </div>

            <div class="assemble-dropzone ${stepAnswered ? (stepAnswered.isCorrect ? 'is-ok' : 'is-ng') : ''}">
              ${selectedTileIds.length ? selectedTileIds.map(id => {
                const tile = step.pool.find(t => t.id === id);
                return `<button class="assemble-chip placed" data-remove-tile="${id}" ${stepAnswered ? 'disabled' : ''}>${esc(tile?.text || '')}</button>`;
              }).join('') : `<span style="color:var(--muted);font-size:13px">Bấm các mảnh bên dưới theo đúng thứ tự câu tiếng Nhật...</span>`}
            </div>
          </div>

          <div class="assemble-bank">
            ${step.pool.map(t => {
              const used = selectedTileIds.includes(t.id);
              return `<button class="assemble-chip ${used ? 'used' : ''}" data-pick-tile="${t.id}" ${used || stepAnswered ? 'disabled' : ''}>${esc(t.text)}</button>`;
            }).join('')}
          </div>

          ${!stepAnswered ? `
            <div style="display:flex;justify-content:space-between;align-items:center;margin-top:14px;gap:8px">
              <button class="btn btn-sm btn-ghost" id="q-clear-tiles" ${!selectedTileIds.length ? 'disabled' : ''}>Xếp lại</button>
              <button class="btn btn-primary" id="q-check-assemble" ${selectedTileIds.length !== step.pool.length ? 'disabled' : ''}>Kiểm tra câu ghép</button>
            </div>
          ` : ''}
        ` : ''}

        ${step.kind === 'mcq' ? `
          ${step.passage ? `<div class="jp-prompt" style="margin-bottom:10px">${esc(reflowJapanese(step.passage))}</div>` : ''}
          <div class="jp-prompt" style="margin-bottom:12px;font-weight:600">
            <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px">
              <span>${esc(reflowJapanese(step.question))}</span>
              <button class="btn-tts-inline" data-tts="${esc(step.question)}" title="Nghe câu hỏi">${ICONS.audio}</button>
            </div>
          </div>
          <div class="option-list" style="margin-top:0">
            ${step.options.map((opt, oi) => {
              const n = oi + 1;
              let cls = 'option-btn';
              if (stepAnswered) {
                if (n === step.answer) cls += ' correct';
                else if (n === stepAnswered.userChoice) cls += ' wrong';
              }
              return `
                <button class="${cls}" data-q-opt="${n}" ${stepAnswered ? 'disabled' : ''}>
                  <span class="option-num">${n}</span>
                  <span style="flex:1">${esc(opt)}</span>
                </button>
              `;
            }).join('')}
          </div>
        ` : ''}

        ${stepAnswered ? `
          <div class="quest-feedback-bar ${stepAnswered.isCorrect ? 'ok' : 'ng'}">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:6px">
              <strong style="font-size:15px">
                ${stepAnswered.isCorrect ? 'Chính xác! +15 XP' : 'Chưa đúng — Xem đáp án chuẩn nhé!'}
              </strong>
              ${(step.correctPhrase || step.target || step.answer_text) ? `
                <button class="btn btn-sm" data-tts="${esc(step.correctPhrase || step.target || step.answer_text)}">${ICONS.audio} Nghe câu chuẩn</button>
              ` : ''}
            </div>
            ${!stepAnswered.isCorrect && (step.correctPhrase || step.target || step.answer_text) ? `
              <div style="padding:7px 10px;border-radius:7px;background:var(--surface);border:1px solid var(--matcha-border);font-family:var(--font-jp);font-weight:700;margin-bottom:6px">
                ◎ ${esc(step.correctPhrase || step.target || step.answer_text)}
              </div>
            ` : ''}
            <div style="font-size:13px;color:var(--ink-2);margin-bottom:6px"><strong>Mẹo nhanh:</strong> ${esc(activeLevel.tipVi)}</div>
            ${step.explanation ? `<div class="explanation-box" style="margin-top:6px;background:var(--surface)">${formatExplanationHtml(step.explanation)}</div>` : ''}
            <div style="display:flex;justify-content:flex-end;margin-top:12px">
              <button class="btn btn-primary" id="q-next-step">
                ${stepIdx + 1 >= steps.length ? 'Hoàn thành màn →' : 'Tiếp tục →'}
              </button>
            </div>
          </div>
        ` : ''}
      </div>
    `;

    // Bind player events
    container.querySelector('#q-exit-btn')?.addEventListener('click', () => { activeLevel = null; draw(); });
    container.querySelector('#q-sound-toggle')?.addEventListener('click', () => { store.toggleSound(); draw(); });
    container.querySelectorAll('[data-tts]').forEach(b => b.addEventListener('click', e => {
      e.stopPropagation();
      speakJapanese(b.dataset.tts);
    }));

    // Judge handlers
    container.querySelector('#q-judge-ng')?.addEventListener('click', () => finishCurrentStep(step.isOk === false, false, step));
    container.querySelector('#q-judge-ok')?.addEventListener('click', () => finishCurrentStep(step.isOk === true, true, step));

    // Assemble handlers
    container.querySelectorAll('[data-pick-tile]').forEach(b => {
      b.addEventListener('click', () => {
        const id = Number(b.dataset.pickTile);
        if (!selectedTileIds.includes(id)) {
          selectedTileIds.push(id);
          draw();
        }
      });
    });
    container.querySelectorAll('[data-remove-tile]').forEach(b => {
      b.addEventListener('click', () => {
        const id = Number(b.dataset.removeTile);
        selectedTileIds = selectedTileIds.filter(x => x !== id);
        draw();
      });
    });
    container.querySelector('#q-clear-tiles')?.addEventListener('click', () => {
      selectedTileIds = [];
      draw();
    });
    container.querySelector('#q-check-assemble')?.addEventListener('click', () => {
      finishCurrentStep(assembledText === step.target, assembledText, step);
    });

    // MCQ handlers
    container.querySelectorAll('[data-q-opt]').forEach(b => {
      b.addEventListener('click', () => {
        const n = Number(b.dataset.qOpt);
        finishCurrentStep(n === step.answer, n, step);
      });
    });

    container.querySelector('#q-next-step')?.addEventListener('click', goNextStep);
  }

  if (opts.levelId) {
    startLevel(opts.levelId);
  } else {
    draw();
  }

  return () => {
    clearMg();
    setFocusTheater(false);
  };
}
