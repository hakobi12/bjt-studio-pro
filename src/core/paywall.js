// Dynamic Multi-Plan VietQR Checkout + Live Coupons + Zero-Orphan Gmail Gate + Direct Zalo Support
import { ICONS } from './icons.js';
import { store, showToast } from './store.js';
import { trackEvent } from './analytics.js';
import {
  getCommercialConfig,
  getSupabaseClient,
  isOwnerAdmin,
  openAuthModal,
  signInWithGoogle
} from './auth.js';

function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function fmtVnd(n) {
  return new Intl.NumberFormat('vi-VN').format(Number(n || 0)) + 'đ';
}

function genOrderCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let s = '';
  for (let i = 0; i < 6; i++) s += chars[Math.floor(Math.random() * chars.length)];
  return `BJTPRO${s}`;
}

const LOCAL_COUPONS = {
  KHAITRUONG: { code: 'KHAITRUONG', discount_percent: 20, discount_vnd: 0, label: 'Giảm 20%' },
  SENPAI15: { code: 'SENPAI15', discount_percent: 15, discount_vnd: 0, label: 'Giảm 15%' },
  BJT50K: { code: 'BJT50K', discount_percent: 0, discount_vnd: 50000, label: 'Giảm 50.000đ' }
};

function calcLocalCoupon(code, baseAmount) {
  const c = LOCAL_COUPONS[String(code || '').toUpperCase().trim()];
  if (!c) return { valid: false, error: `Mã "${code}" không tồn tại hoặc đã hết hạn.` };
  const fromPct = c.discount_percent ? Math.round((baseAmount * c.discount_percent) / 100) : 0;
  const discountVnd = Math.min(baseAmount - 10000, Math.max(0, fromPct + (c.discount_vnd || 0)));
  return {
    valid: true,
    code: c.code,
    label: c.label,
    baseAmount,
    discountVnd,
    finalAmount: Math.max(10000, baseAmount - discountVnd)
  };
}

export function requirePro(featureName = 'tính năng Pro') {
  if (store.isPro()) return true;
  openUpgradeModal(`Tính năng "${featureName}" nằm trong Gói Pro (J1–J1+). Nâng cấp để mở khóa toàn bộ!`);
  return false;
}

