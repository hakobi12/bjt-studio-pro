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
import { renderKnowledge } from './views/knowledge.js';

let appData = null;
let activeRoute = 'dashboard';
let activeParams = {};
let activeCleanup = null;
let omni = null;
let openGroups = (() => {
  try {
    const saved = JSON.parse(localStorage.getItem('bjt_open_groups') || 'null');
    if (saved && typeof saved === 'object') {
      return { knowledge: saved.knowledge !== false, practice: saved.practice !== false };
    }
  } catch {}
  return { knowledge: true, practice: true };
})();
function saveOpenGroups() {
  try { localStorage.setItem('bjt_open_groups', JSON.stringify(openGroups)); } catch {}
}
let lastKnowledgeTab = localStorage.getItem('bjt_last_kn_tab') || 'quest';
let lastPracticeChild = localStorage.getItem('bjt_last_pr_child') || 'reading';

const NAV_GROUPS = [
  {
    title: 'Học tập trọng tâm',
    items: [
      { id: 'dashboard', label: 'Hôm nay', icon: 'dashboard' },
      {
        id: 'knowledge',
        label: 'Kiến thức thực chiến',
        icon: 'layers',
        children: [
          { id: 'kn_quest', label: 'Học qua màn (12 Màn)', icon: 'zap', route: 'knowledge', params: { tab: 'quest' }, key: 'quest' },
          { id: 'kn_keigo', label: 'Kính ngữ Công sở', icon: 'keigo', route: 'knowledge', params: { tab: 'keigo' }, key: 'keigo' },
          { id: 'kn_phone', label: 'Đối ứng Điện thoại', icon: 'phone', route: 'knowledge', params: { tab: 'phone' }, key: 'phone' },
          { id: 'kn_email', label: 'Email & Văn bản', icon: 'mail', route: 'knowledge', params: { tab: 'email' }, key: 'email' },
          { id: 'kn_expr', label: 'Biểu đạt J1+', icon: 'layers', route: 'knowledge', params: { tab: 'expressions' }, key: 'expressions' }
        ]
      },
      {
        id: 'practice',
        label: 'Luyện đề & Nghe',
        icon: 'check',
        children: [
          { id: 'pr_reading', label: 'Đọc hiểu (90)', icon: 'dokkai', route: 'practice', params: { skill: 'reading' }, key: 'reading' },
          { id: 'pr_mix', label: 'Nghe & Đề tổng hợp', icon: 'audio', route: 'practice', params: { skill: 'listening_mix' }, key: 'listening_mix' },
          { id: 'pr_phone', label: 'Kính ngữ & Điện thoại', icon: 'phone', route: 'practice', params: { skill: 'phone' }, key: 'phone' },
          { id: 'pr_shadow', label: 'Shadowing (334)', icon: 'audio', route: 'listening', params: {}, key: 'shadowing' }
        ]
      },
      { id: 'exam', label: 'Thi thử CBT', icon: 'exam' },
      { id: 'mistakes', label: 'Sổ tay của tôi', icon: 'bookmark' }
    ]
  }
];

