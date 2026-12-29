// Public runtime config endpoint (exposes ONLY safe public anon keys, plans & support contact)
const DEFAULT_ADMIN_EMAILS = ['hanguyen1088@gmail.com'];

module.exports = function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Content-Type', 'application/json; charset=utf-8');

  const envAdmins = String(process.env.ADMIN_EMAILS || '')
    .split(',')
    .map(s => s.trim().toLowerCase())
    .filter(Boolean);
  const adminEmails = envAdmins.length > 0 ? envAdmins : DEFAULT_ADMIN_EMAILS;

  const price6m = Number(process.env.PRO_PRICE_VND || 499000);
  const price1m = Number(process.env.PRO_PRICE_1M_VND || 199000);
  const priceLifetime = Number(process.env.PRO_PRICE_12M_VND || 799000);

  res.status(200).json({
    supabaseUrl: process.env.SUPABASE_URL || '',
    supabaseAnonKey: process.env.SUPABASE_ANON_KEY || '',
    adminEmails,
    supportZalo: process.env.SUPPORT_ZALO || '0916080070',
    supportEmail: process.env.SUPPORT_EMAIL || 'hanguyen1088@gmail.com',
    gaMeasurementId: process.env.GA_MEASUREMENT_ID || '',
    fbPixelId: process.env.FB_PIXEL_ID || '',
    plans: {
      pro_1m: { id: 'pro_1m', label: 'Gói Cấp tốc 30 ngày', shortLabel: '1 Tháng', days: 30, priceVnd: price1m, note: '~199k/tháng' },
      pro_6m: { id: 'pro_6m', label: 'Gói Chuẩn J1', shortLabel: '6 Tháng', days: 180, priceVnd: price6m, note: `~${Math.round(price6m / 6000)}k/tháng`, featured: true },
      pro_lifetime: { id: 'pro_lifetime', label: 'Gói J1+ Trọn đời', shortLabel: 'Trọn đời', days: null, priceVnd: priceLifetime, note: 'Thanh toán một lần' }
    },
    vietqr: {
      bankId: process.env.VIETQR_BANK_ID || 'MB',
      accountNo: process.env.VIETQR_ACCOUNT_NO || '',
      accountName: process.env.VIETQR_ACCOUNT_NAME || 'BJT STUDIO PRO',
      priceVnd: price6m,
      planLabel: 'Gói Pro 6 tháng (J1–J1+)'
    },
    aiLive: Boolean(process.env.GEMINI_API_KEY),
    paymentWebhookLive: Boolean(process.env.SEPAY_WEBHOOK_SECRET && process.env.SUPABASE_SERVICE_ROLE_KEY)
  });
};
