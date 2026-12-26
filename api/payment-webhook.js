// Automated VietQR Webhook Receiver (SePay / Casso compatible)
// Marks matching order_code (e.g. BJTPRO123ABC) as paid and activates Pro tier for 6 months in Supabase.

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
  const minPrice = Number(process.env.PRO_PRICE_VND || 499000);

  const match = content.match(/BJTPRO[A-Z0-9]{6}/);
  if (!match) {
    res.status(200).json({ ok: true, ignored: true, reason: 'No BJTPRO order code in transfer memo' });
    return;
  }

  const orderCode = match[0];
  if (amount < minPrice) {
    res.status(200).json({ ok: true, ignored: true, reason: `Amount ${amount} below required ${minPrice}` });
    return;
  }

  try {
    const hdr = {
      apikey: serviceKey,
      Authorization: `Bearer ${serviceKey}`,
      'Content-Type': 'application/json',
      Prefer: 'return=representation'
    };

    const orderResp = await fetch(`${supabaseUrl}/rest/v1/payment_orders?order_code=eq.${encodeURIComponent(orderCode)}&select=*`, { headers: hdr });
    const orders = await orderResp.json();
    const order = Array.isArray(orders) ? orders[0] : null;
    if (!order) {
      res.status(404).json({ error: 'Order not found', orderCode });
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

    if (order.user_id) {
      const expiresAt = new Date(Date.now() + 180 * 86400000).toISOString(); // 6 months
      await fetch(`${supabaseUrl}/rest/v1/subscriptions`, {
        method: 'POST',
        headers: { ...hdr, Prefer: 'resolution=merge-duplicates' },
        body: JSON.stringify({
          user_id: order.user_id,
          tier: 'pro',
          expires_at: expiresAt,
          last_order_code: orderCode,
          updated_at: new Date().toISOString()
        })
      });
    }

    res.status(200).json({ ok: true, activated: true, orderCode });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};
