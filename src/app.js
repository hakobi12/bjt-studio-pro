// BJT Studio Pro — Washi Editorial 2.0 Router (Focus Mode + 4-Tab Mobile + Backup)
import { ICONS } from './core/icons.js';
import { store, renderSkeleton, showToast } from './core/store.js';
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
import { renderPractice } from './views/practice.js';

let appData = null;
let activeRoute = 'dashboard';
let activeCleanup = null;
let omni = null;

const NAV_ITEMS = [
  { id: 'dashboard', label: 'ホーム', icon: 'dashboard', group: 'study' },
  { id: 'practice', label: '問題演習', icon: 'check', group: 'study' },
  { id: 'listening', label: '聴解・シャドーイング', icon: 'audio', group: 'study' },
  { id: 'exam', label: '模擬試験 (CBT)', icon: 'exam', group: 'study' },
  { id: 'mistakes', label: '弱点復習', icon: 'mistake', group: 'study' },
  { id: 'references', label: '参考書籍 (15冊)', icon: 'dokkai', group: 'library' }
];

function applyPreferences() {
  const st = store.getState();
  document.documentElement.setAttribute('data-theme', st.theme || 'light');
  document.documentElement.style.setProperty('--font-scale', String(st.fontScale || 1));
  document.body.classList.toggle('sidebar-collapsed', Boolean(st.sidebarCollapsed));
  const themeBtn = document.getElementById('theme-toggle-btn');
  if (themeBtn) themeBtn.innerHTML = st.theme === 'dark' ? ICONS.sun : ICONS.moon;
  const fv = document.getElementById('font-scale-val');
  if (fv) fv.textContent = `${Math.round((st.fontScale || 1) * 100)}%`;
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

  const isNavActive = (id) => {
    if (id === 'references') return ['references', 'dokkai', 'phone', 'email', 'keigo', 'library'].includes(activeRoute);
    return activeRoute === id;
  };

  const renderGroup = (title, group) => `
    <div>
      <div class="nav-group-label">${title}</div>
      <div class="nav-list">
        ${NAV_ITEMS.filter(n => n.group === group).map(n => `
          <button class="nav-item ${isNavActive(n.id) ? 'active' : ''}" data-route="${n.id}" title="${n.label}">
            <span class="nav-item-main">${ICONS[n.icon]} <span class="nav-label">${n.label}</span></span>
            ${badgeFor(n.id)}
          </button>
        `).join('')}
      </div>
    </div>
  `;

  const sb = document.getElementById('sidebar');
  sb.innerHTML = `
    ${renderGroup('BJT学習', 'study')}
    ${renderGroup('教材ライブラリ', 'library')}
    <div style="margin-top:auto;padding-top:12px;border-top:1px solid var(--border)">
      <div class="nav-group-label">データ管理</div>
      <div class="nav-list">
        <button class="nav-item" id="sb-export-backup" title="バックアップ出力 (JSON)">
          <span class="nav-item-main">${ICONS.download} <span class="nav-label">バックアップ出力</span></span>
        </button>
        <button class="nav-item" id="sb-import-backup" title="バックアップ読込 (JSON)">
          <span class="nav-item-main">${ICONS.upload} <span class="nav-label">バックアップ読込</span></span>
        </button>
      </div>
    </div>
  `;

  sb.querySelectorAll('[data-route]').forEach(btn => {
    btn.addEventListener('click', () => {
      navigate(btn.dataset.route);
      closeDrawer();
    });
  });

  sb.querySelector('#sb-export-backup')?.addEventListener('click', () => {
    store.exportBackupJson();
    closeDrawer();
  });
  sb.querySelector('#sb-import-backup')?.addEventListener('click', () => {
    document.getElementById('backup-import-input')?.click();
    closeDrawer();
  });

  // Mobile 4-Tab Bottom Navigation (< 768px)
  const mobileTabs = [
    { id: 'dashboard', label: 'ホーム', icon: 'dashboard', match: ['dashboard', 'references', 'mistakes'] },
    { id: 'listening', label: '聴解', icon: 'audio', match: ['listening'] },
    { id: 'practice', label: '問題演習', icon: 'check', match: ['practice', 'dokkai', 'keigo', 'phone', 'email', 'library'] },
    { id: 'exam', label: '模擬試験', icon: 'exam', match: ['exam'] }
  ];
  const bn = document.getElementById('bottom-nav');
  bn.innerHTML = mobileTabs.map(t => `
    <button class="bottom-nav-btn ${t.match.includes(activeRoute) ? 'active' : ''}" data-route="${t.id}">
      ${ICONS[t.icon]}
      <span>${t.label}</span>
    </button>
  `).join('');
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
  stage.className = ['exam', 'phone', 'listening', 'library', 'references', 'dokkai', 'practice'].includes(route) ? 'stage wide' : 'stage';
  window.scrollTo({ top: 0, behavior: 'instant' });

  switch (route) {
    case 'practice': renderPractice(stage, appData, params); break;
    case 'references': renderReferences(stage, appData, navigate); break;
    case 'dokkai': activeCleanup = renderDokkai(stage, appData, (q) => omni?.open(q)); break;
    case 'listening': activeCleanup = renderListening(stage, appData, params); break;
    case 'library': activeCleanup = renderLibrary(stage, appData, params, (q) => omni?.open(q)); break;
    case 'phone': renderPhone(stage, appData); break;
    case 'email': renderEmail(stage, appData); break;
    case 'keigo': renderKeigo(stage, appData); break;
    case 'exam': activeCleanup = renderExam(stage, appData, params); break;
    case 'mistakes': activeCleanup = renderMistakes(stage, appData, navigate, params); break;
    default: renderDashboard(stage, appData, navigate, (q) => omni?.open(q || '')); break;
  }
}