export async function openUpgradeModal(reasonText = '', initialPlan = 'pro_6m') {
  const cfg = await getCommercialConfig();
  const plansMap = cfg.plans || {
    pro_1m: { id: 'pro_1m', label: 'Cấp tốc 1 Tháng', shortLabel: '1 Tháng', days: 30, priceVnd: 199000, note: '~199k/tháng' },
    pro_6m: { id: 'pro_6m', label: 'Tiêu chuẩn 6 Tháng', shortLabel: '6 Tháng', days: 180, priceVnd: 499000, note: '~83k/tháng', featured: true },
    pro_12m: { id: 'pro_12m', label: 'VIP 1 Năm', shortLabel: '1 Năm', days: 365, priceVnd: 799000, note: '~67k/tháng' }
  };
  const planList = [plansMap.pro_1m, plansMap.pro_6m, plansMap.pro_12m].filter(Boolean);

  let selectedPlanId = plansMap[initialPlan] ? initialPlan : 'pro_6m';
  let appliedCoupon = null; // { code, label, discountVnd, finalAmount }
  let orderCode = genOrderCode();
  let pollTimer = null;

  trackEvent('open_paywall', { plan: selectedPlanId, reason: reasonText });

  let overlay = document.getElementById('paywall-modal-overlay');
  if (!overlay) {
    overlay = document.createElement('div');
    overlay.id = 'paywall-modal-overlay';
    overlay.className = 'modal-overlay';
    document.body.appendChild(overlay);
  }

  const stopPoll = () => { if (pollTimer) { clearInterval(pollTimer); pollTimer = null; } };
  const close = () => { stopPoll(); overlay.style.display = 'none'; };

  async function registerPendingOrder(plan, finalAmount) {
    const user = store.getState().userProfile;
    if (!user?.id) return;
    const sb = await getSupabaseClient();
    if (!sb) return;
    try {
      await sb.from('payment_orders').insert({
        order_code: orderCode,
        user_id: user.id,
        email: user.email,
        plan: plan.id,
        amount_vnd: finalAmount,
        coupon_code: appliedCoupon?.code || null,
        discount_vnd: appliedCoupon?.discountVnd || 0,
        status: 'pending'
      });
    } catch {}
  }

  function startPolling() {
    stopPoll();
    if (!cfg.paymentWebhookLive) return;
    pollTimer = setInterval(async () => {
      try {
        const r = await fetch(`/api/payment-status?orderCode=${encodeURIComponent(orderCode)}`, { cache: 'no-store' });
        const d = await r.json();
        if (d.status === 'paid') {
          stopPoll();
          store.setPlanTier('pro');
          trackEvent('purchase_success', { orderCode, plan: selectedPlanId });
          showToast('Thanh toán thành công! Tài khoản đã được nâng cấp lên Gói PRO.');
          close();
        }
      } catch {}
    }, 4000);
  }

  function draw() {
    const user = store.getState().userProfile;
    const isAdmin = isOwnerAdmin(user, cfg);
    const plan = plansMap[selectedPlanId] || plansMap.pro_6m;
    const baseAmount = Number(plan.priceVnd || 499000);
    const discountVnd = appliedCoupon ? appliedCoupon.discountVnd : 0;
    const finalAmount = Math.max(10000, baseAmount - discountVnd);
    const { bankId, accountNo, accountName } = cfg.vietqr;
    const cloudReady = Boolean(cfg.supabaseUrl && cfg.supabaseAnonKey);
    const mustLoginFirst = Boolean(cloudReady && !user);
    const qrUrl = (!mustLoginFirst && accountNo)
      ? `https://img.vietqr.io/image/${encodeURIComponent(bankId)}-${encodeURIComponent(accountNo)}-compact2.png?amount=${finalAmount}&addInfo=${encodeURIComponent(orderCode)}&accountName=${encodeURIComponent(accountName)}`
      : '';
    const zaloHref = `https://zalo.me/${encodeURIComponent(cfg.supportZalo)}`;
    const copySummary = `Dang ky BJT Studio Pro | Goi: ${plan.label} | So tien: ${fmtVnd(finalAmount)}${appliedCoupon ? ` | Ma giam: ${appliedCoupon.code}` : ''}${user?.email ? ` | Gmail: ${user.email}` : ''} | Ma don: ${orderCode}`;

    overlay.innerHTML = `
      <div class="modal-card modal-wide" role="dialog" aria-modal="true" aria-label="Nâng cấp Gói Pro qua VietQR">
        <div class="modal-head">
          <div>
            <span class="pill pill-ocher" style="margin-bottom:6px">${ICONS.crown} NÂNG CẤP BJT STUDIO PRO</span>
            <h3 style="margin:0;font-family:var(--font-display);font-size:21px;font-weight:700;color:var(--ink)">${esc(plan.label)} — <span class="mono">${fmtVnd(finalAmount)}</span></h3>
            ${reasonText ? `<div style="font-size:13px;color:var(--muted);margin-top:4px">${esc(reasonText)}</div>` : ''}
          </div>
          <button class="btn btn-icon btn-sm" id="pw-close">${ICONS.x}</button>
        </div>

        <!-- 3-Tier Psychological Plan Selector -->
        <div class="pw-plan-tabs" role="radiogroup" aria-label="Chọn thời hạn gói Pro">
          ${planList.map(p => {
            const active = p.id === selectedPlanId;
            return `
              <button class="pw-plan-tab ${active ? 'active' : ''}" data-plan-id="${esc(p.id)}">
                ${p.featured ? `<span class="pw-plan-badge mono">PHỔ BIẾN</span>` : ''}
                <strong>${esc(p.shortLabel)}</strong>
                <span class="pw-plan-price mono">${fmtVnd(p.priceVnd)}</span>
                <small>${esc(p.note || '')}</small>
              </button>
            `;
          }).join('')}
        </div>

        <div class="pw-grid" style="margin-top:16px">
          <div class="pw-benefits">
            <div style="font-weight:700;font-size:13.5px;margin-bottom:10px;color:var(--ink)">Mở khóa trọn bộ quyền lợi VIP:</div>
            <ul class="pw-list">
              <li>${ICONS.check} <span>Đủ <strong>12 Màn học thực chiến</strong> &amp; <strong>7 Game Mô phỏng Pro</strong></span></li>
              <li>${ICONS.check} <span><strong>631 câu hỏi</strong> kèm <strong>100% giải thích tiếng Việt</strong></span></li>
              <li>${ICONS.check} <span>Không giới hạn <strong>AI Sửa Email &amp; Phỏng vấn J1+</strong></span></li>
              <li>${ICONS.check} <span>Thi thử <strong>CBT 80 câu / 120 phút</strong> chuẩn phòng thi</span></li>
              <li>${ICONS.check} <span>Đồng bộ tiến độ tự động qua <strong>Gmail</strong> mọi thiết bị</span></li>
            </ul>

            <!-- Coupon / Affiliate Box -->
            <div class="pw-coupon-box">
              <label for="pw-coupon-inp" style="font-size:12px;font-weight:700;color:var(--ink-2);display:flex;align-items:center;gap:6px;margin-bottom:6px">
                ${ICONS.tag} Mã giảm giá / Ưu đãi đối tác
              </label>
              <div style="display:flex;gap:6px">
                <input id="pw-coupon-inp" class="search-input mono" placeholder="VD: KHAITRUONG (-20%)" value="${esc(appliedCoupon?.code || '')}" style="text-transform:uppercase;min-width:0;padding:7px 10px">
                <button class="btn btn-sm" id="pw-apply-coupon">${appliedCoupon ? 'Đổi mã' : 'Áp dụng'}</button>
              </div>
              ${appliedCoupon ? `
                <div style="margin-top:6px;font-size:12px;color:var(--matcha);font-weight:600;display:flex;justify-content:space-between;align-items:center">
                  <span>✓ Áp dụng ${esc(appliedCoupon.code)} (${esc(appliedCoupon.label)}): -${fmtVnd(appliedCoupon.discountVnd)}</span>
                  <button class="btn btn-sm btn-ghost" id="pw-clear-coupon" style="padding:2px 6px;font-size:11px">Gỡ</button>
                </div>
              ` : `<div style="margin-top:5px;font-size:11.5px;color:var(--muted)">Gợi ý ra mắt: nhập <strong class="mono">KHAITRUONG</strong> để giảm 20%.</div>`}
            </div>

            <div style="margin-top:12px;font-size:12.5px;color:var(--muted);display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap">
              <span>Cần tư vấn / xuất VAT B2B?</span>
              <a href="${esc(zaloHref)}" target="_blank" rel="noopener" style="font-weight:700;display:inline-flex;align-items:center;gap:4px">${ICONS.chat} Zalo ${esc(cfg.supportZalo)}</a>
            </div>
          </div>

          <div class="pw-qr-box">
            ${mustLoginFirst ? `
              <!-- Zero-Orphan Checkout Gate: Require Gmail before generating VietQR -->
              <div style="padding:22px 18px;border-radius:14px;border:1.5px solid var(--indigo-border);background:var(--indigo-soft);text-align:center;width:100%">
                <div style="font-size:11px;font-weight:700;color:var(--indigo);margin-bottom:6px" class="mono">BƯỚC 1 / 2 • AN TOÀN ĐƠN HÀNG</div>
                <div style="font-weight:700;font-size:15.5px;margin-bottom:8px;color:var(--ink)">Đăng nhập Gmail trước khi quét QR</div>
                <p style="font-size:13px;color:var(--ink-2);margin:0 0 14px;line-height:1.55">
                  Để hệ thống <strong>tự động kích hoạt Gói Pro trong 5 giây</strong> và không bị thất lạc đơn chuyển khoản, vui lòng gắn đơn này với Gmail của bạn.
                </p>
                <button class="btn btn-primary" id="pw-login-step" style="width:100%;padding:11px;justify-content:center">
                  Tiếp tục với Gmail (1 chạm) →
                </button>
                <a class="btn btn-sm" href="${esc(zaloHref)}" target="_blank" rel="noopener" style="width:100%;margin-top:8px;justify-content:center">
                  ${ICONS.chat} Hỗ trợ kích hoạt qua Zalo ${esc(cfg.supportZalo)}
                </a>
              </div>
            ` : qrUrl ? `
              <img src="${esc(qrUrl)}" alt="Mã VietQR thanh toán" style="width:100%;max-width:224px;border-radius:12px;border:1px solid var(--border);background:#fff;padding:6px">
              <div class="pw-bank-info">
                <div><span>Tài khoản nhận:</span> <strong>${esc(user?.email || 'Đã xác thực')}</strong></div>
                <div><span>Ngân hàng:</span> <strong>${esc(bankId)}</strong></div>
                <div><span>Số TK:</span> <strong class="mono">${esc(accountNo)}</strong> <button class="btn btn-sm btn-ghost" data-copy="${esc(accountNo)}">${ICONS.copy}</button></div>
                <div><span>Chủ TK:</span> <strong>${esc(accountName)}</strong></div>
                <div><span>Số tiền:</span> <strong class="mono">${fmtVnd(finalAmount)}</strong> ${discountVnd > 0 ? `<del style="color:var(--muted);font-size:11.5px">${fmtVnd(baseAmount)}</del>` : ''}</div>
                <div><span>Nội dung CK:</span> <strong class="mono" style="color:var(--indigo)">${orderCode}</strong> <button class="btn btn-sm btn-ghost" data-copy="${orderCode}">${ICONS.copy}</button></div>
              </div>
              <div id="pw-status" style="font-size:12px;color:var(--muted);margin-top:8px">
                ${cfg.paymentWebhookLive
                  ? 'Hệ thống đang chờ xác nhận chuyển khoản tự động (~5 giây)...'
                  : `Sau khi CK, nhắn Zalo ${cfg.supportZalo} kèm mã ${orderCode} để duyệt ngay.`}
              </div>
            ` : `
              <div style="padding:20px 16px;border-radius:14px;border:1.5px dashed var(--border-strong);background:var(--bg-subtle);text-align:center;width:100%">
                <div style="color:var(--indigo);margin-bottom:6px">${ICONS.chat}</div>
                <div style="font-weight:700;font-size:15px;margin-bottom:6px;color:var(--ink)">Kích hoạt nhanh qua Zalo Admin</div>
                <div style="font-size:12.5px;color:var(--muted);margin-bottom:10px;line-height:1.5">
                  Mã đơn: <strong class="mono" style="color:var(--indigo)">${orderCode}</strong><br>
                  Số tiền: <strong class="mono">${fmtVnd(finalAmount)}</strong> ${discountVnd > 0 ? `<del style="color:var(--muted)">${fmtVnd(baseAmount)}</del>` : ''}
                </div>
                <div style="display:flex;flex-direction:column;gap:7px">
                  <a class="btn btn-primary btn-sm" href="${esc(zaloHref)}" target="_blank" rel="noopener" style="justify-content:center">${ICONS.chat} Nhắn Zalo ${esc(cfg.supportZalo)} nhận QR</a>
                  <button class="btn btn-sm" id="pw-copy-order">${ICONS.copy} Sao chép nội dung đăng ký</button>
                  ${isAdmin ? `<button class="btn btn-sm btn-ocher" id="pw-admin-demo">${ICONS.shield} [Admin] Bật thử PRO trên máy</button>` : ''}
                </div>
              </div>
            `}
          </div>
        </div>
      </div>
    `;

    overlay.style.display = 'flex';
    overlay.onclick = (e) => { if (e.target === overlay) close(); };
    overlay.querySelector('#pw-close')?.addEventListener('click', close);

    overlay.querySelectorAll('[data-plan-id]').forEach(btn => {
      btn.addEventListener('click', async () => {
        selectedPlanId = btn.dataset.planId;
        orderCode = genOrderCode();
        if (appliedCoupon) {
          // Recalculate discount for the newly selected plan
          try {
            const r = await fetch('/api/coupon', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ code: appliedCoupon.code, planId: selectedPlanId })
            });
            const d = r.ok ? await r.json() : calcLocalCoupon(appliedCoupon.code, plansMap[selectedPlanId].priceVnd);
            appliedCoupon = d.valid ? d : null;
          } catch {
            const d = calcLocalCoupon(appliedCoupon.code, plansMap[selectedPlanId].priceVnd);
            appliedCoupon = d.valid ? d : null;
          }
        }
        const curFinal = Math.max(10000, plansMap[selectedPlanId].priceVnd - (appliedCoupon?.discountVnd || 0));
        registerPendingOrder(plansMap[selectedPlanId], curFinal);
        draw();
        if (!mustLoginFirst && accountNo) startPolling();
      });
    });

    overlay.querySelector('#pw-apply-coupon')?.addEventListener('click', async () => {
      const code = overlay.querySelector('#pw-coupon-inp')?.value.trim().toUpperCase();
      if (!code) { showToast('Vui lòng nhập mã giảm giá.'); return; }
      let res = null;
      try {
        const r = await fetch('/api/coupon', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ code, planId: selectedPlanId })
        });
        if (r.ok) res = await r.json();
      } catch {}
      if (!res) res = calcLocalCoupon(code, baseAmount);
      if (!res.valid) {
        showToast(res.error || 'Mã giảm giá không hợp lệ.');
        return;
      }
      appliedCoupon = res;
      orderCode = genOrderCode();
      trackEvent('coupon_applied', { code: res.code, plan: selectedPlanId, discountVnd: res.discountVnd });
      showToast(`Đã áp dụng ${res.code} (${res.label})!`);
      registerPendingOrder(plan, res.finalAmount);
      draw();
      if (!mustLoginFirst && accountNo) startPolling();
    });

    overlay.querySelector('#pw-clear-coupon')?.addEventListener('click', () => {
      appliedCoupon = null;
      orderCode = genOrderCode();
      draw();
    });

    overlay.querySelector('#pw-login-step')?.addEventListener('click', async () => {
      const ok = await signInWithGoogle();
      if (!ok) {
        close();
        openAuthModal({ onUpgrade: () => openUpgradeModal(reasonText, selectedPlanId) });
      }
    });

    overlay.querySelector('#pw-copy-order')?.addEventListener('click', () => {
      navigator.clipboard?.writeText(copySummary);
      showToast('Đã sao chép thông tin đăng ký — gửi qua Zalo để kích hoạt!');
    });

    overlay.querySelector('#pw-admin-demo')?.addEventListener('click', () => {
      if (!isOwnerAdmin(store.getState().userProfile, cfg)) return;
      store.setOwnerPreviewTier('pro');
      showToast('[Admin] Đã bật thử Gói PRO trên máy này.');
      close();
    });

    overlay.querySelectorAll('[data-copy]').forEach(btn => {
      btn.addEventListener('click', () => {
        navigator.clipboard?.writeText(btn.dataset.copy);
        showToast(`Đã sao chép: ${btn.dataset.copy}`);
      });
    });
  }

  // Register initial pending order if already logged in with VietQR active
  const initPlan = plansMap[selectedPlanId];
  if (store.getState().userProfile?.id && cfg.vietqr.accountNo) {
    registerPendingOrder(initPlan, initPlan.priceVnd);
    startPolling();
  }
  draw();
}
