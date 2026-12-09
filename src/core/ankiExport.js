// Anki UTF-8 BOM CSV Exporter
import { showToast } from './store.js';

function csvEscape(str) {
  const val = String(str ?? '').replace(/\r?\n/g, '<br>');
  return `"${val.replace(/"/g, '""')}"`;
}

function triggerCsvDownload(filename, rows) {
  if (!rows.length) {
    showToast('Chưa có dữ liệu để xuất Anki CSV.');
    return;
  }
  const bom = '\uFEFF';
  const header = ['Front', 'Back', 'Tags'].join(',');
  const body = rows.map(r => [csvEscape(r.front), csvEscape(r.back), csvEscape(r.tags)].join(',')).join('\n');
  const blob = new Blob([bom + header + '\n' + body], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
  showToast(`Đã xuất ${rows.length} thẻ Anki (${filename})`);
}

export function exportMistakesToAnki(mistakeBank) {
  const items = Object.values(mistakeBank || {});
  const rows = items.map(m => {
    const opts = (m.options || []).map((o, i) => `${i + 1}. ${o}`).join('<br>');
    const front = `${m.passage ? m.passage + '<br><br>' : ''}${m.question}<br><br>${opts}`;
    const back = `<b>Đáp án: ${m.answer}. ${m.answer_text}</b><br><br>${m.explanation || ''}`;
    return {
      front,
      back,
      tags: `BJT MistakeBank ${(m.section || '').replace(/\s+/g, '_')}`
    };
  });
  triggerCsvDownload(`bjt_mistakes_anki_${new Date().toISOString().slice(0, 10)}.csv`, rows);
}

export function exportBookmarksToAnki(bookmarks) {
  const items = Object.values(bookmarks || {});
  const rows = items.map(b => ({
    front: b.front || b.title,
    back: b.back || '',
    tags: `BJT Bookmark ${b.type || 'general'}`
  }));
  triggerCsvDownload(`bjt_bookmarks_anki_${new Date().toISOString().slice(0, 10)}.csv`, rows);
}

export function exportPhoneKeySentencesToAnki(units) {
  const rows = (units || []).map(u => ({
    front: `[Unit ${u.unit}: ${u.title}]<br>${u.key_sentence}`,
    back: `<b>Category:</b> ${u.category}<br><b>Points:</b><br>• ${(u.points || []).join('<br>• ')}`,
    tags: `BJT Phone_35Units Unit_${u.unit}`
  }));
  triggerCsvDownload('bjt_phone_35_units_anki.csv', rows);
}
