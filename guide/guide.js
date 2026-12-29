(() => {
  const root = document.documentElement;
  const key = 'bjt_guide_theme';
  let theme;
  try { theme = localStorage.getItem(key); } catch {}
  const systemDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
  root.dataset.theme = theme === 'dark' || theme === 'light' ? theme : systemDark ? 'dark' : 'light';

  document.addEventListener('DOMContentLoaded', () => {
    const toggle = document.querySelector('[data-theme-toggle]');
    function update() {
      toggle.setAttribute('aria-pressed', String(root.dataset.theme === 'dark'));
    }
    update();
    toggle.addEventListener('click', () => {
      root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
      try { localStorage.setItem(key, root.dataset.theme); } catch {}
      update();
    });
    document.querySelector('[data-print]')?.addEventListener('click', () => window.print());
  });
})();
