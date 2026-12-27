// Studio Theme Kit v1.0 — Zero-Dependency Multi-Product Theme Engine
export const STUDIO_PALETTES = [
  { id: 'brilliant', name: 'Brilliant × Executive', defaultMode: 'light', swatch: 'linear-gradient(135deg,#0B1324 52%,#10B981 52%)' },
  { id: 'linear', name: 'Linear Midnight', defaultMode: 'dark', swatch: 'linear-gradient(135deg,#08090E 52%,#6366F1 52%)' },
  { id: 'ginza', name: 'Ginza Editorial', defaultMode: 'light', swatch: 'linear-gradient(135deg,#FAF7F0 52%,#C53027 52%)' }
];

export function createStudioTheme({ storageKey = 'studio_theme_v1', defaultPalette = 'brilliant', onChange } = {}) {
  const validIds = STUDIO_PALETTES.map(p => p.id);
  let state = { palette: defaultPalette, theme: defaultPalette === 'linear' ? 'dark' : 'light' };

  try {
    const saved = JSON.parse(localStorage.getItem(storageKey) || 'null');
    if (saved && validIds.includes(saved.palette)) {
      state = { palette: saved.palette, theme: saved.theme === 'dark' ? 'dark' : 'light' };
    }
  } catch {}

  function apply() {
    document.documentElement.setAttribute('data-palette', state.palette);
    document.documentElement.setAttribute('data-theme', state.theme);
    try { localStorage.setItem(storageKey, JSON.stringify(state)); } catch {}
    onChange?.({ ...state });
  }

  apply();

  return {
    getState: () => ({ ...state }),
    setPalette(paletteId) {
      const found = STUDIO_PALETTES.find(p => p.id === paletteId) || STUDIO_PALETTES[0];
      state = { palette: found.id, theme: found.defaultMode };
      apply();
    },
    toggleMode() {
      state = { ...state, theme: state.theme === 'dark' ? 'light' : 'dark' };
      apply();
    },
    mountPicker(targetEl) {
      if (!targetEl) return;
      const draw = () => {
        targetEl.innerHTML = `
          <div class="st-theme-picker">
            ${STUDIO_PALETTES.map(p => `
              <button class="st-theme-btn ${state.palette === p.id ? 'active' : ''}" data-st-pal="${p.id}">
                <span class="st-swatch" style="background:${p.swatch}"></span>
                <span>${p.name}</span>
              </button>
            `).join('')}
            <button class="st-theme-btn" id="st-mode-toggle">${state.theme === 'dark' ? 'Chuyển Sáng' : 'Chuyển Tối'}</button>
          </div>
        `;
        targetEl.querySelectorAll('[data-st-pal]').forEach(btn => {
          btn.addEventListener('click', () => { this.setPalette(btn.dataset.stPal); draw(); });
        });
        targetEl.querySelector('#st-mode-toggle')?.addEventListener('click', () => { this.toggleMode(); draw(); });
      };
      draw();
    }
  };
}
