// Cẩm nang Công sở — 5 Pure Visual Reference Studios (Segmented Control)
import { ICONS } from '../core/icons.js';
import { renderKeigo } from './keigo.js';
import { renderPhone } from './phone.js';
import { renderEmail } from './email.js';
import { renderManner } from './manner.js';
import { renderExpressions } from './expressions.js';

export function renderKnowledge(container, data, navigate, params = {}) {
  const activeTab = ['keigo', 'phone', 'email', 'manner', 'expressions'].includes(params.tab) ? params.tab : 'keigo';
  let subCleanup = null;

  function clearSub() {
    if (typeof subCleanup === 'function') {
      subCleanup();
      subCleanup = null;
    }
  }

  container.innerHTML = `
    <div class="parent-switcher-strip" role="tablist" aria-label="5 chuyên đề cẩm nang công sở">
      <button class="tab-btn ${activeTab === 'keigo' ? 'active' : ''}" data-ktab="keigo" role="tab">
        ${ICONS.keigo} Kính ngữ
      </button>
      <button class="tab-btn ${activeTab === 'phone' ? 'active' : ''}" data-ktab="phone" role="tab">
        ${ICONS.phone} Điện thoại
      </button>
      <button class="tab-btn ${activeTab === 'email' ? 'active' : ''}" data-ktab="email" role="tab">
        ${ICONS.mail} Email &amp; Văn bản
      </button>
      <button class="tab-btn ${activeTab === 'manner' ? 'active' : ''}" data-ktab="manner" role="tab">
        ${ICONS.building} Tác phong &amp; Tình huống
      </button>
      <button class="tab-btn ${activeTab === 'expressions' ? 'active' : ''}" data-ktab="expressions" role="tab">
        ${ICONS.layers} Biểu đạt J1+
      </button>
    </div>
    <div id="knowledge-stage-body"></div>
  `;

  container.querySelectorAll('[data-ktab]').forEach(btn => {
    btn.addEventListener('click', () => {
      if (activeTab === btn.dataset.ktab) return;
      navigate?.('knowledge', { tab: btn.dataset.ktab });
    });
  });

  const bodyEl = container.querySelector('#knowledge-stage-body');
  if (activeTab === 'keigo') {
    subCleanup = renderKeigo(bodyEl, data, navigate, { embedded: true, initialSubTab: params.subTab });
  } else if (activeTab === 'phone') {
    subCleanup = renderPhone(bodyEl, data, navigate, { embedded: true });
  } else if (activeTab === 'email') {
    subCleanup = renderEmail(bodyEl, data, navigate, { embedded: true });
  } else if (activeTab === 'manner') {
    subCleanup = renderManner(bodyEl, data, navigate, { embedded: true, mode: params.mode });
  } else if (activeTab === 'expressions') {
    subCleanup = renderExpressions(bodyEl, data, navigate, { embedded: true });
  }

  return () => {
    clearSub();
  };
}
