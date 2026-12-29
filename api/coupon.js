// Coupon & Affiliate Code Validator (Supabase public.coupons + built-in launch fallback)
const BUILTIN_COUPONS = {
  KHAITRUONG: { code: 'KHAITRUONG', discount_percent: 20, discount_vnd: 0, affiliate_name: 'Chiến dịch Ra mắt', active: true },
  SENPAI15: { code: 'SENPAI15', discount_percent: 15, discount_vnd: 0, affiliate_name: 'Cộng đồng BrSE / Senpai', active: true },
  BJT50K: { code: 'BJT50K', discount_percent: 0, discount_vnd: 50000, affiliate_name: 'Ưu đãi Thành viên mới', active: true }
};

function getPlanPrice(planId) {
  if (planId === 'pro_1m') return Number(process.env.PRO_PRICE_1M_VND || 199000);
  if (planId === 'pro_12m' || planId === 'pro_lifetime') return Number(process.env.PRO_PRICE_12M_VND || 799000);
  return Number(process.env.PRO_PRICE_VND || 499000);
}

function calcDiscount(coupon, baseAmount) {
  const pct = Number(coupon.discount_percent || 0);
  const flat = Number(coupon.discount_vnd || 0);
  const fromPct = pct > 0 ? Math.round((baseAmount * pct) / 100) : 0;
  const discountVnd = Math.min(baseAmount - 10000, Math.max(0, fromPct + flat));
  const finalAmount = Math.max(10000, baseAmount - discountVnd);
  const label = pct > 0 && flat > 0
    ? `Giảm ${pct}% + ${flat.toLocaleString('vi-VN')}đ`
    : pct > 0
      ? `Giảm ${pct}%`
      : `Giảm ${flat.toLocaleString('vi-VN')}đ`;
  return { discountVnd, finalAmount, label };
}

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Content-Type', 'application/json; charset=utf-8');

  const body = req.method === 'POST'
    ? (typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {}))
    : (req.query || {});

  const code = String(body.code || '').toUpperCase().trim().replace(/[^A-Z0-9_-]/g, '');
  const planId = ['pro_1m', 'pro_6m', 'pro_12m', 'pro_lifetime'].includes(body.planId) ? body.planId : 'pro_6m';
  const baseAmount = getPlanPrice(planId);

  if (!code) {
    res.status(400).json({ valid: false, error: 'Vui lòng nhập mã giảm giá.' });
    return;
  }

  let coupon = null;
  const supabaseUrl = process.env.SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (supabaseUrl && serviceKey) {
    try {
      const cHeaders = { apikey: serviceKey };
      if (!String(serviceKey).startsWith('sb_secret_')) {
        cHeaders.Authorization = `Bearer ${serviceKey}`;
      }
      const resp = await fetch(
        `${supabaseUrl}/rest/v1/coupons?code=eq.${encodeURIComponent(code)}&select=*`,
        { headers: cHeaders }
      );
      if (resp.ok) {
        const rows = await resp.json();
        if (Array.isArray(rows) && rows[0]) coupon = rows[0];
      }
    } catch {}
  }

  if (!coupon && BUILTIN_COUPONS[code]) {
    coupon = BUILTIN_COUPONS[code];
  }

  if (!coupon) {
    res.status(200).json({ valid: false, error: `Mã "${code}" không tồn tại.` });
    return;
  }
  if (!coupon.active) {
    res.status(200).json({ valid: false, error: `Mã "${code}" đã tạm ngưng sử dụng.` });
    return;
  }
  if (coupon.expires_at && new Date(coupon.expires_at).getTime() < Date.now()) {
    res.status(200).json({ valid: false, error: `Mã "${code}" đã hết hạn.` });
    return;
  }
  if (typeof coupon.max_uses === 'number' && typeof coupon.used_count === 'number' && coupon.used_count >= coupon.max_uses) {
    res.status(200).json({ valid: false, error: `Mã "${code}" đã hết lượt sử dụng.` });
    return;
  }

  const { discountVnd, finalAmount, label } = calcDiscount(coupon, baseAmount);
  res.status(200).json({
    valid: true,
    code: coupon.code,
    label,
    affiliateName: coupon.affiliate_name || '',
    planId,
    baseAmount,
    discountVnd,
    finalAmount
  });
};
