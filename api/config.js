// Public runtime config endpoint (exposes ONLY safe public anon keys & VietQR bank display info)
module.exports = function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.status(200).json({
    supabaseUrl: process.env.SUPABASE_URL || '',
    supabaseAnonKey: process.env.SUPABASE_ANON_KEY || '',
    vietqr: {
      bankId: process.env.VIETQR_BANK_ID || 'MB',
      accountNo: process.env.VIETQR_ACCOUNT_NO || '',
      accountName: process.env.VIETQR_ACCOUNT_NAME || 'BJT STUDIO PRO',
      priceVnd: Number(process.env.PRO_PRICE_VND || 499000),
      planLabel: 'Gói Pro 6 tháng (J1–J1+)'
    },
    aiLive: Boolean(process.env.GEMINI_API_KEY),
    paymentWebhookLive: Boolean(process.env.SEPAY_WEBHOOK_SECRET && process.env.SUPABASE_SERVICE_ROLE_KEY)
  });
};
