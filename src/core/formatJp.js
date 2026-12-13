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
