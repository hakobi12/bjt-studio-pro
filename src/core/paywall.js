// Dynamic VietQR Automated Checkout & Clean Free/Pro Paywall Helper
import { ICONS } from './icons.js';
import { store, showToast } from './store.js';
import { getCommercialConfig, getSupabaseClient, openAuthModal } from './auth.js';

function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function genOrderCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let s = '';
  for (let i = 0; i < 6; i++) s += chars[Math.floor(Math.random() * chars.length)];
  return `BJTPRO${s}`;
}

export function requirePro(featureName = 'tính năng Pro') {
  if (store.isPro()) return true;
  openUpgradeModal(`Tính năng "${featureName}" nằm trong Gói Pro (J1–J1+). Nâng cấp để mở khóa toàn bộ!`);
  return false;
}

export async function openUpgradeModal(reasonText = '') {
  const cfg = await getCommercialConfig();
  const st = store.getState();
  const user = st.userProfile;
  const orderCode = genOrderCode();
  const { bankId, accountNo, accountName, priceVnd, planLabel } = cfg.vietqr;
  const fmtVnd = new Intl.NumberFormat('vi-VN').format(priceVnd) + 'đ';

  // Register pending order in Supabase if logged in & configured
  if (user?.id) {
    const sb = await getSupabaseClient();
    if (sb) {
      sb.from('payment_orders').insert({
        order_code: orderCode,
        user_id: user.id,
        email: user.email,
        plan: 'pro_6m',
        amount_vnd: priceVnd,
        status: 'pending'
      }).then(() => {}).catch(() => {});
    }
  }

  const qrUrl = accountNo
    ? `https://img.vietqr.io/image/${encodeURIComponent(bankId)}-${encodeURIComponent(accountNo)}-compact2.png?amount=${priceVnd}&addInfo=${encodeURIComponent(orderCode)}&accountName=${encodeURIComponent(accountName)}`
    : '';

  let overlay = document.getElementById('paywall-modal-overlay');
  if (!overlay) {
    overlay = document.createElement('div');
    overlay.id = 'paywall-modal-overlay';
    overlay.className = 'modal-overlay';
    document.body.appendChild(overlay);
  }

  let pollTimer = null;
  const stopPoll = () => { if (pollTimer) { clearInterval(pollTimer); pollTimer = null; } };

  overlay.innerHTML = `
    <div class="modal-card modal-wide" role="dialog" aria-modal="true" aria-label="Nâng cấp Gói Pro qua VietQR">
      <div class="modal-head">
        <div>
          <span class="pill pill-ocher" style="margin-bottom:6px">${ICONS.crown} NÂNG CẤP BJT STUDIO PRO</span>
          <h3 style="margin:0;font-size:20px;font-weight:800;color:var(--ink)">${esc(planLabel)} — ${fmtVnd}</h3>
          ${reasonText ? `<div style="font-size:13.5px;color:var(--muted);margin-top:4px">${esc(reasonText)}</div>` : ''}
        </div>
        <button class="btn btn-icon btn-sm" id="pw-close">${ICONS.x}</button>
      </div>

      <div class="pw-grid">
        <div class="pw-benefits">
          <div style="font-weight:700;font-size:14px;margin-bottom:10px;color:var(--ink)">Mở khóa trọn bộ quyền lợi VIP:</div>
          <ul class="pw-list">
            <li>${ICONS.check} <span>Mở khóa đủ <strong>12 Màn học thực chiến</strong> &amp; toàn bộ <strong>7 Game Mô phỏng Pro</strong></span></li>
            <li>${ICONS.check} <span><strong>631 câu hỏi</strong> kèm <strong>100% giải thích tiếng Việt</strong> gãy gọn</span></li>
            <li>${ICONS.check} <span>Không giới hạn <strong>AI Sửa Email &amp; Phỏng vấn Công sở J1+</strong></span></li>
            <li>${ICONS.check} <span>Thi thử <strong>CBT 80 câu / 120 phút</strong> chuẩn phòng thi thật</span></li>
            <li>${ICONS.check} <span>Đồng bộ tiến độ tự động qua <strong>Gmail</strong> trên mọi thiết bị</span></li>
          </ul>
          ${!user ? `
            <div style="margin-top:14px;padding:12px;border-radius:10px;background:var(--ocher-soft);border:1px solid var(--ocher-border);font-size:13px">
              <strong>Khuyến nghị:</strong> Đăng nhập Gmail trước khi thanh toán để hệ thống tự gắn gói Pro vào đúng tài khoản của bạn.
              <div style="margin-top:8px"><button class="btn btn-sm btn-primary" id="pw-login-first">Đăng nhập Gmail ngay</button></div>
            </div>
          ` : `
            <div style="margin-top:14px;padding:10px 12px;border-radius:10px;background:var(--matcha-soft);font-size:13px;color:var(--matcha);font-weight:600">
              Gói Pro sẽ tự kích hoạt cho: ${esc(user.email)}
            </div>
          `}
        </div>

        <div class="pw-qr-box">
          ${qrUrl ? `
            <img src="${esc(qrUrl)}" alt="Mã VietQR thanh toán" style="width:100%;max-width:230px;border-radius:12px;border:1px solid var(--border);background:#fff;padding:6px">
            <div class="pw-bank-info">
              <div><span>Ngân hàng:</span> <strong>${esc(bankId)}</strong></div>
              <div><span>Số TK:</span> <strong>${esc(accountNo)}</strong> <button class="btn btn-sm btn-ghost" data-copy="${esc(accountNo)}">${ICONS.copy}</button></div>
              <div><span>Chủ TK:</span> <strong>${esc(accountName)}</strong></div>
              <div><span>Số tiền:</span> <strong>${fmtVnd}</strong></div>
              <div><span>Nội dung CK:</span> <strong style="color:var(--indigo)">${orderCode}</strong> <button class="btn btn-sm btn-ghost" data-copy="${orderCode}">${ICONS.copy}</button></div>
            </div>
            <div id="pw-status" style="font-size:12.5px;color:var(--muted);margin-top:8px">Đang chờ xác nhận chuyển khoản tự động (5 giây sau khi CK)...</div>
          ` : `
            <div style="padding:20px;border-radius:12px;border:1.5px dashed var(--border-strong);background:var(--bg-subtle);text-align:center;width:100%">
              <div style="color:var(--indigo);margin-bottom:8px">${ICONS.crown}</div>
              <div style="font-weight:700;font-size:14.5px;margin-bottom:6px">Mã VietQR Sẵn sàng Kích hoạt</div>
              <div style="font-size:13px;color:var(--muted);margin-bottom:12px">
                Điền <code>VIETQR_ACCOUNT_NO</code> trên Vercel (hoặc trong Cài đặt Tài khoản) để tự động sinh QR ngân hàng thật.
              </div>
              <div style="font-size:13px;margin-bottom:12px">Mã đơn mẫu: <strong style="color:var(--indigo)">${orderCode}</strong> • <strong>${fmtVnd}</strong></div>
              <button class="btn btn-primary btn-sm" id="pw-demo-activate">Bật thử Gói PRO trên máy này</button>
            </div>
          `}
        </div>
      </div>
    </div>
  `;

  overlay.style.display = 'flex';
  const close = () => { stopPoll(); overlay.style.display = 'none'; };
  overlay.onclick = (e) => { if (e.target === overlay) close(); };
  overlay.querySelector('#pw-close')?.addEventListener('click', close);
  overlay.querySelector('#pw-login-first')?.addEventListener('click', () => { close(); openAuthModal({ onUpgrade: () => openUpgradeModal(reasonText) }); });
  overlay.querySelector('#pw-demo-activate')?.addEventListener('click', () => {
    store.setOwnerPreviewTier('pro');
    showToast('Đã bật thử Gói PRO! Toàn bộ 12 Màn, 7 Game & AI Coach đã mở khóa.');
    close();
  });
  overlay.querySelectorAll('[data-copy]').forEach(btn => {
    btn.addEventListener('click', () => {
      navigator.clipboard?.writeText(btn.dataset.copy);
      showToast(`Đã sao chép: ${btn.dataset.copy}`);
    });
  });

  if (qrUrl && cfg.paymentWebhookLive) {
    pollTimer = setInterval(async () => {
      try {
        const r = await fetch(`/api/payment-status?orderCode=${encodeURIComponent(orderCode)}`, { cache: 'no-store' });
        const d = await r.json();
        if (d.status === 'paid') {
          stopPoll();
          store.setPlanTier('pro');
          showToast('Thanh toán thành công! Tài khoản của bạn đã lên Gói PRO.');
          close();
        }
      } catch {}
    }, 4000);
  }
}
