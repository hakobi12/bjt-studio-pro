// Unified Visual Knowledge Hub — 3 Interactive Studios: Keigo (NG/OK + Game) • Phone (2-Way Chat) • Email (Anatomy + Lego Builder)
import { ICONS } from '../core/icons.js';
import { renderKeigo } from './keigo.js';
import { renderPhone } from './phone.js';
import { renderEmail } from './email.js';

export function renderKnowledge(container, data, navigate, params = {}) {
  let activeTab = ['keigo', 'phone', 'email'].includes(params.tab) ? params.tab : 'keigo';
  let subCleanup = null;

  function clearSub() {
    if (typeof subCleanup === 'function') {
      subCleanup();
      subCleanup = null;
    }
  }

  function drawShell() {
    clearSub();
    container.innerHTML = `
      <div class="knowledge-hub-head">
        <div class="knowledge-tabs" role="tablist" aria-label="3 chuyên đề kiến thức thực chiến">
          <button class="knowledge-tab ${activeTab === 'keigo' ? 'active' : ''}" data-ktab="keigo" role="tab">
            <span class="ktab-icon">${ICONS.keigo}</span>
            <span class="ktab-text">
              <strong>Kính ngữ Công sở</strong>
              <small>Sơ đồ ウチ・ソト • 62 thẻ ×/◎ • Game</small>
            </span>
          </button>
          <button class="knowledge-tab ${activeTab === 'phone' ? 'active' : ''}" data-ktab="phone" role="tab">
            <span class="ktab-icon">${ICONS.phone}</span>
            <span class="ktab-text">
              <strong>Đối ứng Điện thoại</strong>
              <small>35 bài Chat 2 chiều • Nhập vai</small>
            </span>
          </button>
          <button class="knowledge-tab ${activeTab === 'email' ? 'active' : ''}" data-ktab="email" role="tab">
            <span class="ktab-icon">${ICONS.mail}</span>
            <span class="ktab-text">
              <strong>Viết Email Thương mại</strong>
              <small>Giải phẫu 5 phần • Lắp ráp câu</small>
            </span>
          </button>
        </div>
        <button class="btn btn-sm btn-ghost" id="kn-open-refs" title="Tra cứu kho 15 sách gốc">
          ${ICONS.book} Tra cứu sách gốc
        </button>
      </div>
      <div id="knowledge-stage-body"></div>
    `;

    container.querySelectorAll('[data-ktab]').forEach(btn => {
      btn.addEventListener('click', () => {
        if (activeTab === btn.dataset.ktab) return;
        activeTab = btn.dataset.ktab;
        drawShell();
      });
    });

    container.querySelector('#kn-open-refs')?.addEventListener('click', () => {
      navigate?.('references');
    });

    const bodyEl = container.querySelector('#knowledge-stage-body');
    if (activeTab === 'keigo') {
      subCleanup = renderKeigo(bodyEl, data, navigate, { embedded: true, initialSubTab: params.subTab });
    } else if (activeTab === 'phone') {
      subCleanup = renderPhone(bodyEl, data, navigate, { embedded: true });
    } else if (activeTab === 'email') {
      subCleanup = renderEmail(bodyEl, data, navigate, { embedded: true });
    }
  }

  drawShell();

  return () => {
    clearSub();
  };
}
