// Lightweight Zero-Error Funnel Analytics (Optional GA4 + Meta Pixel via Vercel Env)
let initialized = false;

export function initAnalytics(cfg) {
  if (initialized || !cfg) return;
  initialized = true;

  if (cfg.gaMeasurementId && /^G-[A-Z0-9]+$/i.test(cfg.gaMeasurementId)) {
    const s = document.createElement('script');
    s.async = true;
    s.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(cfg.gaMeasurementId)}`;
    document.head.appendChild(s);
    window.dataLayer = window.dataLayer || [];
    window.gtag = function gtag() { window.dataLayer.push(arguments); };
    window.gtag('js', new Date());
    window.gtag('config', cfg.gaMeasurementId);
  }

  if (cfg.fbPixelId && /^\d+$/.test(String(cfg.fbPixelId))) {
    try {
      /* eslint-disable */
      !(function (f, b, e, v, n, t, s) {
        if (f.fbq) return; n = f.fbq = function () { n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments); };
        if (!f._fbq) f._fbq = n; n.push = n; n.loaded = !0; n.version = '2.0'; n.queue = [];
        t = b.createElement(e); t.async = !0; t.src = v; s = b.getElementsByTagName(e)[0]; s.parentNode.insertBefore(t, s);
      })(window, document, 'script', 'https://connect.facebook.net/en_US/fbevents.js');
      /* eslint-enable */
      window.fbq('init', String(cfg.fbPixelId));
      window.fbq('track', 'PageView');
    } catch {}
  }
}

export function trackEvent(eventName, params = {}) {
  try {
    if (typeof window.gtag === 'function') window.gtag('event', eventName, params);
    if (typeof window.fbq === 'function') window.fbq('trackCustom', eventName, params);
  } catch {}
}
