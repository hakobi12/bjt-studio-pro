// Owner Admin Console (Strictly restricted to hanguyen1088@gmail.com / localhost dev)
import { ICONS } from '../core/icons.js';
import { store, showToast } from '../core/store.js';
import { getAccessToken, getCommercialConfig, isOwnerAdmin, openAuthModal } from '../core/auth.js';

function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function fmtVnd(n) {
  return new Intl.NumberFormat('vi-VN').format(Number(n || 0)) + 'đ';
}

export async function renderAdmin(container, _data, navigate) {
  const cfg = await getCommercialConfig();
  const user = store.getState().userProfile;
  const allowed = isOwnerAdmin(user, cfg);

  if (!allowed) {
    container.innerHTML = `
      <div class="card" style="max-width:560px;margin:24px auto;padding:30px;text-align:center">
        <div style="color:var(--vermilion);margin-bottom:10px">${ICONS.lock}</div>
        <h2 style="margin:0 0 8px">Khu vực chỉ dành cho Quản trị viên</h2>
        <p style="color:var(--muted);font-size:14px;margin:0 0 18px">
          Vui lòng đăng nhập đúng Gmail Admin (<code>hanguyen1088@gmail.com</code>) để truy cập doanh thu, đơn hàng VietQR và mã giảm giá.
        </p>
        <div style="display:flex;gap:10px;justify-content:center">
          <button class="btn btn-primary" id="adm-login-btn">Đăng nhập Gmail</button>
          <button class="btn" id="adm-back-btn">Về trang Hôm nay</button>
        </div>
      </div>
    `;
    container.querySelector('#adm-login-btn')?.addEventListener('click', () => openAuthModal({ onNavigate: navigate }));
    container.querySelector('#adm-back-btn')?.addEventListener('click', () => navigate?.('dashboard'));
    return;
  }

  let overview = null;
  let apiError = '';

  async function loadOverview() {
    const token = await getAccessToken();
    if (!token) {
      apiError = 'Chưa có phiên đăng nhập Supabase — đang hiển thị bảng kiểm tra cấu hình cục bộ.';
      return;
    }
    try {
      const r = await fetch('/api/admin', {
        headers: { Authorization: `Bearer ${token}` },
        cache: 'no-store'
      });
      const d = await r.json();
      if (!r.ok) {
        apiError = d.error || `Lỗi API Admin (${r.status})`;
        return;
      }
      overview = d;
      apiError = '';
    } catch (e) {
      apiError = e.message;
    }
  }

  async function callAdminPost(payload) {
    const token = await getAccessToken();
    if (!token) {
      showToast('Hãy gắn Supabase & đăng nhập Gmail Admin trước khi lưu lên Cloud.');
      return null;
    }
    const r = await fetch('/api/admin', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify(payload)
    });
    const d = await r.json();
    if (!r.ok) {
      showToast(d.error || 'Thao tác thất bại.');
      return null;
    }
    return d;
  }

  await loadOverview();

  function draw() {
    const stats = overview?.stats || { totalRevenueVnd: 0, paidOrdersCount: 0, pendingOrdersCount: 0, activeProUsers: 0, totalUsers: 0 };
    const orders = overview?.orders || [];
    const coupons = overview?.coupons || [
      { code: 'KHAITRUONG', discount_percent: 20, discount_vnd: 0, affiliate_name: 'Chiến dịch Ra mắt', used_count: 0, max_uses: 500, active: true },
      { code: 'SENPAI15', discount_percent: 15, discount_vnd: 0, affiliate_name: 'Cộng đồng BrSE / Senpai', used_count: 0, max_uses: 1000, active: true },
      { code: 'BJT50K', discount_percent: 0, discount_vnd: 50000, affiliate_name: 'Ưu đãi Thành viên mới', used_count: 0, max_uses: 1000, active: true }
    ];

    container.innerHTML = `
      <div class="page-header">
        <div>
          <span class="pill pill-indigo" style="margin-bottom:6px">${ICONS.shield} QUẢN TRỊ THƯƠNG MẠI</span>
          <h1 class="page-title">Admin Console — BJT Studio Pro</h1>
          <p class="page-desc">Admin: <strong>${esc(user?.email || 'localhost')}</strong> • Zalo hỗ trợ khách: <strong class="mono">${esc(cfg.supportZalo)}</strong></p>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <button class="btn btn-sm" id="adm-refresh">${ICONS.refresh} Làm mới</button>
          <button class="btn btn-sm" id="adm-home">← Trang chủ</button>
        </div>
      </div>

      ${apiError ? `
        <div class="card" style="margin-bottom:16px;border-color:var(--ocher-border);background:var(--ocher-soft);font-size:13.5px">
          <strong>Trạng thái kết nối Cloud:</strong> ${esc(apiError)}
          <div style="margin-top:8px;display:flex;gap:8px;flex-wrap:wrap">
            <span class="pill ${cfg.supabaseUrl ? 'pill-matcha' : 'pill-vermilion'}">Supabase: ${cfg.supabaseUrl ? 'Đã gắn' : 'Chưa gắn'}</span>
            <span class="pill ${cfg.vietqr.accountNo ? 'pill-matcha' : 'pill-vermilion'}">VietQR TK: ${cfg.vietqr.accountNo ? esc(cfg.vietqr.accountNo) : 'Chưa gắn'}</span>
            <span class="pill ${cfg.paymentWebhookLive ? 'pill-matcha' : 'pill-ocher'}">SePay Webhook: ${cfg.paymentWebhookLive ? 'Live' : 'Chưa bật'}</span>
            <span class="pill ${cfg.aiLive ? 'pill-matcha' : 'pill-ocher'}">Gemini AI: ${cfg.aiLive ? 'Live' : 'Rule Engine 35 quy tắc'}</span>
          </div>
        </div>
      ` : ''}

      <!-- KPI Cards -->
      <div class="grid-4" style="margin-bottom:20px">
        <div class="stat-card">
          <div class="stat-label">Tổng doanh thu</div>
          <div class="stat-value">${fmtVnd(stats.totalRevenueVnd)}</div>
          <div class="stat-sub">${stats.paidOrdersCount} đơn đã thanh toán</div>
        </div>
        <div class="stat-card">
          <div class="stat-label">Đơn chờ duyệt</div>
          <div class="stat-value" style="color:var(--ocher)">${stats.pendingOrdersCount}</div>
          <div class="stat-sub">Quét VietQR chưa khớp</div>
        </div>
        <div class="stat-card">
          <div class="stat-label">Học viên Pro / B2B</div>
          <div class="stat-value" style="color:var(--matcha)">${stats.activeProUsers}</div>
          <div class="stat-sub">Đang còn hạn</div>
        </div>
        <div class="stat-card">
          <div class="stat-label">Tổng tài khoản Gmail</div>
          <div class="stat-value">${stats.totalUsers}</div>
          <div class="stat-sub">Đã đăng ký Supabase</div>
        </div>
      </div>

      <div class="grid-2" style="margin-bottom:20px">
        <!-- Manual Pro / B2B Grant -->
        <div class="card">
          <h3 style="margin:0 0 12px;font-size:16px">Cấp / Gia hạn Gói thủ công (3 giây)</h3>
          <div style="display:flex;flex-direction:column;gap:8px">
            <input id="adm-grant-email" class="search-input" type="email" placeholder="Email Gmail của học viên...">
            <div style="display:grid;grid-template-columns:1fr 120px;gap:8px">
              <select id="adm-grant-plan" class="search-input">
                <option value="pro_1m">Pro 1 Tháng (30 ngày)</option>
                <option value="pro_6m" selected>Pro 6 Tháng (180 ngày)</option>
                <option value="pro_lifetime">J1+ Trọn đời</option>
                <option value="pro_12m">VIP 1 Năm (365 ngày)</option>
                <option value="b2b">Doanh nghiệp B2B (365 ngày)</option>
                <option value="free">Hạ về FREE</option>
              </select>
              <button class="btn btn-primary" id="adm-grant-btn">Kích hoạt</button>
            </div>
            <div style="font-size:12px;color:var(--muted)">Học viên cần đăng nhập Gmail trên web tối thiểu 1 lần trước khi cấp tay.</div>
          </div>
        </div>

        <!-- Coupon & Affiliate Creator -->
        <div class="card">
          <h3 style="margin:0 0 12px;font-size:16px">Tạo / Cập nhật Mã giảm giá &amp; Affiliate</h3>
          <div style="display:flex;flex-direction:column;gap:8px">
            <div style="display:grid;grid-template-columns:1fr 90px 110px;gap:6px">
              <input id="adm-cp-code" class="search-input mono" placeholder="MÃ (VD: MINH20)" style="text-transform:uppercase;min-width:0">
              <input id="adm-cp-pct" class="search-input mono" type="number" min="0" max="90" placeholder="% giảm" style="min-width:0">
              <input id="adm-cp-vnd" class="search-input mono" type="number" min="0" step="1000" placeholder="VNĐ giảm" style="min-width:0">
            </div>
            <div style="display:grid;grid-template-columns:1fr 110px;gap:8px">
              <input id="adm-cp-aff" class="search-input" placeholder="Tên cộng tác viên / chiến dịch...">
              <button class="btn btn-primary" id="adm-cp-save">Lưu mã</button>
            </div>
          </div>
        </div>
      </div>

      <!-- Coupon List -->
      <div class="card" style="margin-bottom:20px">
        <h3 style="margin:0 0 12px;font-size:16px">Danh sách Mã giảm giá (${coupons.length})</h3>
        <div class="clean-table-wrap">
          <table class="clean-table">
            <thead>
              <tr><th>Mã</th><th>Ưu đãi</th><th>Nguồn / Affiliate</th><th>Đã dùng</th><th>Trạng thái</th></tr>
            </thead>
            <tbody>
              ${coupons.map(c => `
                <tr>
                  <td><strong class="mono">${esc(c.code)}</strong></td>
                  <td class="mono">${c.discount_percent ? `-${c.discount_percent}%` : ''}${c.discount_vnd ? ` -${fmtVnd(c.discount_vnd)}` : ''}</td>
                  <td>${esc(c.affiliate_name || '—')}</td>
                  <td class="mono">${c.used_count || 0} / ${c.max_uses || 1000}</td>
                  <td><span class="pill ${c.active ? 'pill-matcha' : 'pill-vermilion'}">${c.active ? 'Đang chạy' : 'Đã tắt'}</span></td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>

      <!-- Recent Orders -->
      <div class="card">
        <h3 style="margin:0 0 12px;font-size:16px">Đơn hàng VietQR gần đây (${orders.length})</h3>
        ${orders.length === 0
          ? `<div style="font-size:13.5px;color:var(--muted)">Chưa có đơn hàng nào trên Supabase.</div>`
          : `<div class="clean-table-wrap">
              <table class="clean-table">
                <thead>
                  <tr><th>Mã đơn</th><th>Gmail</th><th>Gói</th><th>Số tiền</th><th>Mã giảm</th><th>Trạng thái</th><th></th></tr>
                </thead>
                <tbody>
                  ${orders.map(o => `
                    <tr>
                      <td><strong class="mono">${esc(o.order_code)}</strong></td>
                      <td>${esc(o.email || '—')}</td>
                      <td>${esc(o.plan || 'pro_6m')}</td>
                      <td class="mono">${fmtVnd(o.amount_vnd)}</td>
                      <td class="mono">${esc(o.coupon_code || '—')}</td>
                      <td><span class="pill ${o.status === 'paid' ? 'pill-matcha' : 'pill-ocher'}">${o.status === 'paid' ? 'Đã TT' : 'Chờ CK'}</span></td>
                      <td>${o.status !== 'paid' ? `<button class="btn btn-sm btn-primary" data-adm-approve="${esc(o.order_code)}">Duyệt</button>` : ''}</td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            </div>`
        }
      </div>
    `;

    container.querySelector('#adm-home')?.addEventListener('click', () => navigate?.('dashboard'));
    container.querySelector('#adm-refresh')?.addEventListener('click', async () => { await loadOverview(); draw(); });

    container.querySelector('#adm-grant-btn')?.addEventListener('click', async () => {
      const email = container.querySelector('#adm-grant-email').value.trim();
      const plan = container.querySelector('#adm-grant-plan').value;
      const res = await callAdminPost({ action: 'grant_plan', email, plan });
      if (res) {
        showToast(`Đã cập nhật ${res.email} → ${res.tier.toUpperCase()}`);
        await loadOverview();
        draw();
      }
    });

    container.querySelector('#adm-cp-save')?.addEventListener('click', async () => {
      const code = container.querySelector('#adm-cp-code').value.trim().toUpperCase();
      const discount_percent = Number(container.querySelector('#adm-cp-pct').value || 0);
      const discount_vnd = Number(container.querySelector('#adm-cp-vnd').value || 0);
      const affiliate_name = container.querySelector('#adm-cp-aff').value.trim();
      const res = await callAdminPost({ action: 'upsert_coupon', code, discount_percent, discount_vnd, affiliate_name, active: true });
      if (res) {
        showToast(`Đã lưu mã giảm giá ${res.coupon?.code || code}`);
        await loadOverview();
        draw();
      }
    });

    container.querySelectorAll('[data-adm-approve]').forEach(btn => {
      btn.addEventListener('click', async () => {
        const res = await callAdminPost({ action: 'approve_order', orderCode: btn.dataset.admApprove });
        if (res) {
          showToast(`Đã duyệt đơn ${res.approved} và kích hoạt PRO!`);
          await loadOverview();
          draw();
        }
      });
    });
  }

  draw();
}
