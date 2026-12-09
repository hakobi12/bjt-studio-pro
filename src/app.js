// BJT Studio Pro — Main Application Bootstrap & Modular Router (All 15 Books + 334 Audio + Ctrl+K Search)
import { ICONS } from './core/icons.js';
import { store } from './core/store.js';
import { loadAllDatasets } from './core/dataLoader.js';
import { stopAudio } from './core/audioPlayer.js';
import { initOmniSearch } from './core/omniSearch.js';
import { renderDashboard } from './views/dashboard.js';
import { renderDokkai } from './views/dokkai.js';
import { renderPhone } from './views/phone.js';
import { renderEmail } from './views/email.js';
import { renderKeigo } from './views/keigo.js';
import { renderExam } from './views/exam.js';
import { renderMistakes } from './views/mistakes.js';
import { renderReferences } from './views/references.js';
import { renderListening } from './views/listening.js';
import { renderLibrary } from './views/library.js';

let appData = null;
let activeRoute = 'dashboard';
let activeCleanup = null;
let omni = null;

const NAV_ITEMS = [
  { id: 'dashboard', label: 'Tổng quan J1+', icon: 'dashboard', group: 'core' },
  { id: 'references', label: 'Tham khảo 15 đầu sách', icon: 'dokkai', group: 'core' },
  { id: 'dokkai', label: 'Đọc hiểu Quyển Vàng', icon: 'dokkai', group: 'study' },
  { id: 'listening', label: 'Listening Studio (334)', icon: 'audio', group: 'study' },
  { id: 'phone', label: 'Điện thoại 35 Units', icon: 'phone', group: 'study' },
  { id: 'email', label: 'Business Email', icon: 'mail', group: 'study' },
  { id: 'keigo', label: '敬語の指針 (Kính ngữ)', icon: 'keigo', group: 'study' },
  { id: 'library', label: 'Smart Reader (11 sách)', icon: 'dokkai', group: 'study' },
  { id: 'exam', label: 'Thi thử BJT (80 câu)', icon: 'exam', group: 'practice' },
  { id: 'mistakes', label: 'Mistake Bank & Anki', icon: 'mistake', group: 'practice' }
];

function applyPreferences() {
  const st = store.getState();
  document.documentElement.setAttribute('data-theme', st.theme || 'light');
  document.documentElement.style.setProperty('--font-scale', String(st.fontScale || 1));
  const themeBtn = document.getElementById('theme-toggle-btn');
  if (themeBtn) themeBtn.innerHTML = st.theme === 'dark' ? ICONS.sun : ICONS.moon;
}

function closeDrawer() {
  document.getElementById('sidebar')?.classList.remove('open');
  document.getElementById('sidebar-backdrop')?.classList.remove('open');
}

