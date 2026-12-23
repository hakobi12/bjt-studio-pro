// Visual Business Email Studio — Interactive 5-Zone Email Anatomy + Email Lego Builder + Clean Phrase Cards
import { ICONS } from '../core/icons.js';
import { store, showToast } from '../core/store.js';
import { loadBookByEntry } from '../core/dataLoader.js';
import { speakJapanese } from '../core/audioPlayer.js';
import { reflowJapanese } from '../core/formatJp.js';

function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

const IDIOM_GROUP_VI = {
  1: '1. Mở đầu Cảm ơn (Lắp 6 mảnh)',
  2: '2. Mở đầu Xin lỗi',
  3: '3. Câu chào Kết thư',
  4: '4. Chúc sức khỏe & Thành công',
  5: '5. Nhắn gửi lời thăm',
  6: '6. Nhờ hướng dẫn & Phối hợp',
  7: '7. Xin thứ lỗi khẩn',
  8: '8. Đề nghị phản hồi',
  9: '9. Mong tiếp tục ủng hộ (Lắp 5 mảnh)',
  10: '10. Chúc công ty phát triển (Lắp 5 mảnh)',
  11: '11. Kết thư ngắn gọn (Lắp 3 mảnh)'
};

const EMAIL_ANATOMY_ZONES = [
  {
    id: 'subject',
    step: '1. 件名',
    labelVi: 'Tiêu đề Email',
    previewJp: '【重要】4月度定例会議の日程変更のお願い（山本商事・鈴木）',
    ruleVi: 'Người Nhật nhìn tiêu đề phải biết ngay 3 thông tin: (1) Mức độ/Hành động cần làm, (2) Nội dung chính, (3) Tên công ty & Người gửi trong ngoặc.',
    ng: '× 会議について / お願い（鈴木）',
    ngWhy: 'Quá chung chung, người nhận không biết họp gì, của công ty nào gửi tới.',
    samples: [
      '【ご確認のお願い】新製品お見積書の送付について（山本商事・鈴木）',
      '【お礼】本日のご打ち合わせのお礼（ABC企画・佐藤）',
      '【至急】納品スケジュール変更のご相談（富士電機・田中）'
    ]
  },
  {
    id: 'recipient',
    step: '2. 宛名',
    labelVi: 'Người nhận & Chức danh',
    previewJp: '株式会社ABC企画\n営業部 部長 佐藤太郎様',
    ruleVi: 'Viết đầy đủ 株式会社 (tuyệt đối không viết tắt (株)). Thứ tự bắt buộc: Tên công ty → Bộ phận → Chức danh → Họ tên + 様 (không gộp 部長様).',
    ng: '× （株）ABC企画 佐藤部長様',
    ngWhy: 'Viết tắt (株) thiếu trang trọng; ghép chức danh + 様 (部長様) là lỗi kính ngữ kép kinh điển trong đề BJT.',
    samples: [
      '株式会社東都商事\n総務部 課長 高橋健一様',
      '株式会社さくら銀行 融資ご担当者様',
      '営業第一課 各位（Dùng khi gửi chung cả nhóm nội bộ）'
    ]
  },
  {
    id: 'opening',
    step: '3. 挨拶・名乗り',
    labelVi: 'Chào mở đầu & Xưng danh',
    previewJp: 'いつも大変お世話になっております。\n株式会社山本商事 営業部の鈴木でございます。',
    ruleVi: 'Với khách hàng/đối tác dùng「いつもお世話になっております」(lần đầu gửi dùng「初めてご連絡いたします」). Với nội bộ công ty dùng「お疲れ様です」.',
    ng: '× こんにちは。山本商事の鈴木です。（Gửi đối tác）',
    ngWhy: 'Email thương mại Nhật không mở đầu bằng こんにちは hay お疲れ様です với khách hàng bên ngoài.',
    samples: [
      '平素より格別のお引き立てを賜り、厚く御礼申し上げます。',
      '初めてメールをお送りいたします。株式会社山本商事の鈴木と申します。',
      'お疲れ様です。営業部の鈴木です。（Chỉ dùng trong nội bộ công ty）'
    ]
  },
  {
    id: 'body',
    step: '4. 本文・要旨',
    labelVi: 'Nội dung chính & Từ đệm',
    previewJp: 'さて、4月15日（水）に予定しておりました定例会議ですが、\n弊社の都合により日程を変更させていただけますでしょうか。\n\n■ 変更希望日時\n・第1希望：4月17日（金）14:00〜15:00\n・第2希望：4月20日（月）10:00〜11:00\n\nご多忙のところ恐れ入りますが、ご検討のほどよろしくお願いいたします。',
    ruleVi: 'Đưa kết luận/mục đích lên câu đầu tiên (dùng さて / 早速ですが). Các thông tin ngày giờ, địa điểm tách thành gạch đầu dòng rõ ràng, kèm từ đệm (恐れ入りますが) khi nhờ vả.',
    ng: '× Viết 1 đoạn văn dài 15 dòng không xuống dòng, để ngày giờ chìm trong chữ.',
    ngWhy: 'Khó đọc nhanh trên màn hình máy tính và dễ làm đối tác bỏ sót lịch hẹn.',
    samples: [
      '早速ではございますが、先日ご依頼いただいた資料を添付にてお送りいたします。',
      '誠に恐れ入りますが、4月10日（金）までにご返信いただけますと幸いです。',
      'お忙しいところお手数をおかけいたしますが、何卒よろしくお願い申し上げます。'
    ]
  },
  {
    id: 'closing',
    step: '5. 結び・署名',
    labelVi: 'Kết thư & Chữ ký',
    previewJp: '取り急ぎ、日程変更のお願いまで申し上げます。\n引き続き何卒よろしくお願い申し上げます。\n----------------------------------\n株式会社山本商事 営業部 鈴木一郎\nTEL: 03-1234-5678 / Email: suzuki@yamamoto.co.jp\n----------------------------------',
    ruleVi: 'Khép lại bằng câu kết tương ứng mục đích (cảm ơn / nhờ vả / xin lỗi) và luôn đính kèm khung chữ ký (署名) để khách tiện gọi điện ngay khi cần.',
    ng: '× Kết thúc cụt lủn bằng「以上です。」khi gửi khách hàng.',
    ngWhy: '「以上です」tạo cảm giác lạnh lùng, áp đặt khi gửi ra ngoài công ty.',
    samples: [
      'まずは略儀ながら、書面（メール）にてお礼申し上げます。',
      '末筆ながら、貴社のますますのご発展を心よりお祈り申し上げます。',
      '引き続き変わらぬご愛顧を賜りますようお願い申し上げます。'
    ]
  }
];

