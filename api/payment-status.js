// Polls payment order status for dynamic VietQR checkout auto-activation
module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  const orderCode = String(req.query?.orderCode || '').toUpperCase().trim();
  if (!/^BJTPRO[A-Z0-9]{6}$/.test(orderCode)) {
    res.status(400).json({ error: 'Invalid orderCode' });
    return;
  }

  const supabaseUrl = process.env.SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !serviceKey) {
    res.status(200).json({ status: 'pending', demo: true });
    return;
  }

  try {
    const pHeaders = { apikey: serviceKey };
    if (!String(serviceKey).startsWith('sb_secret_')) {
      pHeaders.Authorization = `Bearer ${serviceKey}`;
    }
    const resp = await fetch(
      `${supabaseUrl}/rest/v1/payment_orders?order_code=eq.${encodeURIComponent(orderCode)}&select=status,paid_at`,
      { headers: pHeaders }
    );
    const rows = await resp.json();
    const row = Array.isArray(rows) ? rows[0] : null;
    res.status(200).json({ status: row?.status || 'pending', paidAt: row?.paid_at || null });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};