function renderSidebar() {
  const st = store.getState();
  const mistakeCount = Object.keys(st.mistakeBank).length;
  const dokkaiCount = appData?.dokkai?.allQuestions?.length || 0;
  const totalBooks = appData?.manifest?.datasets?.length || 15;

  const badgeFor = (id) => {
    if (id === 'references') return `<span class="nav-badge">${totalBooks}</span>`;
    if (id === 'dokkai') return `<span class="nav-badge">${dokkaiCount}</span>`;
    if (id === 'phone') return `<span class="nav-badge">${appData?.phone?.units?.length || 0}</span>`;
    if (id === 'mistakes' && mistakeCount > 0) return `<span class="nav-badge danger">${mistakeCount}</span>`;
    return '';
  };

  const renderGroup = (title, group) => `
    <div>
      <div class="nav-group-label">${title}</div>
      <div class="nav-list">
        ${NAV_ITEMS.filter(n => n.group === group).map(n => `
          <button class="nav-item ${activeRoute === n.id ? 'active' : ''}" data-route="${n.id}">
            <span class="nav-item-main">${ICONS[n.icon]} <span>${n.label}</span></span>
            ${badgeFor(n.id)}
          </button>
        `).join('')}
      </div>
    </div>
  `;

  const sb = document.getElementById('sidebar');
  sb.innerHTML = `
    ${renderGroup('Trung tâm & Thư mục', 'core')}
    ${renderGroup('Học liệu 15 đầu sách', 'study')}
    ${renderGroup('Thực chiến & Ôn sai', 'practice')}
  `;

  sb.querySelectorAll('[data-route]').forEach(btn => {
    btn.addEventListener('click', () => {
      navigate(btn.dataset.route);
      closeDrawer();
    });
  });

  const mobileIds = ['dashboard', 'dokkai', 'listening', 'exam', 'references'];
  const bn = document.getElementById('bottom-nav');
  bn.innerHTML = mobileIds.map(id => {
    const item = NAV_ITEMS.find(x => x.id === id);
    const shortLabel = id === 'dashboard' ? 'Home' : id === 'dokkai' ? 'Đọc hiểu' : id === 'listening' ? 'Nghe' : id === 'exam' ? 'Thi thử' : '15 Sách';
    return `
      <button class="bottom-nav-btn ${activeRoute === id ? 'active' : ''}" data-route="${id}">
        ${ICONS[item.icon]}
        <span>${shortLabel}</span>
      </button>
    `;
  }).join('');
  bn.querySelectorAll('[data-route]').forEach(btn => btn.addEventListener('click', () => navigate(btn.dataset.route)));
}

export function navigate(route, params = {}) {
  if (typeof activeCleanup === 'function') {
    activeCleanup();
    activeCleanup = null;
  }
  stopAudio();
  activeRoute = route;
  renderSidebar();

  const stage = document.getElementById('stage');
  stage.className = ['exam', 'phone', 'listening', 'library', 'references'].includes(route) ? 'stage wide' : 'stage';
  window.scrollTo({ top: 0, behavior: 'instant' });

  switch (route) {
    case 'references': renderReferences(stage, appData, navigate); break;
    case 'dokkai': renderDokkai(stage, appData); break;
    case 'listening': renderListening(stage, appData, params); break;
    case 'library': renderLibrary(stage, appData, params); break;
    case 'phone': renderPhone(stage, appData); break;
    case 'email': renderEmail(stage, appData); break;
    case 'keigo': renderKeigo(stage, appData); break;
    case 'exam': activeCleanup = renderExam(stage, appData); break;
    case 'mistakes': renderMistakes(stage, appData); break;
    default: renderDashboard(stage, appData, navigate, () => omni?.open()); break;
  }
}

async function init() {
  applyPreferences();

  document.getElementById('menu-btn').innerHTML = ICONS.menu;
  document.getElementById('menu-btn').addEventListener('click', () => {
    document.getElementById('sidebar').classList.toggle('open');
    document.getElementById('sidebar-backdrop').classList.toggle('open');
  });
  document.getElementById('sidebar-backdrop').addEventListener('click', closeDrawer);
  document.getElementById('brand-home').addEventListener('click', () => navigate('dashboard'));

  document.getElementById('theme-toggle-btn').addEventListener('click', () => {
    const next = store.getState().theme === 'dark' ? 'light' : 'dark';
    store.setTheme(next);
    applyPreferences();
  });

  document.getElementById('font-scale-btn').addEventListener('click', () => {
    const scales = [1, 1.12, 1.25];
    const cur = store.getState().fontScale || 1;
    const next = scales[(scales.indexOf(cur) + 1) % scales.length];
    store.setFontScale(next);
    document.getElementById('font-scale-btn').textContent = `A ${Math.round(next * 100)}%`;
  });

  store.subscribe(() => renderSidebar());

  const stage = document.getElementById('stage');
  stage.innerHTML = `<div class="empty-state">Đang tải kho dữ liệu 15 đầu sách BJT...</div>`;
  appData = await loadAllDatasets();
  omni = initOmniSearch(appData.manifest, navigate);
  document.getElementById('omni-open-btn')?.addEventListener('click', () => omni.open());
  navigate('dashboard');
}

init();