function parseIdiomGroup(group) {
  const raw = String(group?.expressions || '').trim();
  const isBuilder = /候補から一つずつ選びます/.test(raw) || /\n①\n/.test(raw);

  if (isBuilder) {
    const slotRegex = /([①②③④⑤⑥])\s*\n([\s\S]*?)(?=\n[①②③④⑤⑥]\s*\n|$)/g;
    const slots = [];
    let m;
    while ((m = slotRegex.exec(raw)) !== null) {
      const marker = m[1];
      const joined = reflowJapanese(m[2]).replace(/\n+/g, '');
      const chips = joined
        .split('／')
        .map(s => s.trim())
        .filter(Boolean);
      if (chips.length) {
        slots.push({ marker, chips });
      }
    }
    return { isBuilder: slots.length >= 2, slots, sections: [] };
  }

  // Phrase bank (Groups #2..#8)
  const lines = raw.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  const sections = [];
  let curTitle = group.title;
  let buf = '';

  function flushBuf() {
    if (!buf.trim()) return;
    const phrases = reflowJapanese(buf)
      .replace(/\n+/g, '')
      .split('／')
      .map(s => s.trim())
      .filter(s => s.length >= 3);
    if (phrases.length) {
      sections.push({ subtitle: curTitle, phrases });
    }
    buf = '';
  }

  for (const ln of lines) {
    // Detect subheading like "ごぶさたのお詫び" or "陳謝のお詫び" (no slash, no period, short)
    if (!ln.includes('／') && !ln.endsWith('。') && !ln.endsWith('ます') && !ln.endsWith('さい') && ln.length <= 16 && buf.includes('。')) {
      flushBuf();
      curTitle = ln;
    } else {
      buf += (buf ? '\n' : '') + ln;
    }
  }
  flushBuf();

  return { isBuilder: false, slots: [], sections };
}

function parseChapterSubsections(content) {
  const clean = reflowJapanese(content);
  const lines = clean.split('\n');
  const sections = [];
  let cur = { title: 'Tổng quan chương', body: [] };
  const subRe = /^(?:0[1-9]|1[0-9])\s*\)\s*.+|^(?:0[1-9])\s+[^\d\s].{2,35}$/;

  for (const ln of lines) {
    if (subRe.test(ln) && ln.length <= 55) {
      if (cur.body.length) sections.push(cur);
      cur = { title: ln, body: [] };
    } else {
      cur.body.push(ln);
    }
  }
  if (cur.body.length) sections.push(cur);
  return sections;
}

