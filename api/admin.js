// Owner Admin Console API (Server-Verified via Supabase Auth JWT + ADMIN_EMAILS)
function makeServiceHeaders(serviceKey, extra = {}) {
  const headers = { apikey: serviceKey, ...extra };
  if (!String(serviceKey).startsWith('sb_secret_')) {
    headers.Authorization = `Bearer ${serviceKey}`;
  }
  return headers;
}

const DEFAULT_ADMIN_EMAILS = ['hanguyen1088@gmail.com'];
const PLAN_DAYS = { pro_1m: 30, pro_6m: 180, pro_12m: 365, b2b: 365 };

function getAdminEmails() {
  const envAdmins = String(process.env.ADMIN_EMAILS || '')
    .split(',')
    .map(s => s.trim().toLowerCase())
    .filter(Boolean);
  return envAdmins.length > 0 ? envAdmins : DEFAULT_ADMIN_EMAILS;
}

async function verifyAdminCaller(req, supabaseUrl, anonKey) {
  const auth = String(req.headers.authorization || '');
  const token = auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
  if (!token || !supabaseUrl || !anonKey) return null;
  try {
    const resp = await fetch(`${supabaseUrl}/auth/v1/user`, {
      headers: { apikey: anonKey, Authorization: `Bearer ${token}` }
    });
    if (!resp.ok) return null;
    const user = await resp.json();
    const email = String(user?.email || '').toLowerCase();
    if (!email || !getAdminEmails().includes(email)) return null;
    return user;
  } catch {
    return null;
  }
}

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Content-Type', 'application/json; charset=utf-8');

  const supabaseUrl = process.env.SUPABASE_URL;
  const anonKey = process.env.SUPABASE_ANON_KEY;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !serviceKey || !anonKey) {
    res.status(503).json({
      error: 'Chưa gắn biến môi trường Supabase trên Vercel (SUPABASE_URL, SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY).',
      configured: false
    });
    return;
  }

  const adminUser = await verifyAdminCaller(req, supabaseUrl, anonKey);
  if (!adminUser) {
    res.status(403).json({ error: 'Từ chối truy cập: Chỉ Gmail Admin mới được phép thực hiện thao tác này.' });
    return;
  }

  const hdr = makeServiceHeaders(serviceKey, {
    'Content-Type': 'application/json',
    Prefer: 'return=representation'
  });

  try {
    if (req.method === 'GET') {
      const [ordersR, subsR, profilesR, couponsR] = await Promise.all([
        fetch(`${supabaseUrl}/rest/v1/payment_orders?select=*&order=created_at.desc&limit=100`, { headers: hdr }),
        fetch(`${supabaseUrl}/rest/v1/subscriptions?select=*`, { headers: hdr }),
        fetch(`${supabaseUrl}/rest/v1/profiles?select=id,email,full_name,created_at&order=created_at.desc&limit=100`, { headers: hdr }),
        fetch(`${supabaseUrl}/rest/v1/coupons?select=*&order=created_at.desc`, { headers: hdr })
      ]);

      const orders = ordersR.ok ? await ordersR.json() : [];
      const subs = subsR.ok ? await subsR.json() : [];
      const profiles = profilesR.ok ? await profilesR.json() : [];
      const coupons = couponsR.ok ? await couponsR.json() : [];

      const paidOrders = orders.filter(o => o.status === 'paid');
      const totalRevenueVnd = paidOrders.reduce((s, o) => s + Number(o.amount_vnd || 0), 0);
      const now = Date.now();
      const activeProUsers = subs.filter(
        s => (s.tier === 'pro' || s.tier === 'b2b') && (!s.expires_at || new Date(s.expires_at).getTime() > now)
      ).length;

      res.status(200).json({
        ok: true,
        adminEmail: adminUser.email,
        stats: {
          totalRevenueVnd,
          paidOrdersCount: paidOrders.length,
          pendingOrdersCount: orders.filter(o => o.status === 'pending').length,
          activeProUsers,
          totalUsers: profiles.length
        },
        orders,
        coupons,
        profiles: profiles.slice(0, 30)
      });
      return;
    }

    if (req.method === 'POST') {
      const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
      const action = String(body.action || '');

      if (action === 'grant_plan') {
        const email = String(body.email || '').trim().toLowerCase();
        const plan = ['pro_1m', 'pro_6m', 'pro_12m', 'b2b', 'free'].includes(body.plan) ? body.plan : 'pro_6m';
        if (!email) { res.status(400).json({ error: 'Vui lòng nhập email học viên.' }); return; }

        const profResp = await fetch(
          `${supabaseUrl}/rest/v1/profiles?email=ilike.${encodeURIComponent(email)}&select=id,email`,
          { headers: hdr }
        );
        const profs = await profResp.json();
        const target = Array.isArray(profs) ? profs[0] : null;
        if (!target) {
          res.status(404).json({ error: `Chưa tìm thấy tài khoản "${email}". Hãy nhắc học viên đăng nhập Gmail trên web 1 lần trước.` });
          return;
        }

        const days = Number(body.days || PLAN_DAYS[plan] || 180);
        const tier = plan === 'free' ? 'free' : (plan === 'b2b' ? 'b2b' : 'pro');
        const expiresAt = tier === 'free' ? null : new Date(Date.now() + days * 86400000).toISOString();

        await fetch(`${supabaseUrl}/rest/v1/subscriptions?on_conflict=user_id`, {
          method: 'POST',
          headers: { ...hdr, Prefer: 'resolution=merge-duplicates' },
          body: JSON.stringify({
            user_id: target.id,
            tier,
            expires_at: expiresAt,
            last_order_code: `MANUAL_${Date.now().toString(36).toUpperCase()}`,
            updated_at: new Date().toISOString()
          })
        });

        res.status(200).json({ ok: true, email: target.email, tier, expiresAt });
        return;
      }

      if (action === 'upsert_coupon') {
        const code = String(body.code || '').toUpperCase().trim().replace(/[^A-Z0-9_-]/g, '');
        if (!code || code.length < 3) { res.status(400).json({ error: 'Mã giảm giá tối thiểu 3 ký tự.' }); return; }
        const payload = {
          code,
          discount_percent: Math.max(0, Math.min(90, Number(body.discount_percent || 0))),
          discount_vnd: Math.max(0, Number(body.discount_vnd || 0)),
          affiliate_name: String(body.affiliate_name || '').trim().slice(0, 80),
          max_uses: Math.max(1, Number(body.max_uses || 1000)),
          active: body.active !== false
        };
        const upResp = await fetch(`${supabaseUrl}/rest/v1/coupons`, {
          method: 'POST',
          headers: { ...hdr, Prefer: 'resolution=merge-duplicates,return=representation' },
          body: JSON.stringify(payload)
        });
        const rows = await upResp.json();
        res.status(200).json({ ok: true, coupon: rows?.[0] || payload });
        return;
      }

      if (action === 'approve_order') {
        const orderCode = String(body.orderCode || '').toUpperCase().trim();
        if (!orderCode) { res.status(400).json({ error: 'Thiếu mã đơn hàng.' }); return; }
        const oResp = await fetch(
          `${supabaseUrl}/rest/v1/payment_orders?order_code=eq.${encodeURIComponent(orderCode)}&select=*`,
          { headers: hdr }
        );
        const orders = await oResp.json();
        const order = Array.isArray(orders) ? orders[0] : null;
        if (!order) { res.status(404).json({ error: 'Không tìm thấy đơn hàng.' }); return; }

        await fetch(`${supabaseUrl}/rest/v1/payment_orders?order_code=eq.${encodeURIComponent(orderCode)}`, {
          method: 'PATCH',
          headers: hdr,
          body: JSON.stringify({ status: 'paid', gateway_ref: `ADMIN:${adminUser.email}`, paid_at: new Date().toISOString() })
        });
        if (order.user_id) {
          const days = PLAN_DAYS[order.plan] || 180;
          await fetch(`${supabaseUrl}/rest/v1/subscriptions?on_conflict=user_id`, {
            method: 'POST',
            headers: { ...hdr, Prefer: 'resolution=merge-duplicates' },
            body: JSON.stringify({
              user_id: order.user_id,
              tier: order.plan === 'b2b' ? 'b2b' : 'pro',
              expires_at: new Date(Date.now() + days * 86400000).toISOString(),
              last_order_code: orderCode,
              updated_at: new Date().toISOString()
            })
          });
        }
        res.status(200).json({ ok: true, approved: orderCode });
        return;
      }

      res.status(400).json({ error: 'Hành động không hợp lệ.' });
      return;
    }

    res.status(405).json({ error: 'Method not allowed' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};
