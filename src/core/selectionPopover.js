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
      popEl.style.cssText = `position:fixed;z-index:75;top:${Math.max(60, rect.top - 44)}px;left:${Math.min(window.innerWidth - 290, Math.max(12, rect.left))}px;background:var(--surface-elevated);border:1px solid var(--indigo-border);border-radius:8px;padding:4px 6px;display:flex;gap:4px;align-items:center;`;
      popEl.innerHTML = `
        <button class="btn btn-sm btn-ghost" data-act="search">${ICONS.search} Tra 15 sách</button>
        <button class="btn btn-sm btn-ghost" data-act="tts">${ICONS.audio} TTS</button>
        <button class="btn btn-sm btn-ghost" data-act="note">${ICONS.bookmark} Margin Note</button>
      `;
      document.body.appendChild(popEl);

      popEl.querySelector('[data-act="search"]').addEventListener('click', () => {
        removePop();
        openOmniSearch?.(text);
      });
      popEl.querySelector('[data-act="tts"]').addEventListener('click', () => {
        speakJapanese(text, text.slice(0, 24));
        removePop();
      });
      popEl.querySelector('[data-act="note"]').addEventListener('click', () => {
        const note = prompt(`Lưu Margin Note cho "${text}":`, '');
        if (note !== null) {
          store.toggleBookmark({
            id: `note_${Date.now()}`,
            type: 'margin_note',
            title: `Margin Note (${sourceLabel})`,
            front: text,
            back: note.trim() || `Trích từ ${sourceLabel}`,
            source: sourceLabel
          });
          showToast('Đã lưu Margin Note vào hàng đợi SRS.');
        }
        removePop();
      });
    }, 20);
  }

  function onMouseDown(e) {
    if (popEl && !popEl.contains(e.target)) removePop();
  }

  container.addEventListener('mouseup', onMouseUp);
  document.addEventListener('mousedown', onMouseDown);

  return () => {
    removePop();
    container.removeEventListener('mouseup', onMouseUp);
    document.removeEventListener('mousedown', onMouseDown);
  };
}
