// Image Lightbox — Full-screen zoom modal for BJT charts, photos & document visuals
let activeOverlay = null;

export function openLightbox(src, caption = '') {
  if (!src) return;
  closeLightbox();
  const overlay = document.createElement('div');
  overlay.className = 'lightbox-overlay';
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');
  overlay.innerHTML = `
    <div class="lightbox-inner">
      <div class="lightbox-toolbar">
        <span class="lightbox-caption">${caption ? String(caption).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])) : 'Xem phóng to'}</span>
        <button class="btn btn-sm lightbox-close" type="button" aria-label="Đóng">Đóng (Esc)</button>
      </div>
      <div class="lightbox-stage">
        <img src="${src}" alt="Ảnh phóng to">
      </div>
    </div>
  `;
  overlay.addEventListener('click', (e) => {
    if (e.target === overlay || e.target.closest('.lightbox-close')) closeLightbox();
  });
  document.body.appendChild(overlay);
  activeOverlay = overlay;
  document.addEventListener('keydown', onEsc);
}

function onEsc(e) {
  if (e.key === 'Escape') closeLightbox();
}

export function closeLightbox() {
  if (activeOverlay) {
    activeOverlay.remove();
    activeOverlay = null;
    document.removeEventListener('keydown', onEsc);
  }
}

export function bindLightboxImages(rootEl) {
  if (!rootEl) return;
  rootEl.querySelectorAll('img[data-zoomable]').forEach(img => {
    img.style.cursor = 'zoom-in';
    img.title = 'Bấm để phóng to';
    img.addEventListener('click', () => openLightbox(img.src, img.dataset.caption || img.alt || ''));
  });
}
