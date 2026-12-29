// BJT Studio Pro — Commercial v38 Router
// Porcelain & Deep Teal • Be Vietnam Pro • 7 Pro Games • Placement • AI Coach • Gmail Auth • VietQR • Landing
import { ICONS } from './core/icons.js';
import { store, renderSkeleton, showToast, setFocusTheater } from './core/store.js';
import { loadInitialShellData, ensureCoreDatasets } from './core/dataLoader.js';
import { stopAudio } from './core/audioPlayer.js';
import { initOmniSearch } from './core/omniSearch.js';
import { initAuth, openAuthModal } from './core/auth.js';
import { openUpgradeModal } from './core/paywall.js';
import { renderDashboard } from './views/dashboard.js';
import { renderDokkai } from './views/dokkai.js';
import { renderPhone } from './views/phone.js';
import { renderEmail } from './views/email.js';
import { renderKeigo } from './views/keigo.js';
import { renderExam } from './views/exam.js';
import { renderMistakes } from './views/mistakes.js';
import { renderListening } from './views/listening.js';
import { renderPractice } from './views/practice.js';
import { renderRoadmap } from './views/roadmap.js';
import { renderKnowledge } from './views/knowledge.js';
import { renderQuest } from './views/quest.js';
import { renderPlacement } from './views/placement.js';
import { renderAiCoach } from './views/aiCoach.js';
import { renderLanding, hasPendingGuide } from './views/landing.js';
import { renderAdmin } from './views/admin.js';

let appData = null;
let activeRoute = 'dashboard';
let activeParams = {};
let activeCleanup = null;
let omni = null;

// Single active accordion ID — ALL 5 parents collapsed by default on load!
let openGroupId = null;

let lastQuestSub = localStorage.getItem('bjt_last_quest_sub') || 'map';
let lastKnowledgeTab = (() => {
  const saved = localStorage.getItem('bjt_last_kn_tab');
  return ['keigo', 'phone', 'email', 'manner', 'expressions'].includes(saved) ? saved : 'keigo';
})();
let lastPracticeChild = localStorage.getItem('bjt_last_pr_child') || 'reading';

// Exactly 5 clean top-level parent items; small chevron button toggles children one group at a time
const NAV_GROUPS = [
  {
    title: 'Điều hướng chính',
    items: [
      { id: 'dashboard', label: 'Hôm nay', icon: 'dashboard' },
      {
        id: 'quest',
        label: 'Học qua màn & Game',
        icon: 'zap',
        children: [
          { id: 'qh_map', label: 'Lộ trình 12 Màn', route: 'quest', params: { subMode: 'map' }, key: 'map' },
          { id: 'qh_mg', label: '7 Game Mô phỏng Pro', route: 'quest', params: { subMode: 'minigames' }, key: 'minigames' },
          { id: 'qh_pl', label: 'Test Đầu Vào BJT', route: 'placement', params: {}, key: 'placement' }
        ]
      },
      {
        id: 'knowledge',
        label: 'Cẩm nang Công sở',
        icon: 'layers',
        children: [
          { id: 'kn_keigo', label: 'Kính ngữ Công sở', route: 'knowledge', params: { tab: 'keigo' }, key: 'keigo' },
          { id: 'kn_phone', label: 'Đối ứng Điện thoại', route: 'knowledge', params: { tab: 'phone' }, key: 'phone' },
          { id: 'kn_email', label: 'Email & Văn bản', route: 'knowledge', params: { tab: 'email' }, key: 'email' },
          { id: 'kn_manner', label: 'Tác phong & Tình huống', route: 'knowledge', params: { tab: 'manner' }, key: 'manner' },
          { id: 'kn_expr', label: 'Biểu đạt J1+', route: 'knowledge', params: { tab: 'expressions' }, key: 'expressions' },
          { id: 'kn_ai', label: 'AI Sửa Email & PV', route: 'ai-coach', params: {}, key: 'ai-coach' }
        ]
      },
      {
        id: 'practice',
        label: 'Luyện đề & Thi thử',
        icon: 'check',
        children: [
          { id: 'pr_reading', label: 'Đọc hiểu (90)', route: 'practice', params: { skill: 'reading' }, key: 'reading' },
          { id: 'pr_mix', label: 'Nghe & Đề tổng hợp', route: 'practice', params: { skill: 'listening_mix' }, key: 'listening_mix' },
          { id: 'pr_comm', label: 'Kính ngữ & Giao tiếp', route: 'practice', params: { skill: 'phone' }, key: 'phone' },
          { id: 'pr_shadow', label: 'Shadowing (334 bài)', route: 'listening', params: {}, key: 'shadowing' },
          { id: 'pr_exam', label: 'Thi thử CBT', route: 'exam', params: {}, key: 'exam' }
        ]
      },
      {
        id: 'mistakes',
        label: 'Sổ tay Ôn tập',
        icon: 'bookmark',
        children: [
          { id: 'nb_srs', label: 'Ôn thẻ đến hạn', route: 'mistakes', params: { tab: 'srs' }, key: 'srs' },
          { id: 'nb_mistakes', label: 'Danh sách câu sai', route: 'mistakes', params: { tab: 'mistakes' }, key: 'mistakes' },
          { id: 'nb_bookmarks', label: 'Mẫu câu đã lưu', route: 'mistakes', params: { tab: 'bookmarks' }, key: 'bookmarks' }
        ]
      }
    ]
  }
];

