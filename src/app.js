// BJT Studio Pro — Washi Editorial 2.5 Router (Vietnamese-First, 6-Item Sidebar, Settings Popover, Breadcrumb)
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
import { renderRoadmap } from './views/roadmap.js';
import { renderBookmarks } from './views/bookmarks.js';

let appData = null;
let activeRoute = 'dashboard';
let activeParams = {};
let activeCleanup = null;
let omni = null;

const NAV_GROUPS = [
  {
    title: 'Định hướng',
    items: [
      { id: 'dashboard', label: 'Tổng quan', icon: 'dashboard' },
      { id: 'roadmap', label: 'Lộ trình J2 → J1+', icon: 'map' }
    ]
  },
  {
    title: 'Kiến thức (Dễ → Khó)',
    items: [
      { id: 'phone', label: '1. Điện thoại & Giao tiếp', icon: 'phone', tag: 'J2' },
      { id: 'keigo', label: '2. Kính ngữ & Tác phong', icon: 'keigo', tag: 'J2–J1' },
      { id: 'email', label: '3. Email & Văn bản', icon: 'mail', tag: 'J1' },
      { id: 'expressions', label: '4. Biểu đạt & Văn hóa', icon: 'layers', tag: 'J1+', route: 'library', params: { bookId: '14_jp_expression_500' } }
    ]
  },
  {
    title: 'Luyện kỹ năng & Thi',
    items: [
      { id: 'dokkai', label: 'Đọc hiểu (Part 3)', icon: 'dokkai' },
      { id: 'listening', label: 'Nghe & Shadowing', icon: 'audio' },
      { id: 'practice', label: 'Ngân hàng Bài tập', icon: 'check' },
      { id: 'exam', label: 'Thi thử CBT', icon: 'exam' }
    ]
  },
  {
    title: 'Kho cá nhân',
    items: [
      { id: 'bookmarks', label: 'Bookmark của tôi', icon: 'bookmark' },
      { id: 'mistakes', label: 'Ôn câu sai (SRS)', icon: 'mistake' },
      { id: 'references', label: 'Thư viện 15 sách', icon: 'list' }
    ]
  }
];

const BOOK_SUBROUTES = {
  phone: 'Sách #01 • Đối ứng điện thoại (35 Units)',
  email: 'Sách #02 • Business Email thương mại',
  keigo: 'Sách #03 • Kính ngữ chuẩn (Bộ Văn hóa Nhật)',
  dokkai: 'Sách #04 • Đọc hiểu Quyển Vàng (90 câu)',
  library: 'Trình đọc sách tham khảo'
};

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

function closeSettingsPopover() {
  const pop = document.getElementById('settings-popover');
  if (pop) {
    pop.classList.remove('open');
    pop.setAttribute('aria-hidden', 'true');
  }
}