export function renderEmail(container, data, navigate, opts = {}) {
  const embedded = Boolean(opts.embedded);
  let mode = 'anatomy'; // anatomy | builder | templates | chapters
  let activeZoneId = 'subject';
  let activeGroupId = 1;
  const slotSelections = {}; // `${groupId}_${slotIdx}` -> chipIdx
  let activeChapter = data.email?.chapters?.[0]?.chapter || 1;
  let activeSubIdx = 0;
  let handbookData = null;
  let handbookSecIdx = 2; // default: 第2章 社内文書

  async function ensureHandbookLoaded() {
    if (handbookData) return;
    const entry = (data.manifest?.datasets || []).find(b => b.id === '13_business_jp_handbook');
    if (entry) {
      handbookData = await loadBookByEntry(entry);
      if (mode === 'templates') draw();
    }
  }

  function getSelectedSentence(groupId, slots) {
    return slots.map((sl, sIdx) => {
      const idx = slotSelections[`${groupId}_${sIdx}`] || 0;
      return sl.chips[idx] || sl.chips[0] || '';
    }).join('');
  }

  function randomizeSlots(groupId, slots) {
    slots.forEach((sl, sIdx) => {
      slotSelections[`${groupId}_${sIdx}`] = Math.floor(Math.random() * sl.chips.length);
    });
  }

  function draw() {
    const groups = data.email?.idiom_groups_11 || [];
    const curGroup = groups.find(g => g.id === activeGroupId) || groups[0];
    const parsedGroup = curGroup ? parseIdiomGroup(curGroup) : { isBuilder: false, slots: [], sections: [] };
    const zone = EMAIL_ANATOMY_ZONES.find(z => z.id === activeZoneId) || EMAIL_ANATOMY_ZONES[0];

    container.innerHTML = `
      ${!embedded ? `
        <div class="page-header">
          <div>
            <h1 class="page-title">Viết Email Thương mại Nhật Bản (Visual & Lắp ráp câu)</h1>
            <p class="page-desc">Nhìn trực quan bố cục 5 phần của một bức Email chuẩn BJT và tự tay lắp ghép mẫu câu lịch sự trong 5 giây.</p>
          </div>
        </div>
      ` : ''}

      <div class="compact-control-bar">
        <div class="submode-group">
          <button class="submode-btn ${mode === 'anatomy' ? 'active' : ''}" data-mode="anatomy">${ICONS.mail} Giải phẫu Email</button>
          <button class="submode-btn ${mode === 'builder' ? 'active' : ''}" data-mode="builder">${ICONS.layers} Lắp Ráp Câu</button>
          <button class="submode-btn ${mode === 'templates' ? 'active' : ''}" data-mode="templates">${ICONS.dokkai} Biểu mẫu Nhật–Việt</button>
          <button class="submode-btn ${mode === 'chapters' ? 'active' : ''}" data-mode="chapters">${ICONS.book} 5 Chương sâu</button>
        </div>
        ${mode === 'builder' ? `
          <select class="search-input compact-select" id="email-group-select" aria-label="Chọn nhóm mẫu câu Email">
            ${groups.map(g => `<option value="${g.id}" ${curGroup && curGroup.id === g.id ? 'selected' : ''}>${esc(IDIOM_GROUP_VI[g.id] || `${g.id}. ${g.title}`)}</option>`).join('')}
          </select>
        ` : ''}
        ${mode === 'templates' && handbookData?.sections?.length ? `
          <select class="search-input compact-select" id="email-tpl-select" style="flex:1 1 250px" aria-label="Chọn chương biểu mẫu Nhật-Việt">
            ${handbookData.sections.map((s, i) => `<option value="${i}" ${i === handbookSecIdx ? 'selected' : ''}>${esc(s.title)}</option>`).join('')}
          </select>
        ` : ''}
        ${mode === 'chapters' ? `
          <select class="search-input compact-select" id="email-chap-select" aria-label="Chọn chương Email">
            ${(data.email?.chapters || []).map(c => `<option value="${c.chapter}" ${activeChapter === c.chapter ? 'selected' : ''}>Chương ${c.chapter}: ${esc(c.title.replace(/^第[1-5１-５]章\s*/, ''))}</option>`).join('')}
          </select>
        ` : ''}
        <button class="btn btn-sm btn-primary" id="email-launch-redpen">${ICONS.zap} Bút đỏ Soi lỗi Email</button>
      </div>

      ${mode === 'anatomy' ? renderAnatomySection(zone) : ''}
      ${mode === 'builder' ? renderBuilderSection(groups, curGroup, parsedGroup) : ''}
      ${mode === 'templates' ? renderTemplatesSection() : ''}
      ${mode === 'chapters' ? renderChaptersSection() : ''}
    `;

    bindEvents(curGroup, parsedGroup);
  }

  function renderAnatomySection(zone) {
    return `
      <div class="email-anatomy-grid">
        <!-- Left: Visual Clickable Email Window -->
        <div class="card email-mockup-window">
          <div class="email-window-bar">
            <span class="win-dot dot-r"></span>
            <span class="win-dot dot-y"></span>
            <span class="win-dot dot-g"></span>
            <span class="win-title">Bấm vào từng vùng trên bức thư để xem quy tắc BJT</span>
          </div>
          <div class="email-zones-stack">
            ${EMAIL_ANATOMY_ZONES.map(z => `
              <button class="email-zone-block ${z.id === zone.id ? 'active' : ''}" data-zone="${z.id}">
                <div class="zone-tag-row">
                  <span class="zone-step-pill">${esc(z.step)}</span>
                  <span class="zone-vi-name">${esc(z.labelVi)}</span>
                </div>
                <div class="zone-jp-preview">${esc(z.previewJp)}</div>
              </button>
            `).join('')}
          </div>
        </div>

        <!-- Right: Selected Zone Explanation & Copyable Templates -->
        <div class="card email-zone-inspector">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-bottom:10px">
            <div>
              <span class="pill pill-indigo">${esc(zone.step)}</span>
              <h2 style="font-size:1.2rem;margin:6px 0 0">${esc(zone.labelVi)}</h2>
            </div>
            <button class="btn btn-sm" data-tts="${esc(zone.previewJp.replace(/[-]{3,}/g, ''))}">${ICONS.audio} Nghe mẫu</button>
          </div>

          <p style="font-size:0.92rem;line-height:1.6;color:var(--text-primary);margin-bottom:14px">${esc(zone.ruleVi)}</p>

          <div class="vs-box vs-ng" style="margin-bottom:14px">
            <div class="vs-box-top">
              <span class="vs-badge vs-badge-ng">× Lỗi hay mất điểm BJT</span>
            </div>
            <div class="vs-jp-text" style="margin-bottom:4px">${esc(zone.ng)}</div>
            <div style="font-size:0.82rem;color:var(--text-secondary)">${esc(zone.ngWhy)}</div>
          </div>

          <div style="font-size:0.82rem;font-weight:700;color:var(--text-secondary);text-transform:uppercase;letter-spacing:0.04em;margin-bottom:8px">
            ◎ Mẫu câu chuẩn dùng ngay (Bấm để sao chép)
          </div>
          <div style="display:flex;flex-direction:column;gap:8px">
            ${zone.samples.map(sp => `
              <div class="phrase-copy-card">
                <span class="phrase-jp">${esc(sp)}</span>
                <div style="display:flex;gap:4px;flex-shrink:0">
                  <button class="btn-tts-inline" data-tts="${esc(sp.replace(/（.*）/, ''))}" title="Nghe">${ICONS.audio}</button>
                  <button class="btn-tts-inline" data-copy="${esc(sp)}" title="Sao chép">${ICONS.copy}</button>
                </div>
              </div>
            `).join('')}
          </div>
        </div>
      </div>
    `;
  }

  function renderBuilderSection(groups, curGroup, parsedGroup) {
    return `
      ${parsedGroup.isBuilder ? (() => {
        const builtSentence = getSelectedSentence(curGroup.id, parsedGroup.slots);
        return `
          <div class="card lego-builder-card">
            <div class="lego-preview-box">
              <div>
                <div class="phone-key-label">CÂU EMAIL ĐƯỢC LẮP RÁP (${parsedGroup.slots.length} MẢNH GHÉP)</div>
                <div class="lego-result-jp">${esc(builtSentence)}</div>
              </div>
              <div style="display:flex;gap:8px;flex-wrap:wrap">
                <button class="btn btn-sm" id="lego-random-btn">${ICONS.refresh} Đổi tổ hợp ngẫu nhiên</button>
                <button class="btn btn-sm" data-tts="${esc(builtSentence)}">${ICONS.audio} Nghe</button>
                <button class="btn btn-sm btn-primary" data-copy="${esc(builtSentence)}">${ICONS.copy} Sao chép câu</button>
              </div>
            </div>

            <p style="font-size:0.84rem;color:var(--text-secondary);margin:12px 0 10px">
              Bấm chọn <strong>1 mảnh ở mỗi cột từ trái sang phải</strong> để biến tấu sắc thái trang trọng của câu Email:
            </p>

            <div class="lego-columns" style="grid-template-columns:repeat(${Math.min(parsedGroup.slots.length, 6)}, minmax(135px, 1fr))">
              ${parsedGroup.slots.map((sl, sIdx) => {
                const selIdx = slotSelections[`${curGroup.id}_${sIdx}`] || 0;
                return `
                  <div class="lego-col">
                    <div class="lego-col-head">Mảnh ${esc(sl.marker)}</div>
                    <div class="lego-chip-list">
                      ${sl.chips.map((ch, cIdx) => `
                        <button class="lego-chip ${cIdx === selIdx ? 'active' : ''}" data-slot="${sIdx}" data-chip="${cIdx}">
                          ${esc(ch)}
                        </button>
                      `).join('')}
                    </div>
                  </div>
                `;
              }).join('')}
            </div>
          </div>
        `;
      })() : `
        <div class="card">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;flex-wrap:wrap;gap:8px">
            <div>
              <span class="pill pill-indigo">Nhóm ${curGroup?.id}</span>
              <strong style="font-size:1.05rem;margin-left:8px">${esc(IDIOM_GROUP_VI[curGroup?.id] || curGroup?.title)}</strong>
              <span style="font-size:0.85rem;color:var(--text-muted);margin-left:6px;font-family:var(--font-jp)">(${esc(curGroup?.title)})</span>
            </div>
          </div>
          ${parsedGroup.sections.map(sec => `
            <div style="margin-bottom:16px">
              ${parsedGroup.sections.length > 1 ? `<div style="font-weight:700;font-size:0.9rem;color:var(--accent-indigo);margin-bottom:8px;font-family:var(--font-jp)">■ ${esc(sec.subtitle)}</div>` : ''}
              <div class="clean-phrases-grid">
                ${sec.phrases.map(ph => `
                  <div class="phrase-copy-card">
                    <span class="phrase-jp">${esc(ph)}</span>
                    <div style="display:flex;gap:4px;flex-shrink:0">
                      <button class="btn-tts-inline" data-tts="${esc(ph)}" title="Nghe">${ICONS.audio}</button>
                      <button class="btn-tts-inline" data-copy="${esc(ph)}" title="Sao chép">${ICONS.copy}</button>
                    </div>
                  </div>
                `).join('')}
              </div>
            </div>
          `).join('')}
        </div>
      `}
    `;
  }

  function renderTemplatesSection() {
    if (!handbookData) {
      return `<div class="card" style="padding:24px;text-align:center;color:var(--muted)">Đang tải Biểu mẫu Nhật–Việt từ Sách #13...</div>`;
    }
    const sec = handbookData.sections?.[handbookSecIdx] || handbookData.sections?.[0];
    if (!sec) return `<div class="empty-state">Chưa có dữ liệu biểu mẫu.</div>`;
    // Clean simple Markdown formatting (headings, bold)
    const raw = String(sec.content || '').replace(/\r\n?/g, '\n');
    const lines = raw.split('\n').slice(0, 260);
    const bodyHtml = lines.map(ln => {
      const t = ln.trim();
      if (!t) return '<div style="height:6px"></div>';
      if (/^#{1,3}\s+/.test(t)) return `<h4 class="jp-md-h4" style="color:var(--indigo)">${esc(t.replace(/^#{1,3}\s+/, ''))}</h4>`;
      if (/^■\s*/.test(t)) return `<h3 class="jp-md-h3">${esc(t.replace(/^■\s*/, ''))}</h3>`;
      const bolded = esc(t).replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
      return `<div style="line-height:1.75;font-family:var(--font-jp-ui);font-size:calc(14px * var(--font-scale))">${bolded}</div>`;
    }).join('');
    return `
      <div class="card">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:12px">
          <div>
            <span class="pill pill-indigo">Sách #13 • Sổ tay tiếng Nhật thương mại</span>
            <h3 style="margin:6px 0 0;font-family:var(--font-jp);font-size:1.05rem">${esc(sec.title)}</h3>
          </div>
          <button class="btn btn-sm" id="tpl-copy-btn">${ICONS.copy} Sao chép mẫu</button>
        </div>
        <div style="max-width:74ch">${bodyHtml}</div>
      </div>
    `;
  }

  function renderChaptersSection() {
    const chapters = data.email?.chapters || [];
    const curChap = chapters.find(c => c.chapter === activeChapter) || chapters[0];
    const subs = curChap ? parseChapterSubsections(curChap.content) : [];
    if (activeSubIdx >= subs.length) activeSubIdx = 0;
    const curSub = subs[activeSubIdx];

    return `
      <div class="phone-studio-grid">
        <div class="card phone-unit-rail">
          <div style="font-size:0.78rem;font-weight:700;color:var(--text-muted);text-transform:uppercase;margin-bottom:8px">Mục lục Chương ${curChap?.chapter || 1}</div>
          <div class="phone-unit-scroll">
            ${subs.map((s, i) => `
              <button class="unit-rail-btn ${i === activeSubIdx ? 'active' : ''}" data-sub="${i}">
                <span class="unit-rail-title">${esc(s.title)}</span>
              </button>
            `).join('')}
          </div>
        </div>
        <div class="card">
          <h3 style="margin:0 0 12px;font-family:var(--font-jp);font-size:1.1rem">${esc(curSub?.title || curChap?.title || '')}</h3>
          <div class="jp-prose">${esc((curSub?.body || []).join('\n'))}</div>
        </div>
      </div>
    `;
  }

  function bindEvents(curGroup, parsedGroup) {
    container.querySelector('#email-launch-redpen')?.addEventListener('click', () => {
      navigate?.('knowledge', { tab: 'quest', subMode: 'minigames', gameId: 'email_redpen' });
    });
    container.querySelectorAll('[data-mode]').forEach(b => {
      b.addEventListener('click', () => {
        mode = b.dataset.mode;
        if (mode === 'templates') ensureHandbookLoaded();
        draw();
      });
    });

    container.querySelector('#email-tpl-select')?.addEventListener('change', e => {
      handbookSecIdx = Number(e.target.value);
      draw();
    });

    container.querySelector('#tpl-copy-btn')?.addEventListener('click', () => {
      const sec = handbookData?.sections?.[handbookSecIdx];
      if (sec) {
        navigator.clipboard?.writeText(sec.content.slice(0, 4000));
        showToast('Đã sao chép nội dung biểu mẫu Nhật–Việt');
      }
    });

    container.querySelectorAll('[data-zone]').forEach(b => {
      b.addEventListener('click', () => {
        activeZoneId = b.dataset.zone;
        draw();
      });
    });

    container.querySelector('#email-group-select')?.addEventListener('change', e => {
      activeGroupId = Number(e.target.value);
      draw();
    });

    container.querySelector('#email-chap-select')?.addEventListener('change', e => {
      activeChapter = Number(e.target.value);
      activeSubIdx = 0;
      draw();
    });

    container.querySelectorAll('[data-slot]').forEach(b => {
      b.addEventListener('click', () => {
        const sIdx = Number(b.dataset.slot);
        const cIdx = Number(b.dataset.chip);
        slotSelections[`${curGroup.id}_${sIdx}`] = cIdx;
        draw();
      });
    });

    container.querySelector('#lego-random-btn')?.addEventListener('click', () => {
      if (curGroup && parsedGroup.isBuilder) {
        randomizeSlots(curGroup.id, parsedGroup.slots);
        draw();
      }
    });

    container.querySelectorAll('[data-chap]').forEach(b => {
      b.addEventListener('click', () => {
        activeChapter = Number(b.dataset.chap);
        activeSubIdx = 0;
        draw();
      });
    });

    container.querySelectorAll('[data-sub]').forEach(b => {
      b.addEventListener('click', () => {
        activeSubIdx = Number(b.dataset.sub);
        draw();
      });
    });

    container.querySelectorAll('[data-tts]').forEach(b => {
      b.addEventListener('click', e => {
        e.stopPropagation();
        speakJapanese(b.dataset.tts);
      });
    });

    container.querySelectorAll('[data-copy]').forEach(b => {
      b.addEventListener('click', e => {
        e.stopPropagation();
        navigator.clipboard?.writeText(b.dataset.copy);
        showToast('Đã sao chép mẫu câu Email');
      });
    });
  }

  draw();
}
