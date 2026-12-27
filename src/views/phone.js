// Visual Phone Call Studio — 35 Units with 2-Way Chat Bubbles, Roleplay Masking, Inline Reply Mini-Game & Clean Vocab
import { ICONS } from '../core/icons.js';
import { store, showToast } from '../core/store.js';
import { speakJapanese } from '../core/audioPlayer.js';
import { exportPhoneKeySentencesToAnki } from '../core/ankiExport.js';
import { loadQuizById } from '../core/dataLoader.js';
import { reflowJapanese, formatExplanationHtml } from '../core/formatJp.js';

function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function cleanDialogueLine(raw) {
  return reflowJapanese(String(raw || ''))
    .replace(/[①②③④⑤⑥⑦⑧⑨⑩]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function parseCleanVocab(rawVocab) {
  const lines = String(rawVocab || '')
    .split(/\r?\n/)
    .map(l => l.trim())
    .filter(Boolean);
  let start = 0;
  if (lines[0] === '日本語' && lines[1] === '英語') start = 4;
  const items = [];
  let i = start;
  while (i + 3 < lines.length) {
    const jp = lines[i];
    const en = lines[i + 1];
    const ko = lines[i + 3];
    // Korean Hangul check guarantees exact 4-column row alignment and drops leaked margin notes
    if (/[\uAC00-\uD7AF]/.test(ko) && /[A-Za-z]/.test(en)) {
      items.push({ jp, en });
      i += 4;
    } else {
      i += 1;
    }
  }
  return items;
}

function parseChatScenes(rawScript, unitQuestions) {
  const text = String(rawScript || '');
  // Extract coaching tips (① ... → ...)
  const tips = [];
  const tipRegex = /([①-⑥])\s*([^\n→]+)\s*\n?\s*→\s*([\s\S]*?)(?=(?:[①-⑥]\s*[^\n]+\s*\n?\s*→)|(?:[ABC]\s*「)|(?:チャレンジ)|$)/g;
  let tm;
  while ((tm = tipRegex.exec(text)) !== null) {
    const head = reflowJapanese(tm[2]).trim();
    const body = reflowJapanese(tm[3])
      .replace(/(?:スクリプト|チェック\s*\d|CD|ノート|リスニング|モノローグ|録音例)/g, '')
      .trim();
    if (head && body && body.length > 6) {
      tips.push({ head, body: body.slice(0, 220) });
    }
  }

  // Strip explanatory coaching-note paragraphs (→ ...) before extracting spoken dialogue turns
  const dialogueOnly = text
    .split(/\r?\n/)
    .filter(ln => !/^\s*(?:→|[①-⑩]\s*\S|例）)/.test(ln))
    .join('\n');

  // Extract quoted utterances & A/B/C reply options
  const tokenRegex = /([ABC])?\s*「([^」]+)」(?:\s*（([^）]{1,18})）)?/g;
  const scenes = [];
  let curTurns = [];
  let curChoices = [];

  function detectFirstSpeakerIsStaff(firstLine) {
    if (/でございます[。！]?$/.test(firstLine) && !/申します/.test(firstLine)) return true;
    if (/お電話ありがとうございます|はい、.{1,15}(?:部|課|商事|企画|センター)/.test(firstLine)) return true;
    return false;
  }

  function flushScene() {
    if (!curTurns.length && !curChoices.length) return;
    const firstStaff = curTurns.length ? detectFirstSpeakerIsStaff(curTurns[0].text) : false;
    const turns = curTurns.map((t, idx) => {
      const isStaff = firstStaff ? idx % 2 === 0 : idx % 2 === 1;
      return {
        role: isStaff ? 'staff' : 'caller',
        label: isStaff ? 'Bạn (Nhân viên)' : 'Khách / Đối tác',
        text: t.text,
        tone: t.tone
      };
    });

    // Try matching choices A/B/C against verified listening quiz for this unit
    let matchedAnswer = null;
    let explanation = '';
    if (curChoices.length >= 2 && Array.isArray(unitQuestions)) {
      const norm = s => s.replace(/[「」①-⑨\s。、！？]/g, '');
      for (const uq of unitQuestions) {
        const uOpts = (uq.options || []).map(norm);
        const cOpts = curChoices.map(c => norm(c.text));
        const hits = cOpts.filter(co => co && uOpts.some(uo => uo.includes(co) || co.includes(uo)));
        if (hits.length >= 2) {
          matchedAnswer = uq.answer; // 1-based
          explanation = uq.explanation || '';
          break;
        }
      }
    }

    scenes.push({
      turns,
      choices: curChoices.length >= 2 ? curChoices : [],
      answer: matchedAnswer,
      explanation
    });
    curTurns = [];
    curChoices = [];
  }

  let m;
  while ((m = tokenRegex.exec(dialogueOnly)) !== null) {
    const letter = m[1] || '';
    const line = cleanDialogueLine(m[2]);
    const tone = m[3] ? m[3].trim() : '';
    if (!line || line.length < 4) continue;
    // Skip placeholder practice instruction lines
    if (line.includes('あなたの会社名')) continue;

    if (letter) {
      if (letter === 'A' && curChoices.length > 0) {
        flushScene();
      }
      curChoices.push({ letter, text: line, tone });
      if (letter === 'C') {
        flushScene();
      }
    } else {
      if (curChoices.length > 0) {
        flushScene();
      }
      curTurns.push({ text: line, tone });
    }
  }
  flushScene();

  return { scenes: scenes.filter(s => s.turns.length > 0 || s.choices.length >= 2), tips: tips.slice(0, 4) };
}

export function renderPhone(container, data, navigate, opts = {}) {
  const embedded = Boolean(opts.embedded);
  const units = data.phone?.units || [];
  const categories = [...new Set(units.map(u => u.category))];
  let activeCat = 'all';
  let search = '';
  let selectedUnitNo = units[0]?.unit || 1;
  let detailTab = 'chat'; // chat | practice | vocab
  let roleplayMask = false; // blur staff lines to practice speaking
  const revealedBubbles = new Set();
  const sceneReplies = {}; // key -> chosen index (1..3)
  let phoneQuiz = null;
  const unitAnswers = {}; // qId -> 1..4

  // Properly pass data.manifest as 1st argument!
  loadQuizById(data.manifest, '01_phone_quiz').then(q => {
    phoneQuiz = q?.questions || [];
    draw();
  }).catch(() => {});

  function getUnitQuestions(unitNo) {
    const uPrefix = '01_u' + String(unitNo).padStart(2, '0') + '_';
    const uPrefixPart = 'Unit ' + unitNo + ':';
    return (phoneQuiz || []).filter(q => q.id?.startsWith(uPrefix) || q.part?.startsWith(uPrefixPart));
  }

  function draw() {
    const st = store.getState();
    const filtered = units.filter(u => {
      if (activeCat !== 'all' && u.category !== activeCat) return false;
      if (search) {
        const hay = `${u.unit} ${u.title} ${u.key_sentence} ${(u.points || []).join(' ')}`.toLowerCase();
        if (!hay.includes(search.toLowerCase())) return false;
      }
      return true;
    });

    const current = filtered.find(u => u.unit === selectedUnitNo) || units.find(u => u.unit === selectedUnitNo) || filtered[0];
    const isMastered = current && (st.masteredUnits || []).includes(current.unit);
    const unitQs = current ? getUnitQuestions(current.unit) : [];
    const { scenes, tips } = current ? parseChatScenes(current.scripts_roleplay_and_notes, unitQs) : { scenes: [], tips: [] };
    const vocabItems = current
      ? (Array.isArray(current.vocab_items) && current.vocab_items.length ? current.vocab_items : parseCleanVocab(current.vocabulary))
      : [];

    container.innerHTML = `
      ${!embedded ? `
        <div class="page-header">
          <div>
            <h1 class="page-title">Đối ứng Điện thoại Thực chiến (35 Tình huống)</h1>
            <p class="page-desc">Học qua khung Chat 2 chiều, bật chế độ Nhập vai che lời để tập phản xạ nói và làm trắc nghiệm từng bài.</p>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap">
            <button class="btn btn-sm" id="phone-anki-btn">${ICONS.download} Xuất 35 mẫu câu Anki</button>
          </div>
        </div>
      ` : ''}

      <div class="compact-control-bar">
        <div class="submode-group">
          <button class="submode-btn ${detailTab === 'chat' ? 'active' : ''}" data-dtab="chat">${ICONS.phone} Chat & Nhập vai</button>
          <button class="submode-btn ${detailTab === 'practice' ? 'active' : ''}" data-dtab="practice">${ICONS.check} Trắc nghiệm (${unitQs.length})</button>
          <button class="submode-btn ${detailTab === 'vocab' ? 'active' : ''}" data-dtab="vocab">${ICONS.book} Từ vựng (${vocabItems.length})</button>
        </div>
        <select class="search-input compact-select" id="phone-cat-select" aria-label="Lọc nhóm tình huống điện thoại">
          <option value="all" ${activeCat === 'all' ? 'selected' : ''}>Tất cả chủ đề (${units.length} bài)</option>
          ${categories.map(c => `<option value="${esc(c)}" ${activeCat === c ? 'selected' : ''}>${esc(c)}</option>`).join('')}
        </select>
        <input class="search-input compact-search" id="phone-search" type="search" placeholder="Tìm bài (1–35) hoặc mẫu câu..." value="${esc(search)}">
        <button class="btn btn-sm btn-primary" id="phone-launch-sim">${ICONS.phone} Giả lập Nhấc máy</button>
      </div>

      <div class="phone-studio-grid">
        <!-- Left Unit List -->
        <div class="card phone-unit-rail">
          <div class="phone-unit-scroll">
            ${filtered.map(u => {
              const done = (st.masteredUnits || []).includes(u.unit);
              const isAct = current && current.unit === u.unit;
              return `
                <button class="unit-rail-btn ${isAct ? 'active' : ''}" data-unit="${u.unit}">
                  <span class="unit-num-badge ${done ? 'done' : ''}">${u.unit}</span>
                  <span class="unit-rail-title">${esc(u.title)}</span>
                  ${done ? `<span style="color:var(--color-matcha);flex-shrink:0">${ICONS.check}</span>` : ''}
                </button>
              `;
            }).join('') || `<div style="padding:14px;text-align:center;color:var(--text-muted);font-size:0.85rem">Không tìm thấy bài phù hợp.</div>`}
          </div>
        </div>

        <!-- Right Main Workspace -->
        <div class="phone-main-col">
          ${current ? `
            <!-- Key Sentence Hero Card -->
            <div class="card phone-hero-card">
              <div class="phone-hero-top">
                <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
                  <span class="pill pill-indigo">Bài ${current.unit} / 35</span>
                  <span class="pill">${esc(current.category)}</span>
                  <h2 class="phone-unit-heading">${esc(current.title)}</h2>
                </div>
                <div style="display:flex;gap:6px;flex-wrap:wrap">
                  <button class="btn btn-sm ${store.isBookmarked('phone_u' + current.unit) ? 'btn-primary' : ''}" id="phone-bm-btn">
                    ${store.isBookmarked('phone_u' + current.unit) ? ICONS.bookmarkFilled : ICONS.bookmark} Lưu
                  </button>
                  <button class="btn btn-sm ${isMastered ? 'btn-primary' : ''}" id="phone-master-btn">
                    ${ICONS.check} ${isMastered ? 'Đã thuộc' : 'Đánh dấu thuộc'}
                  </button>
                </div>
              </div>

              <div class="phone-key-banner">
                <div>
                  <div class="phone-key-label">MẪU CÂU CỬA MIỆNG CỦA BÀI</div>
                  <div class="phone-key-jp">${esc(current.key_sentence)}</div>
                </div>
                <button class="btn btn-primary btn-sm" id="phone-speak-key">${ICONS.audio} Nghe mẫu</button>
              </div>

              ${(current.points || []).length ? `
                <div class="phone-points-row">
                  ${(current.points || []).map((p, idx) => `
                    <div class="phone-point-chip">
                      <span class="point-idx">${idx + 1}</span>
                      <div style="display:flex;flex-direction:column;gap:2px">
                        <span style="font-family:var(--font-jp);font-weight:600">${esc(p)}</span>
                        ${current.points_vi?.[idx] ? `<span style="font-size:12px;color:var(--indigo);line-height:1.4">${esc(current.points_vi[idx])}</span>` : ''}
                      </div>
                    </div>
                  `).join('')}
                </div>
              ` : ''}
            </div>

            <div style="margin-top:12px">
              ${detailTab === 'chat' ? renderChatTab(current, scenes, tips) : ''}
              ${detailTab === 'practice' ? renderPracticeTab(current, unitQs) : ''}
              ${detailTab === 'vocab' ? renderVocabTab(vocabItems) : ''}
            </div>
          ` : ''}
        </div>
      </div>
    `;

    bindEvents(current, unitQs);
  }

  function renderChatTab(current, scenes, tips) {
    return `
      <div class="card">
        <div class="chat-toolbar">
          <div>
            <strong style="font-size:0.95rem">Mô phỏng cuộc gọi thực tế</strong>
            <span style="font-size:0.82rem;color:var(--text-secondary);margin-left:8px">Bấm loa từng câu để nghe giọng Nhật tự nhiên</span>
          </div>
          <button class="btn btn-sm ${roleplayMask ? 'btn-vermilion' : ''}" id="toggle-roleplay-btn">
            ${roleplayMask ? ICONS.eye : ICONS.eyeOff}
            ${roleplayMask ? 'Đang bật Nhập vai (Hiện lại lời)' : 'Tập Nhập vai (Che lời nhân viên)'}
          </button>
        </div>

        <div class="chat-scenes-stack">
          ${scenes.map((sc, sIdx) => {
            const replyKey = `u${current.unit}_s${sIdx}`;
            const chosenIdx = sceneReplies[replyKey];
            return `
              <div class="chat-scene-box">
                <div class="chat-scene-label">Tình huống gọi #${sIdx + 1}</div>

                <div class="chat-thread">
                  ${sc.turns.map((t, tIdx) => {
                    const bKey = `${replyKey}_t${tIdx}`;
                    const isMasked = roleplayMask && t.role === 'staff' && !revealedBubbles.has(bKey);
                    return `
                      <div class="chat-row ${t.role === 'staff' ? 'is-staff' : 'is-caller'}">
                        <div class="chat-avatar ${t.role === 'staff' ? 'av-staff' : 'av-caller'}">
                          ${t.role === 'staff' ? 'Bạn' : 'Khách'}
                        </div>
                        <div class="chat-bubble ${t.role === 'staff' ? 'bubble-staff' : 'bubble-caller'} ${isMasked ? 'is-masked' : ''}" ${isMasked ? `data-reveal="${bKey}"` : ''}>
                          <div class="chat-meta">
                            <span>${esc(t.label)}</span>
                            ${t.tone ? `<span class="pill" style="font-size:0.7rem">${esc(t.tone)}</span>` : ''}
                          </div>
                          ${isMasked ? `
                            <div class="masked-prompt">Đến lượt bạn nói! Hãy tự nhẩm câu đối ứng rồi <strong>bấm vào đây</strong> để mở đáp án mẫu.</div>
                          ` : `
                            <div class="chat-jp-row">
                              <span class="chat-jp-text">${esc(t.text)}</span>
                              <button class="btn-tts-inline" data-tts="${esc(t.text)}" title="Nghe câu thoại">${ICONS.audio}</button>
                            </div>
                          `}
                        </div>
                      </div>
                    `;
                  }).join('')}
                </div>

                ${sc.choices.length >= 2 ? `
                  <div class="chat-reply-challenge">
                    <div class="reply-challenge-title">
                      ${ICONS.zap} <strong>Phản xạ tổng đài:</strong> Câu nào dưới đây là cách đáp chuẩn mực nhất?
                    </div>
                    <div class="reply-options-grid">
                      ${sc.choices.map((ch, cIdx) => {
                        const num = cIdx + 1;
                        let cls = 'reply-chip';
                        if (chosenIdx !== undefined && sc.answer) {
                          if (num === sc.answer) cls += ' is-correct';
                          else if (num === chosenIdx) cls += ' is-wrong';
                        } else if (chosenIdx === num) {
                          cls += ' is-selected';
                        }
                        return `
                          <button class="${cls}" data-reply-key="${replyKey}" data-reply-num="${num}" data-tts-auto="${esc(ch.text)}">
                            <span class="reply-letter">${esc(ch.letter)}</span>
                            <span class="reply-jp">${esc(ch.text)} ${ch.tone ? `<small style="color:var(--text-muted)">(${esc(ch.tone)})</small>` : ''}</span>
                          </button>
                        `;
                      }).join('')}
                    </div>
                    ${chosenIdx !== undefined && sc.answer ? `
                      <div class="reply-feedback ${chosenIdx === sc.answer ? 'ok' : 'ng'}">
                        <strong>${chosenIdx === sc.answer ? 'Chuẩn xác!' : `Chưa chuẩn — Đáp án đúng là ${sc.choices[sc.answer - 1]?.letter || sc.answer}`}</strong>
                        ${sc.explanation ? `<div style="margin-top:4px;font-family:var(--font-jp)">${esc(reflowJapanese(sc.explanation))}</div>` : ''}
                      </div>
                    ` : ''}
                  </div>
                ` : ''}
              </div>
            `;
          }).join('')}
        </div>

        ${tips.length ? `
          <div class="phone-tips-box">
            <div class="phone-tips-title">Lưu ý tác phong ghi điểm BJT</div>
            <div class="phone-tips-grid">
              ${tips.map(tp => `
                <div class="phone-tip-item">
                  <div class="tip-head">◎ ${esc(tp.head)}</div>
                  <div class="tip-body">${esc(tp.body)}</div>
                </div>
              `).join('')}
            </div>
          </div>
        ` : ''}
      </div>
    `;
  }

  function renderPracticeTab(current, unitQs) {
    if (!phoneQuiz) {
      return `<div class="card" style="padding:24px;text-align:center;color:var(--text-muted)">Đang tải câu hỏi trắc nghiệm...</div>`;
    }
    if (!unitQs.length) {
      return `<div class="card" style="padding:24px;text-align:center;color:var(--text-muted)">Bài này không có câu trắc nghiệm riêng. Hãy luyện trong tab Hội thoại Chat!</div>`;
    }
    return `
      <div style="display:flex;flex-direction:column;gap:12px">
        ${unitQs.map((uq, qi) => {
          const chosen = unitAnswers[uq.id];
          const answered = chosen !== undefined;
          return `
            <div class="card">
              <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;flex-wrap:wrap;gap:6px">
                <span class="pill pill-indigo">Câu ${qi + 1} / ${unitQs.length}</span>
                <span style="font-size:0.8rem;color:var(--text-muted)">${esc(uq.part || '')}</span>
              </div>
              <div class="jp-prompt" style="margin-bottom:10px;font-weight:600">${esc(reflowJapanese(uq.question))}</div>
              <div class="option-list">
                ${(uq.options || []).map((opt, oi) => {
                  const num = oi + 1;
                  let cls = 'option-btn';
                  if (answered) {
                    if (num === uq.answer) cls += ' correct';
                    else if (num === chosen) cls += ' wrong';
                  }
                  return `
                    <button class="${cls}" data-uquiz="${esc(uq.id)}" data-uopt="${num}" ${answered ? 'disabled' : ''}>
                      <span class="option-num">${num}</span>
                      <span style="font-family:var(--font-jp)">${esc(opt)}</span>
                    </button>
                  `;
                }).join('')}
              </div>
              ${answered && uq.explanation ? `
                <div class="explanation-box" style="margin-top:10px;font-family:var(--font-jp)">${formatExplanationHtml(uq.explanation)}</div>
              ` : ''}
            </div>
          `;
        }).join('')}
      </div>
    `;
  }

  function renderVocabTab(vocabItems) {
    return `
      <div class="card">
        <div style="margin-bottom:10px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px">
          <strong style="font-size:0.95rem">Từ vựng &amp; Cụm từ chuyên môn trong bài</strong>
          <span class="pill pill-matcha">Đã dịch Tiếng Việt công sở</span>
        </div>
        <div class="clean-vocab-grid">
          ${vocabItems.map(v => `
            <div class="clean-vocab-card">
              <div>
                <div class="vocab-jp">${esc(v.jp)}</div>
                ${v.vi ? `<div style="font-size:13px;font-weight:600;color:var(--indigo);margin-top:2px">${esc(v.vi)}</div>` : ''}
                <div class="vocab-en">${esc(v.en)}</div>
              </div>
              <button class="btn-tts-inline" data-tts="${esc(v.jp.replace(/（.*）|〜/g, ''))}" title="Nghe từ vựng">${ICONS.audio}</button>
            </div>
          `).join('')}
        </div>
      </div>
    `;
  }

  function bindEvents(current, unitQs) {
    container.querySelector('#phone-anki-btn')?.addEventListener('click', () => exportPhoneKeySentencesToAnki(units));
    container.querySelector('#phone-launch-sim')?.addEventListener('click', () => {
      navigate?.('quest', { subMode: 'minigames', gameId: 'phone_sim' });
    });
    container.querySelector('#phone-cat-select')?.addEventListener('change', e => {
      activeCat = e.target.value;
      draw();
    });

    const sInput = container.querySelector('#phone-search');
    if (sInput) {
      sInput.addEventListener('input', e => {
        search = e.target.value;
        const pos = e.target.selectionStart;
        draw();
        const next = container.querySelector('#phone-search');
        if (next) {
          next.focus();
          next.setSelectionRange(pos, pos);
        }
      });
    }

    container.querySelectorAll('[data-unit]').forEach(b => b.addEventListener('click', () => {
      selectedUnitNo = Number(b.dataset.unit);
      revealedBubbles.clear();
      draw();
    }));

    container.querySelectorAll('[data-dtab]').forEach(b => b.addEventListener('click', () => {
      detailTab = b.dataset.dtab;
      draw();
    }));

    container.querySelector('#toggle-roleplay-btn')?.addEventListener('click', () => {
      roleplayMask = !roleplayMask;
      revealedBubbles.clear();
      draw();
    });

    container.querySelectorAll('[data-reveal]').forEach(el => {
      el.addEventListener('click', () => {
        revealedBubbles.add(el.dataset.reveal);
        draw();
      });
    });

    container.querySelectorAll('[data-reply-key]').forEach(btn => {
      btn.addEventListener('click', () => {
        sceneReplies[btn.dataset.replyKey] = Number(btn.dataset.replyNum);
        if (btn.dataset.ttsAuto) speakJapanese(btn.dataset.ttsAuto);
        draw();
      });
    });

    container.querySelectorAll('[data-uquiz]').forEach(b => {
      b.addEventListener('click', () => {
        const qId = b.dataset.uquiz;
        const chosen = Number(b.dataset.uopt);
        unitAnswers[qId] = chosen;
        const uq = unitQs.find(x => x.id === qId);
        if (uq) {
          store.recordAnswer(qId, chosen === uq.answer, {
            source: `Điện thoại Bài ${current?.unit || ''}`,
            section: uq.part || '',
            question: uq.question,
            options: uq.options,
            answer: uq.answer,
            answer_text: uq.answer_text,
            explanation: uq.explanation
          });
        }
        draw();
      });
    });

    container.querySelectorAll('[data-tts]').forEach(btn => {
      btn.addEventListener('click', e => {
        e.stopPropagation();
        speakJapanese(btn.dataset.tts);
      });
    });

    if (current) {
      container.querySelector('#phone-speak-key')?.addEventListener('click', () => speakJapanese(current.key_sentence));
      container.querySelector('#phone-bm-btn')?.addEventListener('click', () => {
        const added = store.toggleBookmark({
          id: 'phone_u' + current.unit,
          type: 'unit',
          source: `Điện thoại • Bài ${current.unit}`,
          title: `Bài ${current.unit}: ${current.title}`,
          jp: current.key_sentence,
          note: (current.points || []).join(' / '),
          route: 'knowledge',
          params: { tab: 'phone' }
        });
        showToast(added ? 'Đã lưu mẫu câu Điện thoại vào Sổ tay' : 'Đã bỏ lưu');
        draw();
      });
      container.querySelector('#phone-master-btn')?.addEventListener('click', () => {
        store.toggleMasteredUnit(current.unit);
        showToast(store.getState().masteredUnits.includes(current.unit) ? `Đã thuộc Bài ${current.unit}` : `Đã bỏ đánh dấu Bài ${current.unit}`);
        draw();
      });
    }
  }

  draw();
}