async function init() {
  applyPreferences();

  document.getElementById('menu-btn').innerHTML = ICONS.menu;
  document.getElementById('sidebar-collapse-btn').innerHTML = ICONS.sidebar;
  document.getElementById('omni-open-btn').innerHTML = `${ICONS.search} <span class="hide-mobile">検索 (Ctrl+K)</span>`;

  document.getElementById('menu-btn').addEventListener('click', () => {
    document.getElementById('sidebar').classList.toggle('open');
    document.getElementById('sidebar-backdrop').classList.toggle('open');
  });
  document.getElementById('sidebar-collapse-btn').addEventListener('click', () => {
    store.toggleSidebarCollapsed();
  });
  document.getElementById('sidebar-backdrop').addEventListener('click', closeDrawer);
  document.getElementById('brand-home').addEventListener('click', () => navigate('dashboard'));

  document.getElementById('theme-toggle-btn').addEventListener('click', () => {
    const next = store.getState().theme === 'dark' ? 'light' : 'dark';
    store.setTheme(next);
    applyPreferences();
  });

  document.getElementById('font-dec-btn').addEventListener('click', () => {
    store.setFontScale((store.getState().fontScale || 1) - 0.08);
    applyPreferences();
  });
  document.getElementById('font-inc-btn').addEventListener('click', () => {
    store.setFontScale((store.getState().fontScale || 1) + 0.08);
    applyPreferences();
  });

  document.getElementById('backup-import-input').addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const text = await file.text();
    const res = store.importBackupJson(text);
    if (!res.ok) {
      showToast(`Lỗi Import: ${res.error}`);
      return;
    }
    applyPreferences();
    showToast(`Đã khôi phục: ${res.summary}`);
    navigate(activeRoute);
  });

  store.subscribe(() => renderSidebar());

  const stage = document.getElementById('stage');
  stage.innerHTML = renderSkeleton(4);
  appData = await loadAllDatasets();
  omni = initOmniSearch(appData.manifest, navigate);
  document.getElementById('omni-open-btn')?.addEventListener('click', () => omni.open());
  if ('serviceWorker' in navigator && window.location.protocol.startsWith('http')) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }
  navigate('dashboard');
}

init();