function renderSidebar() {
  const dueCount = store.getDueSrsItems().length;
  const bmCount = Object.keys(store.getState().bookmarks || {}).length;
  const totalBooks = appData?.manifest?.datasets?.length || 15;

  const badgeFor = (n) => {
    if (n.tag) return `<span class="nav-level-tag">${n.tag}</span>`;
    if (n.id === 'references') return `<span class="nav-badge">${totalBooks}</span>`;
    if (n.id === 'bookmarks' && bmCount > 0) return `<span class="nav-badge">${bmCount}</span>`;
    if (n.id === 'mistakes' && dueCount > 0) return `<span class="nav-badge danger">${dueCount}</span>`;
    return '';
  };

  const isNavActive = (n) => {
    if (n.id === 'expressions') {
      return activeRoute === 'library' && ['14_jp_expression_500', '15_wakaru_business_jp'].includes(activeParams?.bookId);
    }
    if (n.id === 'references') {
      return activeRoute === 'references' || (activeRoute === 'library' && !['14_jp_expression_500', '15_wakaru_business_jp'].includes(activeParams?.bookId));
    }
    return activeRoute === n.id;
  };

  const itemLookup = {};
  NAV_GROUPS.forEach(g => g.items.forEach(n => { itemLookup[n.id] = n; }));

  const sb = document.getElementById('sidebar');
  sb.innerHTML = NAV_GROUPS.map(g => `
    <div class="nav-group">
      <div class="nav-group-label">${g.title}</div>
      <div class="nav-list">
        ${g.items.map(n => `
          <button class="nav-item ${isNavActive(n) ? 'active' : ''}" data-nav-id="${n.id}" title="${n.label}">
            <span class="nav-item-main">${ICONS[n.icon]} <span class="nav-label">${n.label}</span></span>
            ${badgeFor(n)}
          </button>
        `).join('')}
      </div>
    </div>
  `).join('');

  sb.querySelectorAll('[data-nav-id]').forEach(btn => {
    btn.addEventListener('click', () => {
      const n = itemLookup[btn.dataset.navId];
      if (n) navigate(n.route || n.id, n.params || {});
      closeDrawer();
    });
  });

  // Mobile 5-Tab Bottom Navigation (< 768px)
  const mobileTabs = [
    { id: 'dashboard', label: 'Tổng quan', icon: 'dashboard', match: ['dashboard', 'references', 'phone', 'keigo', 'email', 'library'] },
    { id: 'roadmap', label: 'Lộ trình', icon: 'map', match: ['roadmap'] },
    { id: 'practice', label: 'Luyện tập', icon: 'check', match: ['practice', 'dokkai', 'listening'] },
    { id: 'bookmarks', label: 'Bookmark', icon: 'bookmark', match: ['bookmarks', 'mistakes'] },
    { id: 'exam', label: 'Thi thử', icon: 'exam', match: ['exam'] }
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

function attachBookBreadcrumb(stage, route, params) {
  if (!BOOK_SUBROUTES[route]) return;
  let label = BOOK_SUBROUTES[route];
  if (route === 'library' && params?.bookId && appData?.manifest?.datasets) {
    const found = appData.manifest.datasets.find(b => b.id === params.bookId);
    if (found) label = found.title;
  }
  const nav = document.createElement('nav');
  nav.className = 'breadcrumb';
  nav.setAttribute('aria-label', 'Đường dẫn thư viện');
  nav.innerHTML = `
    <button class="breadcrumb-btn" id="bc-back-refs">${ICONS.arrowLeft} Thư viện 15 sách</button>
    <span class="breadcrumb-sep">/</span>
    <span class="breadcrumb-cur">${label}</span>
  `;
  stage.prepend(nav);
  nav.querySelector('#bc-back-refs')?.addEventListener('click', () => navigate('references'));
}

export function navigate(route, params = {}) {
  if (typeof activeCleanup === 'function') {
    activeCleanup();
    activeCleanup = null;
  }
  stopAudio();
  closeSettingsPopover();
  activeRoute = route;
  activeParams = params || {};
  renderSidebar();

  const stage = document.getElementById('stage');
  stage.className = ['exam', 'phone', 'listening', 'library', 'references', 'dokkai', 'practice', 'roadmap'].includes(route) ? 'stage wide' : 'stage';
  window.scrollTo({ top: 0, behavior: 'instant' });

  switch (route) {
    case 'practice': renderPractice(stage, appData, params, navigate); break;
    case 'references': renderReferences(stage, appData, navigate); break;
    case 'dokkai': activeCleanup = renderDokkai(stage, appData, (q) => omni?.open(q)); break;
    case 'listening': activeCleanup = renderListening(stage, appData, params); break;
    case 'roadmap': renderRoadmap(stage, appData, navigate); break;
    case 'bookmarks': renderBookmarks(stage, appData, navigate); break;
    case 'library': activeCleanup = renderLibrary(stage, appData, params, (q) => omni?.open(q)); break;
    case 'phone': renderPhone(stage, appData, navigate); break;
    case 'email': renderEmail(stage, appData, navigate); break;
    case 'keigo': renderKeigo(stage, appData, navigate); break;
    case 'exam': activeCleanup = renderExam(stage, appData, params); break;
    case 'mistakes': activeCleanup = renderMistakes(stage, appData, navigate, params); break;
    default: renderDashboard(stage, appData, navigate, (q) => omni?.open(q || '')); break;
  }

  attachBookBreadcrumb(stage, route, params);
}

async function init() {
  applyPreferences();

  document.getElementById('menu-btn').innerHTML = ICONS.menu;
  document.getElementById('sidebar-collapse-btn').innerHTML = ICONS.sidebar;
  document.getElementById('omni-open-btn').innerHTML = `${ICONS.search} <span class="hide-mobile">Tìm kiếm (Ctrl+K)</span>`;
  document.getElementById('settings-toggle-btn').innerHTML = ICONS.settings;
  document.getElementById('pop-export-backup').innerHTML = `${ICONS.download} Xuất sao lưu (.json)`;
  document.getElementById('pop-import-backup').innerHTML = `${ICONS.upload} Khôi phục từ file`;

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

  document.getElementById('settings-toggle-btn').addEventListener('click', (e) => {
    e.stopPropagation();
    const pop = document.getElementById('settings-popover');
    const willOpen = !pop.classList.contains('open');
    pop.classList.toggle('open', willOpen);
    pop.setAttribute('aria-hidden', String(!willOpen));
  });

  document.addEventListener('click', (e) => {
    const wrap = document.querySelector('.settings-wrap');
    if (wrap && !wrap.contains(e.target)) closeSettingsPopover();
  });

  document.getElementById('font-dec-btn').addEventListener('click', () => {
    store.setFontScale((store.getState().fontScale || 1) - 0.08);
    applyPreferences();
  });
  document.getElementById('font-inc-btn').addEventListener('click', () => {
    store.setFontScale((store.getState().fontScale || 1) + 0.08);
    applyPreferences();
  });

  document.getElementById('pop-export-backup').addEventListener('click', () => {
    store.exportBackupJson();
    closeSettingsPopover();
  });
  document.getElementById('pop-import-backup').addEventListener('click', () => {
    document.getElementById('backup-import-input')?.click();
    closeSettingsPopover();
  });

  document.getElementById('backup-import-input').addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const text = await file.text();
    const res = store.importBackupJson(text);
    if (!res.ok) {
      showToast(`Lỗi khôi phục: ${res.error}`);
      return;
    }
    applyPreferences();
    showToast(`Đã khôi phục tiến độ: ${res.summary}`);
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
