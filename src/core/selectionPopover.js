// Text Selection Popover — Highlight any Japanese phrase -> Search 15 books / TTS / Save Margin Note
import { ICONS } from './icons.js';
import { speakJapanese } from './audioPlayer.js';
import { store, showToast } from './store.js';

let popEl = null;

function removePop() {
  if (popEl) {
    popEl.remove();
    popEl = null;
  }
}

export function attachSelectionPopover(container, openOmniSearch, sourceLabel = 'BJT Studio') {
  function onMouseUp() {
    setTimeout(() => {
      const sel = window.getSelection();
      const text = (sel?.toString() || '').trim();
      if (!text || text.length < 2 || text.length > 48) {
        removePop();
        return;
      }
      if (!container.contains(sel.anchorNode)) {
        removePop();
        return;
      }
      const range = sel.getRangeAt(0);
      const rect = range.getBoundingClientRect();
      if (!rect || (rect.width === 0 && rect.height === 0)) return;

      removePop();
      popEl = document.createElement('div');
      popEl.style.cssText = `position:fixed;z-index:75;top:${Math.max(60, rect.top - 46)}px;left:${Math.min(window.innerWidth - 340, Math.max(12, rect.left))}px;background:var(--surface-elevated);border:1px solid var(--indigo-border);border-radius:8px;padding:4px 6px;display:flex;gap:4px;align-items:center;box-shadow:var(--shadow-hover);flex-wrap:wrap;max-width:calc(100vw - 24px);`;
      popEl.innerHTML = `
        <button class="btn btn-sm btn-ghost" data-act="search">${ICONS.search} Tra 15 sách</button>
        <button class="btn btn-sm btn-ghost" data-act="mazii">${ICONS.dokkai} Mazii</button>
        <button class="btn btn-sm btn-ghost" data-act="tts">${ICONS.audio} Đọc</button>
        <button class="btn btn-sm btn-ghost" data-act="note">${ICONS.bookmark} Lưu</button>
      `;
      document.body.appendChild(popEl);

      popEl.querySelector('[data-act="search"]').addEventListener('click', () => {
        removePop();
        openOmniSearch?.(text);
      });
      popEl.querySelector('[data-act="mazii"]').addEventListener('click', () => {
        window.open(`https://mazii.net/vi-VN/search/word/javi/${encodeURIComponent(text)}`, '_blank', 'noopener');
        removePop();
      });
      popEl.querySelector('[data-act="tts"]').addEventListener('click', () => {
        speakJapanese(text, text.slice(0, 24));
        removePop();
      });
      popEl.querySelector('[data-act="note"]').addEventListener('click', () => {
        const note = prompt(`Lưu ghi chú cho "${text}":`, '');
        if (note !== null) {
          store.toggleBookmark({
            id: `note_${Date.now()}`,
            type: 'phrase',
            title: text,
            jp: text,
            vi: note.trim() || `Trích từ ${sourceLabel}`,
            source: sourceLabel
          });
          showToast('Đã lưu vào Bookmark của tôi.');
        }
        removePop();
      });
    }, 20);
  }

  function onMouseDown(e) {
    if (popEl && !popEl.contains(e.target)) removePop();
  }

  container.addEventListener('mouseup', onMouseUp);
  container.addEventListener('touchend', onMouseUp);
  document.addEventListener('mousedown', onMouseDown);

  return () => {
    removePop();
    container.removeEventListener('mouseup', onMouseUp);
    container.removeEventListener('touchend', onMouseUp);
    document.removeEventListener('mousedown', onMouseDown);
  };
}
