// Smart Japanese Prose Reflow — Eliminates hard PDF mid-sentence line breaks, orphan quotes & stray JP spaces
const KEEP_BREAK_AFTER_RE = /[。！？？」』】\]:：]$/;
const KEEP_BREAK_BEFORE_RE = /^(?:\[p\.\d+\]|【|■|●|◆|◇|※|・|→|↓|第[0-9０-９一二三四五六七八九十]+(?:章|節|部)|[0-9０-９]+[.\)．、）\s]|[A-DＡ-Ｄ][：:\s]|男[12１２]?[：:]|女[12１２]?[：:]|（注|＜|≪|─|━)/;
const QUOTE_START_RE = /^[「『]/;
const ORPHAN_INLINE_RE = /^(?:[①②③④⑤⑥⑦⑧⑨⑩]|（[ぁ-んァ-ヶー]{1,12}）|[」』、。！？])$/;
const JP_SPACE_RE = /([\u3000-\u303f\u3040-\u309f\u30a0-\u30ff\u4e00-\u9fff])[ \t]+([\u3000-\u303f\u3040-\u309f\u30a0-\u30ff\u4e00-\u9fff])/g;

export function reflowJapanese(raw) {
  if (!raw) return '';
  const lines = String(raw).replace(/\r\n?/g, '\n').split('\n');
  const out = [];

  for (let i = 0; i < lines.length; i++) {
    let cur = lines[i].trim();
    if (!cur) {
      if (out.length && out[out.length - 1] !== '') out.push('');
      continue;
    }
    // Fix stray mid-word spaces between Japanese characters (e.g. "なじ まない" -> "なじまない")
    cur = cur.replace(JP_SPACE_RE, '$1$2').replace(JP_SPACE_RE, '$1$2');

    if (out.length === 0 || out[out.length - 1] === '') {
      out.push(cur);
      continue;
    }

    const prev = out[out.length - 1];

    // Never leave an orphan circled number (⑥), short furigana (（わたくし）), or closing punctuation on its own line
    if (ORPHAN_INLINE_RE.test(cur)) {
      out[out.length - 1] = prev + cur;
      continue;
    }
    // If previous line was just an orphan circled number or open quote fragment like "「こ", merge forward
    if (ORPHAN_INLINE_RE.test(prev) || (QUOTE_START_RE.test(prev) && !/[。！？？」』]$/.test(prev) && prev.length < 18)) {
      out[out.length - 1] = prev + cur;
      continue;
    }

    const shouldBreak =
      KEEP_BREAK_AFTER_RE.test(prev) ||
      KEEP_BREAK_BEFORE_RE.test(cur) ||
      QUOTE_START_RE.test(cur) ||
      (KEEP_BREAK_BEFORE_RE.test(prev) && prev.length < 24) ||
      prev.startsWith('[p.');

    if (shouldBreak) {
      out.push(cur);
    } else {
      out[out.length - 1] = prev + cur;
    }
  }

  return out.join('\n').replace(/\n{3,}/g, '\n\n').trim();
}

function escapeHtml(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

// Highlight answer-deciding keywords & split explanation text into crisp scannable lines
export function formatExplanationHtml(raw, searchTerm = '') {
  if (!raw) return '';
  let text = reflowJapanese(String(raw));
  // Insert clean line breaks before structural markers inside long single-line explanations
  text = text
    .replace(/\s*(?=【[^】]+】)/g, '\n')
    .replace(/\s*(?=・×「)/g, '\n')
    .replace(/\s*(?=◎\s)/g, '\n')
    .replace(/。\s*(?=(?:なお|また|ただし|一方で|したがって|よって|選択肢[①②③④1-4]|※))/g, '。\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  const lines = text.split('\n').map(l => l.trim()).filter(Boolean);

  const highlightLine = (ln) => {
    let h = escapeHtml(ln);
    // Highlight OK cues
    h = h.replace(/(正解|正答|適切|望ましい|正しい|OK|◎)/g, '<mark class="exp-kw-ok">$1</mark>');
    // Highlight NG cues (avoid double-highlighting inside previous mark tags)
    h = h.replace(/(?<![a-zA-Z\-="])(不適切|誤り|間違(?:い|った|え)|不可|失礼|NG|言わない|避ける|×)(?![a-zA-Z\-="])/g, '<mark class="exp-kw-ng">$1</mark>');
    // Highlight reasoning / grammar trap keywords
    h = h.replace(/(ポイント|理由|尊敬語|謙譲語[ⅠⅡ]?|丁重語|丁寧語|二重敬語|クッションワード|判断できる|特定する)/g, '<mark class="exp-kw-reason">$1</mark>');
    // Optional user search term highlight
    if (searchTerm) {
      const re = new RegExp(`(${escapeHtml(searchTerm).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'gi');
      h = h.replace(re, '<mark style="background:var(--ocher-soft);color:var(--ink);padding:0 2px;border-radius:3px">$1</mark>');
    }
    return h;
  };

  return lines.map(ln => {
    if (/^【[^】]+】/.test(ln)) {
      return `<div class="exp-heading">${highlightLine(ln)}</div>`;
    }
    if (/^(?:・|×|◎|※)/.test(ln)) {
      return `<div class="exp-bullet">${highlightLine(ln)}</div>`;
    }
    return `<p class="exp-para">${highlightLine(ln)}</p>`;
  }).join('');
}

// Highlight Japanese BJT discourse connectors in Reading passages (toggleable, default OFF)
export function highlightReadingConnectorsHtml(rawText) {
  const safe = escapeHtml(reflowJapanese(rawText || ''));
  return safe
    .replace(/(しかし|ところが|一方で|にもかかわらず|ただし|もっとも|とはいえ|それに対して|反対に|逆に|むしろ|けれども|ですが)/g,
      '<mark class="rd-conn rd-conn-twist" title="Từ nối đảo ý / tương phản">$1</mark>')
    .replace(/(したがって|そのため|つまり|要するに|すなわち|なぜなら|というのも|その結果|ゆえに|よって|そこで|このため)/g,
      '<mark class="rd-conn rd-conn-result" title="Từ nối kết luận / nguyên nhân">$1</mark>')
    .replace(/(さらに|しかも|なお|また|特に|とりわけ|そもそも|ちなみに)/g,
      '<mark class="rd-conn rd-conn-add" title="Từ nối bổ sung / nhấn mạnh">$1</mark>')
    .replace(/\n/g, '<br>');
}
