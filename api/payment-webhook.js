// Automated VietQR Webhook Receiver (SePay / Casso compatible) — v42 Multi-Plan & Coupon-Aware
// Marks matching order_code (e.g. BJTPRO123ABC) as paid, extends Pro/B2B subscription, and tracks coupon uses.

const PLAN_DAYS = {
  pro_1m: 30,
  pro_6m: 180,
  pro_12m: 365,
  b2b: 365
};

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  const secret = process.env.SEPAY_WEBHOOK_SECRET;
  const supabaseUrl = process.env.SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!secret || !supabaseUrl || !serviceKey) {
    res.status(503).json({ error: 'Webhook not configured yet. See SETUP_COMMERCIAL.md.' });
    return;
  }

  const authHeader = String(req.headers.authorization || req.headers['x-webhook-secret'] || '');
  if (!authHeader.includes(secret)) {
    res.status(401).json({ error: 'Unauthorized webhook signature' });
    return;
  }

  const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
  const content = String(body.content || body.description || body.data?.description || '').toUpperCase();
  const amount = Number(body.transferAmount || body.amount || body.data?.amount || 0);

  const match = content.match(/BJTPRO[A-Z0-9]{6}/);
  if (!match) {
    res.status(200).json({ ok: true, ignored: true, reason: 'No BJTPRO order code in transfer memo' });
    return;
  }

  const orderCode = match[0];

  try {
    const hdr = {
      apikey: serviceKey,
      'Content-Type': 'application/json',
      Prefer: 'return=representation'
    };
    if (!String(serviceKey).startsWith('sb_secret_')) {
      hdr.Authorization = `Bearer ${serviceKey}`;
    }

    const orderResp = await fetch(
      `${supabaseUrl}/rest/v1/payment_orders?order_code=eq.${encodeURIComponent(orderCode)}&select=*`,
      { headers: hdr }
    );
    const orders = await orderResp.json();
    const order = Array.isArray(orders) ? orders[0] : null;
    if (!order) {
      res.status(404).json({ error: 'Order not found', orderCode });
      return;
    }

    // Idempotency guard: never double-extend if bank webhook retries
    if (order.status === 'paid') {
      res.status(200).json({ ok: true, alreadyPaid: true, orderCode });
      return;
    }

    // Validate transferred amount against order's exact discounted amount_vnd
    const requiredAmount = Number(order.amount_vnd || process.env.PRO_PRICE_VND || 499000);
    if (amount < requiredAmount) {
      res.status(200).json({ ok: true, ignored: true, reason: `Amount ${amount} below required ${requiredAmount}` });
      return;
    }

    await fetch(`${supabaseUrl}/rest/v1/payment_orders?order_code=eq.${encodeURIComponent(orderCode)}`, {
      method: 'PATCH',
      headers: hdr,
      body: JSON.stringify({
        status: 'paid',
        gateway_ref: String(body.referenceCode || body.id || ''),
        paid_at: new Date().toISOString()
      })
    });

    // Activate or stack-extend subscription based on plan duration
    if (order.user_id) {
      const days = PLAN_DAYS[order.plan] || 180;
      let baseTime = Date.now();
      try {
        const subResp = await fetch(
          `${supabaseUrl}/rest/v1/subscriptions?user_id=eq.${encodeURIComponent(order.user_id)}&select=expires_at`,
          { headers: hdr }
        );
        const subs = await subResp.json();
        const curExp = subs?.[0]?.expires_at ? new Date(subs[0].expires_at).getTime() : 0;
        if (curExp > baseTime) baseTime = curExp;
      } catch {}

      const expiresAt = new Date(baseTime + days * 86400000).toISOString();
      await fetch(`${supabaseUrl}/rest/v1/subscriptions?on_conflict=user_id`, {
        method: 'POST',
        headers: { ...hdr, Prefer: 'resolution=merge-duplicates' },
        body: JSON.stringify({
          user_id: order.user_id,
          tier: order.plan === 'b2b' ? 'b2b' : 'pro',
          expires_at: expiresAt,
          last_order_code: orderCode,
          updated_at: new Date().toISOString()
        })
      });
    }

    // Increment coupon usage count for affiliate reconciliation
    if (order.coupon_code) {
      try {
        const cCode = String(order.coupon_code).toUpperCase();
        const cResp = await fetch(
          `${supabaseUrl}/rest/v1/coupons?code=eq.${encodeURIComponent(cCode)}&select=used_count`,
          { headers: hdr }
        );
        const cRows = await cResp.json();
        if (Array.isArray(cRows) && cRows[0]) {
          await fetch(`${supabaseUrl}/rest/v1/coupons?code=eq.${encodeURIComponent(cCode)}`, {
            method: 'PATCH',
            headers: hdr,
            body: JSON.stringify({ used_count: Number(cRows[0].used_count || 0) + 1 })
          });
        }
      } catch {}
    }

    res.status(200).json({ ok: true, activated: true, orderCode, plan: order.plan });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};