function applyPreferences() {
  const st = store.getState();
  const palette = ['brilliant', 'linear', 'ginza'].includes(st.palette) ? st.palette : 'brilliant';
  document.documentElement.setAttribute('data-theme', st.theme || 'light');
  document.documentElement.setAttribute('data-palette', palette);
  document.documentElement.style.setProperty('--font-scale', String(st.fontScale || 1));
  document.body.classList.toggle('sidebar-collapsed', Boolean(st.sidebarCollapsed));

  const themeBtn = document.getElementById('theme-toggle-btn');
  if (themeBtn) themeBtn.innerHTML = st.theme === 'dark' ? ICONS.sun : ICONS.moon;
  const fv = document.getElementById('font-scale-val');
  if (fv) fv.textContent = `${Math.round((st.fontScale || 1) * 100)}%`;
  document.querySelectorAll('[data-set-palette]').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.setPalette === palette);
  });

  const palMeta = {
    brilliant: { label: 'Brilliant', swatch: 'linear-gradient(135deg,#0B1324 52%,#10B981 52%)' },
    linear: { label: 'Linear', swatch: 'linear-gradient(135deg,#08090E 52%,#6366F1 52%)' },
    ginza: { label: 'Ginza', swatch: 'linear-gradient(135deg,#FAF7F0 52%,#C53027 52%)' }
  }[palette];
  const palDot = document.getElementById('topbar-palette-dot');
  const palLbl = document.getElementById('topbar-palette-label');
  if (palDot && palMeta) palDot.style.background = palMeta.swatch;
  if (palLbl && palMeta) palLbl.textContent = palMeta.label;

  // Update topbar Pro & Gmail Auth buttons dynamically
  const proBtn = document.getElementById('topbar-pricing-btn');
  if (proBtn) {
    const isPro = store.isPro();
    proBtn.innerHTML = isPro
      ? `${ICONS.crown} <span class="hide-mobile">PRO</span>`
      : `${ICONS.crown} <span class="hide-mobile">Bảng giá &amp; Pro</span>`;
    proBtn.classList.toggle('btn-ocher', !isPro);
    proBtn.classList.toggle('btn-matcha', isPro);
  }
  const authBtn = document.getElementById('topbar-auth-btn');
  if (authBtn) {
    const u = st.userProfile;
    authBtn.innerHTML = u
      ? `${ICONS.userCheck} <span class="hide-mobile">${u.name.split(' ')[0]}</span>`
      : `${ICONS.user} <span class="hide-mobile">Gmail</span>`;
  }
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

  const badgeFor = (n) => {
    if (n.id === 'mistakes' && dueCount > 0) return `<span class="nav-badge danger">${dueCount}</span>`;
    return '';
  };

  const isNavActive = (n) => {
    if (n.id === 'dashboard') return ['dashboard', 'roadmap'].includes(activeRoute);
    if (n.id === 'quest') return ['quest', 'placement'].includes(activeRoute);
    if (n.id === 'knowledge') return ['knowledge', 'keigo', 'phone', 'email', 'manner', 'ai-coach'].includes(activeRoute);
    if (n.id === 'practice') return ['practice', 'listening', 'dokkai', 'exam'].includes(activeRoute);
    if (n.id === 'mistakes') return ['mistakes', 'bookmarks'].includes(activeRoute);
    return activeRoute === n.id;
  };

  const isChildActive = (parentId, child) => {
    if (parentId === 'quest') {
      if (child.key === 'placement') return activeRoute === 'placement';
      return activeRoute === 'quest' && (activeParams?.subMode || lastQuestSub) === child.key;
    }
    if (parentId === 'knowledge') {
      if (child.key === 'ai-coach') return activeRoute === 'ai-coach';
      return activeRoute === 'knowledge' && (activeParams?.tab || lastKnowledgeTab) === child.key;
    }
    if (parentId === 'practice') {
      if (child.key === 'shadowing') return activeRoute === 'listening';
      if (child.key === 'exam') return activeRoute === 'exam';
      return activeRoute === 'practice' && (activeParams?.skill || lastPracticeChild) === child.key;
    }
    if (parentId === 'mistakes') {
      const curTab = activeRoute === 'bookmarks' ? 'bookmarks' : (activeParams?.tab || 'srs');
      return ['mistakes', 'bookmarks'].includes(activeRoute) && curTab === child.key;
    }
    return false;
  };

  const itemLookup = {};
  const childLookup = {};
  NAV_GROUPS.forEach(g => g.items.forEach(n => {
    itemLookup[n.id] = n;
    (n.children || []).forEach(c => { childLookup[c.id] = c; });
  }));

  const sb = document.getElementById('sidebar');
  sb.innerHTML = NAV_GROUPS.map(g => `
    <div class="nav-group">
      <div class="nav-group-label">${g.title}</div>
      <div class="nav-list">
        ${g.items.map(n => {
          const hasKids = Array.isArray(n.children) && n.children.length > 0;
          const isOpen = hasKids && openGroupId === n.id;
          const isAct = isNavActive(n);
          return `
            <div class="nav-acc-wrap ${isOpen ? 'open' : ''}">
              <div class="nav-parent-row ${isAct ? 'active' : ''}">
                <button class="nav-item ${isAct ? 'active' : ''} ${hasKids ? 'nav-parent' : ''}" data-nav-id="${n.id}" title="${n.label}">
                  <span class="nav-item-main">${ICONS[n.icon]} <span class="nav-label">${n.label}</span></span>
                  ${badgeFor(n)}
                </button>
                ${hasKids ? `
                  <button class="nav-chevron-btn" data-toggle-group="${n.id}" aria-expanded="${isOpen}" title="${isOpen ? 'Thu gọn mục con' : 'Xem mục con'}">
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
  `).join('');

  sb.querySelectorAll('[data-nav-id]').forEach(btn => {
    btn.addEventListener('click', () => {
      const n = itemLookup[btn.dataset.navId];
      if (!n) return;
      if (n.id === 'quest') navigate('quest', { subMode: lastQuestSub });
      else if (n.id === 'knowledge') navigate('knowledge', { tab: lastKnowledgeTab });
      else if (n.id === 'practice') {
        if (lastPracticeChild === 'shadowing') navigate('listening');
        else if (lastPracticeChild === 'exam') navigate('exam');
        else navigate('practice', { skill: lastPracticeChild });
      } else if (n.id === 'mistakes') navigate('mistakes', { tab: 'srs' });
      else navigate(n.route || n.id, n.params || {});
      closeDrawer();
    });
  });

  sb.querySelectorAll('[data-toggle-group]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const gid = btn.dataset.toggleGroup;
      openGroupId = (openGroupId === gid) ? null : gid;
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

  const mobileTabs = [
    { id: 'dashboard', label: 'Hôm nay', icon: 'dashboard', match: ['dashboard', 'roadmap', 'landing'] },
    { id: 'quest', label: 'Qua màn', icon: 'zap', match: ['quest', 'placement'] },
    { id: 'knowledge', label: 'Cẩm nang', icon: 'layers', match: ['knowledge', 'keigo', 'phone', 'email', 'manner', 'ai-coach'] },
    { id: 'practice', label: 'Luyện đề', icon: 'check', match: ['practice', 'dokkai', 'listening', 'exam'] },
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

export function navigate(route, params = {}) {
  if (typeof activeCleanup === 'function') {
    activeCleanup();
    activeCleanup = null;
  }
  setFocusTheater(false);
  stopAudio();
  closeSettingsPopover();

  const p = { ...(params || {}) };

  if (route === 'references') {
    route = 'mistakes';
    p.tab = 'srs';
  } else if (route === 'library') {
    if (p.bookId === '16_workplace_manner') { route = 'knowledge'; p.tab = 'manner'; }
    else if (p.bookId === '14_jp_expression_500') { route = 'knowledge'; p.tab = 'expressions'; }
    else if (p.bookId === '13_business_jp_handbook') { route = 'knowledge'; p.tab = 'email'; }
    else { route = 'knowledge'; p.tab = 'manner'; }
  }

  if (route === 'quest' || (route === 'knowledge' && p.tab === 'quest')) {
    route = 'quest';
    const sub = p.subMode === 'minigames' || p.gameId ? 'minigames' : 'map';
    lastQuestSub = sub;
    try { localStorage.setItem('bjt_last_quest_sub', sub); } catch {}
    p.subMode = sub;
    delete p.tab;
    store.setLastSession({
      route: 'quest',
      params: p,
      title: sub === 'minigames' ? '7 Game Mô phỏng Pro' : 'Lộ trình 12 Màn học (3 phút)',
      subtitle: 'Học qua màn & Game'
    });
  } else if (['knowledge', 'keigo', 'phone', 'email', 'manner', 'expressions'].includes(route)) {
    const rawTab = route === 'knowledge' ? (p.tab || lastKnowledgeTab) : route;
    const tab = ['keigo', 'phone', 'email', 'manner', 'expressions'].includes(rawTab) ? rawTab : 'keigo';
    lastKnowledgeTab = tab;
    try { localStorage.setItem('bjt_last_kn_tab', tab); } catch {}
    route = 'knowledge';
    p.tab = tab;
    const knLabel = {
      keigo: 'Kính ngữ Công sở',
      phone: 'Đối ứng Điện thoại (35 bài)',
      email: 'Email & Văn bản thương mại',
      manner: 'Tác phong & 45 Tình huống Công sở',
      expressions: 'Biểu đạt Công sở Cao cấp (J1+)'
    }[tab] || 'Cẩm nang Công sở';
    store.setLastSession({ route: 'knowledge', params: p, title: knLabel, subtitle: 'Cẩm nang Công sở' });
  } else if (route === 'listening') {
    lastPracticeChild = 'shadowing';
    try { localStorage.setItem('bjt_last_pr_child', 'shadowing'); } catch {}
    store.setLastSession({ route: 'listening', params: p, title: 'Phòng Nghe & Shadowing (334 bài)', subtitle: 'Luyện đề & Thi thử' });
  } else if (route === 'practice') {
    const inferredSkill = p.skill || (
      p.bankId === '04_dokkai_yellow' ? 'reading'
      : ['09_mock_quiz', '11_practice_quiz', '10_choukai_visual'].includes(p.bankId) ? 'listening_mix'
      : ['07_keigo_1min_quiz', '05_keigo_drills_quiz', '15_workplace_scenes_quiz', '01_phone_quiz'].includes(p.bankId) ? 'phone'
      : (['shadowing', 'exam'].includes(lastPracticeChild) ? 'reading' : lastPracticeChild)
    );
    lastPracticeChild = inferredSkill;
    try { localStorage.setItem('bjt_last_pr_child', inferredSkill); } catch {}
    p.skill = inferredSkill;
    const prLabel = {
      reading: 'Đọc hiểu Thương mại (90 câu)',
      listening_mix: 'Nghe & Đề tổng hợp (309 bài)',
      phone: 'Kính ngữ & Giao tiếp Công sở'
    }[inferredSkill] || 'Luyện đề & Thi thử';
    store.setLastSession({ route: 'practice', params: p, title: prLabel, subtitle: 'Luyện đề & Thi thử' });
  } else if (route === 'exam') {
    lastPracticeChild = 'exam';
    try { localStorage.setItem('bjt_last_pr_child', 'exam'); } catch {}
    store.setLastSession({ route: 'exam', params: p, title: 'Thi thử CBT Pearson VUE', subtitle: 'Luyện đề & Thi thử' });
  } else if (route === 'dokkai') {
    store.setLastSession({ route: 'dokkai', params: p, title: 'Đọc hiểu Thương mại (Part 3)', subtitle: 'Luyện đề & Thi thử' });
  }

  activeRoute = route;
  activeParams = p;
  renderSidebar();

  const stage = document.getElementById('stage');
  stage.className = ['exam', 'quest', 'knowledge', 'phone', 'keigo', 'email', 'manner', 'listening', 'dokkai', 'practice', 'roadmap', 'ai-coach', 'landing', 'placement', 'admin'].includes(route) ? 'stage wide' : 'stage';
  window.scrollTo({ top: 0, behavior: 'instant' });

  const needsCore = ['quest', 'knowledge', 'practice', 'dokkai', 'exam', 'placement', 'phone', 'keigo', 'email', 'manner'].includes(route);
  if (needsCore && appData && !appData.coreLoaded) {
    stage.innerHTML = renderSkeleton(3);
    ensureCoreDatasets(appData).then(() => {
      if (activeRoute === route) navigate(route, p);
    });
    return;
  }

  switch (route) {
    case 'quest': activeCleanup = renderQuest(stage, appData, navigate, p); break;
    case 'knowledge': activeCleanup = renderKnowledge(stage, appData, navigate, p); break;
    case 'practice': renderPractice(stage, appData, p, navigate); break;
    case 'dokkai': activeCleanup = renderDokkai(stage, appData, (q) => omni?.open(q)); break;
    case 'listening': activeCleanup = renderListening(stage, appData, p, navigate); break;
    case 'roadmap': renderRoadmap(stage, appData, navigate); break;
    case 'bookmarks': activeCleanup = renderMistakes(stage, appData, navigate, { ...p, tab: 'bookmarks' }); break;
    case 'exam': activeCleanup = renderExam(stage, appData, p); break;
    case 'mistakes': activeCleanup = renderMistakes(stage, appData, navigate, p); break;
    case 'placement': activeCleanup = renderPlacement(stage, appData, navigate); break;
    case 'ai-coach': activeCleanup = renderAiCoach(stage, appData, navigate); break;
    case 'landing': activeCleanup = renderLanding(stage, appData, navigate, p); break;
    case 'admin': renderAdmin(stage, appData, navigate); break;
    default: renderDashboard(stage, appData, navigate, (q) => omni?.open(q || '')); break;
  }
}

async function init() {
  applyPreferences();

  document.getElementById('menu-btn').innerHTML = ICONS.menu;
  document.getElementById('sidebar-collapse-btn').innerHTML = ICONS.sidebar;
  document.getElementById('omni-open-btn').innerHTML = `${ICONS.search} <span class="hide-mobile">Tìm kiếm</span>`;
  document.getElementById('settings-toggle-btn').innerHTML = ICONS.settings;
  document.getElementById('pop-export-backup').innerHTML = `${ICONS.download} Xuất sao lưu (.json)`;
  document.getElementById('pop-import-backup').innerHTML = `${ICONS.upload} Khôi phục từ file`;

  document.getElementById('topbar-pricing-btn')?.addEventListener('click', () => navigate('landing', { section: 'pricing' }));
  document.getElementById('topbar-auth-btn')?.addEventListener('click', () => {
    openAuthModal({ onUpgrade: () => openUpgradeModal(), onNavigate: navigate });
  });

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

  document.querySelectorAll('[data-set-palette]').forEach(btn => {
    btn.addEventListener('click', () => {
      store.setPalette(btn.dataset.setPalette);
      applyPreferences();
      const labels = {
        brilliant: 'Brilliant × Tokyo Executive',
        linear: 'Linear Midnight Studio',
        ginza: 'Ginza Editorial Luxury'
      };
      showToast(`Đã đổi theme: ${labels[btn.dataset.setPalette] || btn.dataset.setPalette}`);
      closeSettingsPopover();
    });
  });

  const togglePopover = (e) => {
    e.stopPropagation();
    const pop = document.getElementById('settings-popover');
    const willOpen = !pop.classList.contains('open');
    pop.classList.toggle('open', willOpen);
    pop.setAttribute('aria-hidden', String(!willOpen));
  };

  document.getElementById('topbar-palette-btn')?.addEventListener('click', togglePopover);
  document.getElementById('settings-toggle-btn').addEventListener('click', togglePopover);

  document.addEventListener('click', (e) => {
    const wrap = document.querySelector('.settings-wrap');
    const pBtn = document.getElementById('topbar-palette-btn');
    if (wrap && !wrap.contains(e.target) && (!pBtn || !pBtn.contains(e.target))) {
      closeSettingsPopover();
    }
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

  store.subscribe(() => {
    applyPreferences();
    renderSidebar();
  });

  const stage = document.getElementById('stage');
  appData = await loadInitialShellData();
  omni = initOmniSearch(appData.manifest, navigate);
  document.getElementById('omni-open-btn')?.addEventListener('click', () => omni.open());

  initAuth(() => {
    applyPreferences();
    if (store.getState().userProfile?.id && hasPendingGuide()) {
      navigate('landing', { section: 'keigo-guide' });
    } else if (activeRoute === 'dashboard') renderDashboard(stage, appData, navigate, (q) => omni?.open(q || ''));
    else if (activeRoute === 'admin') renderAdmin(stage, appData, navigate);
  }, navigate);

  if ('serviceWorker' in navigator && window.location.protocol.startsWith('http')) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }

  const hash = window.location.hash;
  const startRoute = ['#landing', '#pricing'].includes(hash) ? 'landing'
    : window.location.hash === '#placement' ? 'placement'
    : window.location.hash === '#ai-coach' ? 'ai-coach'
    : window.location.hash === '#admin' ? 'admin'
    : 'dashboard';
  navigate(startRoute, hash === '#pricing' ? { section: 'pricing' } : {});

  // Silently prefetch core datasets in idle time after Dashboard paints (< 0.1s first render)
  const prefetch = () => ensureCoreDatasets(appData);
  if ('requestIdleCallback' in window) window.requestIdleCallback(prefetch, { timeout: 1200 });
  else setTimeout(prefetch, 150);
}

init();