const BOOK_SUBROUTES = {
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
    if (n.id === 'mistakes' && dueCount > 0) return `<span class="nav-badge danger">${dueCount}</span>`;
    if (n.id === 'mistakes' && bmCount > 0) return `<span class="nav-badge">${bmCount}</span>`;
    return '';
  };

  const isNavActive = (n) => {
    if (n.id === 'dashboard') return ['dashboard', 'roadmap'].includes(activeRoute);
    if (n.id === 'knowledge') return ['knowledge', 'keigo', 'phone', 'email'].includes(activeRoute);
    if (n.id === 'practice') return ['practice', 'listening', 'dokkai'].includes(activeRoute);
    if (n.id === 'mistakes') return ['mistakes', 'bookmarks'].includes(activeRoute);
    return activeRoute === n.id;
  };

  const isChildActive = (parentId, child) => {
    if (parentId === 'knowledge') {
      return activeRoute === 'knowledge' && (activeParams?.tab || lastKnowledgeTab) === child.key;
    }
    if (parentId === 'practice') {
      if (child.key === 'shadowing') return activeRoute === 'listening';
      return activeRoute === 'practice' && (activeParams?.skill || lastPracticeChild) === child.key;
    }
    return false;
  };

  const itemLookup = {};
  const childLookup = {};
  NAV_GROUPS.forEach(g => g.items.forEach(n => {
    itemLookup[n.id] = n;
    (n.children || []).forEach(c => { childLookup[c.id] = c; });
  }));

  const isRefsActive = ['references', 'library'].includes(activeRoute);
  const sb = document.getElementById('sidebar');
  sb.innerHTML = NAV_GROUPS.map(g => `
    <div class="nav-group">
      <div class="nav-group-label">${g.title}</div>
      <div class="nav-list">
        ${g.items.map(n => {
          const hasKids = Array.isArray(n.children) && n.children.length > 0;
          const isOpen = hasKids && Boolean(openGroups[n.id]);
          const isAct = isNavActive(n);
          return `
            <div class="nav-acc-wrap ${isOpen ? 'open' : ''}">
              <div class="nav-parent-row ${isAct ? 'active' : ''}">
                <button class="nav-item ${isAct ? 'active' : ''} ${hasKids ? 'nav-parent' : ''}" data-nav-id="${n.id}" title="${n.label}">
                  <span class="nav-item-main">${ICONS[n.icon]} <span class="nav-label">${n.label}</span></span>
                  ${hasKids ? '' : badgeFor(n)}
                </button>
                ${hasKids ? `
                  <button class="nav-chevron-btn" data-toggle-group="${n.id}" aria-expanded="${isOpen}" title="${isOpen ? 'Thu gọn nhóm' : 'Mở rộng nhóm'}">
                    <span class="nav-chevron">${ICONS.chevron}</span>
                  </button>
                ` : ''}
              </div>
              ${hasKids && isOpen ? `
                <div class="nav-sublist">
                  ${n.children.map(c => `
                    <button class="nav-subitem ${isChildActive(n.id, c) ? 'active' : ''}" data-child-id="${c.id}" title="${c.label}">
                      <span class="nav-subdot"></span>
                      <span class="nav-label">${c.label}</span>
                    </button>
                  `).join('')}
                </div>
              ` : ''}
            </div>
          `;
        }).join('')}
      </div>
    </div>
  `).join('') + `
    <div class="nav-group" style="margin-top:auto;padding-top:12px;border-top:1px solid var(--border)">
      <div class="nav-list">
        <button class="nav-item ${isRefsActive ? 'active' : ''}" id="sb-open-refs" title="Tra cứu sách gốc (${totalBooks} cuốn)" style="opacity:0.85;font-size:12.5px">
          <span class="nav-item-main">${ICONS.book} <span class="nav-label">Tra cứu sách gốc</span></span>
          <span class="nav-badge">${totalBooks}</span>
        </button>
      </div>
    </div>
  `;

  sb.querySelectorAll('[data-nav-id]').forEach(btn => {
    btn.addEventListener('click', () => {
      const n = itemLookup[btn.dataset.navId];
      if (!n) return;
      if (n.id === 'knowledge') {
        openGroups.knowledge = true;
        saveOpenGroups();
        navigate('knowledge', { tab: lastKnowledgeTab });
      } else if (n.id === 'practice') {
        openGroups.practice = true;
        saveOpenGroups();
        if (lastPracticeChild === 'shadowing') navigate('listening');
        else navigate('practice', { skill: lastPracticeChild });
      } else {
        navigate(n.route || n.id, n.params || {});
      }
      closeDrawer();
    });
  });

  sb.querySelectorAll('[data-toggle-group]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const gid = btn.dataset.toggleGroup;
      openGroups[gid] = !openGroups[gid];
      saveOpenGroups();
      renderSidebar();
    });
  });

  sb.querySelectorAll('[data-child-id]').forEach(btn => {
    btn.addEventListener('click', () => {
      const c = childLookup[btn.dataset.childId];
      if (c) navigate(c.route, c.params || {});
      closeDrawer();
    });
  });

  sb.querySelector('#sb-open-refs')?.addEventListener('click', () => {
    navigate('references');
    closeDrawer();
  });

  // Mobile 5-Tab Bottom Navigation (< 768px) — exact match to 5 core pillars
  const mobileTabs = [
    { id: 'dashboard', label: 'Hôm nay', icon: 'dashboard', match: ['dashboard', 'roadmap', 'references', 'library'] },
    { id: 'knowledge', label: 'Kiến thức', icon: 'layers', match: ['knowledge', 'keigo', 'phone', 'email'] },
    { id: 'practice', label: 'Luyện đề', icon: 'check', match: ['practice', 'dokkai', 'listening'] },
    { id: 'exam', label: 'Thi thử', icon: 'exam', match: ['exam'] },
    { id: 'mistakes', label: 'Sổ tay', icon: 'bookmark', match: ['mistakes', 'bookmarks'] }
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

  // Normalize parent-child tree & remember last-visited child + lastSession
  const p = { ...(params || {}) };
  if (['knowledge', 'quest', 'keigo', 'phone', 'email', 'expressions'].includes(route)) {
    const tab = route === 'knowledge' ? (p.tab || lastKnowledgeTab) : route;
    lastKnowledgeTab = tab;
    try { localStorage.setItem('bjt_last_kn_tab', tab); } catch {}
    openGroups.knowledge = true;
    saveOpenGroups();
    route = 'knowledge';
    p.tab = tab;
    const knLabel = {
      quest: 'Học qua màn 3 phút (12 Màn)',
      keigo: 'Kính ngữ Công sở',
      phone: 'Đối ứng Điện thoại (35 bài)',
      email: 'Email & Văn bản thương mại',
      expressions: 'Biểu đạt J1+ (Sách #14)'
    }[tab] || 'Kiến thức thực chiến';
    store.setLastSession({ route: 'knowledge', params: p, title: knLabel, subtitle: 'Kiến thức thực chiến' });
  } else if (route === 'listening') {
    lastPracticeChild = 'shadowing';
    try { localStorage.setItem('bjt_last_pr_child', 'shadowing'); } catch {}
    openGroups.practice = true;
    saveOpenGroups();
    store.setLastSession({ route: 'listening', params: p, title: 'Phòng Nghe & Shadowing (334 bài)', subtitle: 'Luyện đề & Nghe' });
  } else if (route === 'practice') {
    const inferredSkill = p.skill || (
      p.bankId === '04_dokkai_yellow' ? 'reading'
      : ['09_mock_quiz', '11_practice_quiz', '10_choukai_visual'].includes(p.bankId) ? 'listening_mix'
      : ['07_keigo_1min_quiz', '01_phone_quiz'].includes(p.bankId) ? 'phone'
      : (lastPracticeChild === 'shadowing' ? 'reading' : lastPracticeChild)
    );
    lastPracticeChild = inferredSkill;
    try { localStorage.setItem('bjt_last_pr_child', inferredSkill); } catch {}
    openGroups.practice = true;
    saveOpenGroups();
    p.skill = inferredSkill;
    const prLabel = {
      reading: 'Đọc hiểu Quyển Vàng (90 câu)',
      listening_mix: 'Nghe & Đề tổng hợp (309 bài)',
      phone: 'Kính ngữ & Điện thoại (225 câu)'
    }[inferredSkill] || 'Luyện đề & Nghe';
    store.setLastSession({ route: 'practice', params: p, title: prLabel, subtitle: 'Luyện đề & Nghe' });
  } else if (route === 'exam') {
    store.setLastSession({ route: 'exam', params: p, title: 'Thi thử CBT Pearson VUE', subtitle: 'Luyện thi bấm giờ' });
  } else if (route === 'dokkai') {
    store.setLastSession({ route: 'dokkai', params: p, title: 'Đọc hiểu Quyển Vàng (Part 3)', subtitle: 'Luyện đề & Nghe' });
  } else if (route === 'library' && p.bookId) {
    const found = appData?.manifest?.datasets?.find(b => b.id === p.bookId);
    store.setLastSession({ route: 'library', params: p, title: found ? found.title : 'Đọc sách tham khảo', subtitle: 'Tra cứu sách gốc' });
  }

  activeRoute = route;
  activeParams = p;
  renderSidebar();

  const stage = document.getElementById('stage');
  stage.className = ['exam', 'knowledge', 'phone', 'keigo', 'email', 'listening', 'library', 'references', 'dokkai', 'practice', 'roadmap'].includes(route) ? 'stage wide' : 'stage';
  window.scrollTo({ top: 0, behavior: 'instant' });

  switch (route) {
    case 'knowledge': activeCleanup = renderKnowledge(stage, appData, navigate, p); break;
    case 'practice': renderPractice(stage, appData, p, navigate); break;
    case 'references': renderReferences(stage, appData, navigate); break;
    case 'dokkai': activeCleanup = renderDokkai(stage, appData, (q) => omni?.open(q)); break;
    case 'listening': activeCleanup = renderListening(stage, appData, p, navigate); break;
    case 'roadmap': renderRoadmap(stage, appData, navigate); break;
    case 'bookmarks': activeCleanup = renderMistakes(stage, appData, navigate, { ...p, tab: 'bookmarks' }); break;
    case 'library': activeCleanup = renderLibrary(stage, appData, p, (q) => omni?.open(q)); break;
    case 'exam': activeCleanup = renderExam(stage, appData, p); break;
    case 'mistakes': activeCleanup = renderMistakes(stage, appData, navigate, p); break;
    default: renderDashboard(stage, appData, navigate, (q) => omni?.open(q || '')); break;
  }

  attachBookBreadcrumb(stage, route, p);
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
