// Supabase Auth (Google Gmail OAuth + Magic Link) + Cloud Progress Sync + Admin Role Gate
import { ICONS } from './icons.js';
import { store, registerCloudSync, showToast } from './store.js';
import { initAnalytics, trackEvent } from './analytics.js';

const LOCAL_CFG_KEY = 'bjt_cloud_cfg_v1';
const DEFAULT_ADMIN_EMAILS = ['hanguyen1088@gmail.com'];
export const DEFAULT_SUPPORT_ZALO = '0916080070';
export const DEFAULT_SUPPORT_EMAIL = 'hanguyen1088@gmail.com';

let runtimeCfg = null;
let sbClient = null;
let navHandler = null;

function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

export function isLocalDev() {
  return typeof window !== 'undefined' && ['localhost', '127.0.0.1', ''].includes(window.location.hostname);
}

export function isOwnerAdmin(userProfile = null, cfg = null) {
  if (isLocalDev()) return true;
  const email = String(userProfile?.email || store.getState().userProfile?.email || '').trim().toLowerCase();
  if (!email) return false;
  const admins = (cfg?.adminEmails?.length ? cfg.adminEmails : DEFAULT_ADMIN_EMAILS).map(e => String(e).toLowerCase());
  return admins.includes(email);
}

export async function getCommercialConfig() {
  if (runtimeCfg) return runtimeCfg;
  let serverCfg = {};
  try {
    const r = await fetch('/api/config', { cache: 'no-store' });
    if (r.ok) serverCfg = await r.json();
  } catch {}
  let localCfg = {};
  try { localCfg = JSON.parse(localStorage.getItem(LOCAL_CFG_KEY) || '{}') || {}; } catch {}

  const price6m = Number(serverCfg.vietqr?.priceVnd || localCfg.priceVnd || 499000);
  runtimeCfg = {
    supabaseUrl: serverCfg.supabaseUrl || localCfg.supabaseUrl || '',
    supabaseAnonKey: serverCfg.supabaseAnonKey || localCfg.supabaseAnonKey || '',
    adminEmails: Array.isArray(serverCfg.adminEmails) && serverCfg.adminEmails.length ? serverCfg.adminEmails : DEFAULT_ADMIN_EMAILS,
    supportZalo: serverCfg.supportZalo || DEFAULT_SUPPORT_ZALO,
    supportEmail: serverCfg.supportEmail || DEFAULT_SUPPORT_EMAIL,
    gaMeasurementId: serverCfg.gaMeasurementId || '',
    fbPixelId: serverCfg.fbPixelId || '',
    plans: serverCfg.plans || {
      pro_1m: { id: 'pro_1m', label: 'Gói Cấp tốc 30 ngày', shortLabel: '1 Tháng', days: 30, priceVnd: 199000, note: '~199k/tháng' },
      pro_6m: { id: 'pro_6m', label: 'Gói Chuẩn J1', shortLabel: '6 Tháng', days: 180, priceVnd: price6m, note: `~${Math.round(price6m / 6000)}k/tháng`, featured: true },
      pro_lifetime: { id: 'pro_lifetime', label: 'Gói J1+ Trọn đời', shortLabel: 'Trọn đời', days: null, priceVnd: 799000, note: 'Thanh toán một lần' }
    },
    vietqr: {
      bankId: serverCfg.vietqr?.bankId || localCfg.bankId || 'MB',
      accountNo: serverCfg.vietqr?.accountNo || localCfg.accountNo || '',
      accountName: serverCfg.vietqr?.accountName || localCfg.accountName || 'BJT STUDIO PRO',
      priceVnd: price6m,
      planLabel: serverCfg.vietqr?.planLabel || 'Gói Pro 6 tháng (J1–J1+)'
    },
    aiLive: Boolean(serverCfg.aiLive),
    paymentWebhookLive: Boolean(serverCfg.paymentWebhookLive)
  };
  initAnalytics(runtimeCfg);
  return runtimeCfg;
}

export function saveLocalCloudConfig(partial) {
  let cur = {};
  try { cur = JSON.parse(localStorage.getItem(LOCAL_CFG_KEY) || '{}') || {}; } catch {}
  const next = { ...cur, ...partial };
  try { localStorage.setItem(LOCAL_CFG_KEY, JSON.stringify(next)); } catch {}
  runtimeCfg = null;
}

export async function getSupabaseClient() {
  if (sbClient) return sbClient;
  const cfg = await getCommercialConfig();
  if (!cfg.supabaseUrl || !cfg.supabaseAnonKey) return null;
  try {
    const mod = await import('https://esm.sh/@supabase/supabase-js@2');
    sbClient = mod.createClient(cfg.supabaseUrl, cfg.supabaseAnonKey);
    return sbClient;
  } catch {
    return null;
  }
}

export async function getAccessToken() {
  const sb = await getSupabaseClient();
  if (!sb) return '';
  try {
    const { data } = await sb.auth.getSession();
    return data?.session?.access_token || '';
  } catch {
    return '';
  }
}

async function syncFromCloud(sb, user) {
  if (!sb || !user) return;
  try {
    const [progRes, subRes] = await Promise.all([
      sb.from('user_progress').select('data').eq('user_id', user.id).maybeSingle(),
      sb.from('subscriptions').select('tier,expires_at').eq('user_id', user.id).maybeSingle()
    ]);
    if (progRes?.data?.data) {
      store.mergeCloudState(progRes.data.data);
    }
    const sub = subRes?.data;
    const isActivePaid = sub && (sub.tier === 'pro' || sub.tier === 'b2b') && (!sub.expires_at || new Date(sub.expires_at).getTime() > Date.now());
    store.setPlanTier(isActivePaid ? sub.tier : 'free');
  } catch {}
}

async function pushToCloud(st) {
  const sb = await getSupabaseClient();
  const userId = st.userProfile?.id;
  if (!sb || !userId) return;
  const payload = {
    xp: st.xp,
    dailyXpLog: st.dailyXpLog,
    dokkaiAnswers: st.dokkaiAnswers,
    mistakeBank: st.mistakeBank,
    bookmarks: st.bookmarks,
    questProgress: st.questProgress,
    minigameStats: st.minigameStats,
    activityLog: st.activityLog,
    pillarStats: st.pillarStats,
    examHistory: st.examHistory,
    placementResult: st.placementResult,
    targetScore: st.targetScore,
    examDate: st.examDate,
    palette: st.palette
  };
  await sb.from('user_progress').upsert({
    user_id: userId,
    data: payload,
    updated_at: new Date().toISOString()
  });
}

export async function initAuth(onAuthChanged, navigateFn = null) {
  navHandler = navigateFn;
  registerCloudSync(pushToCloud);
  const cfg = await getCommercialConfig();
  const sb = await getSupabaseClient();
  if (!sb) {
    // Non-admin production visitors can NEVER keep a spoofed preview flag
    store.setAdminSession(isOwnerAdmin(store.getState().userProfile, cfg));
    return;
  }
  try {
    const { data } = await sb.auth.getSession();
    const user = data?.session?.user;
    if (user) {
      const profile = {
        id: user.id,
        email: user.email,
        name: user.user_metadata?.full_name || user.user_metadata?.name || user.email?.split('@')[0] || 'Học viên',
        avatarUrl: user.user_metadata?.avatar_url || ''
      };
      store.setUserProfile(profile);
      store.setAdminSession(isOwnerAdmin(profile, cfg));
      await syncFromCloud(sb, user);
      onAuthChanged?.();
    } else {
      store.setAdminSession(isLocalDev());
    }
    sb.auth.onAuthStateChange(async (_evt, session) => {
      const u = session?.user;
      if (u) {
        const profile = {
          id: u.id,
          email: u.email,
          name: u.user_metadata?.full_name || u.user_metadata?.name || u.email?.split('@')[0] || 'Học viên',
          avatarUrl: u.user_metadata?.avatar_url || ''
        };
        store.setUserProfile(profile);
        store.setAdminSession(isOwnerAdmin(profile, cfg));
        if (window.location.search.includes('code=')) {
          window.history.replaceState({}, '', window.location.pathname + window.location.hash);
        }
        await syncFromCloud(sb, u);
        trackEvent('login_success', { method: 'google' });
        showToast(`Đã đăng nhập: ${u.email}`);
      } else {
        store.setUserProfile(null);
        store.setAdminSession(isLocalDev());
      }
      onAuthChanged?.();
    });
  } catch {}
}

export async function signInWithGoogle() {
  const sb = await getSupabaseClient();
  if (!sb) {
    showToast(`Đăng nhập Gmail đang bảo trì cấu hình — liên hệ Zalo ${DEFAULT_SUPPORT_ZALO}.`);
    return false;
  }
  trackEvent('login_attempt', { method: 'google' });
  const { error } = await sb.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo: window.location.origin }
  });
  if (error) {
    showToast(`Lỗi đăng nhập Gmail: ${error.message}`);
    return false;
  }
  return true;
}

export async function signOutAccount() {
  const sb = await getSupabaseClient();
  if (sb) { try { await sb.auth.signOut(); } catch {} }
  store.setUserProfile(null);
  store.setAdminSession(isLocalDev());
  showToast('Đã đăng xuất tài khoản.');
}

export async function openAuthModal({ onUpgrade, onNavigate } = {}) {
  const cfg = await getCommercialConfig();
  const st = store.getState();
  const user = st.userProfile;
  const isPro = store.isPro();
  const isAdmin = isOwnerAdmin(user, cfg);
  const cloudReady = Boolean(cfg.supabaseUrl && cfg.supabaseAnonKey);
  const go = onNavigate || navHandler;
  const zaloHref = `https://zalo.me/${encodeURIComponent(cfg.supportZalo)}`;

  let overlay = document.getElementById('auth-modal-overlay');
  if (!overlay) {
    overlay = document.createElement('div');
    overlay.id = 'auth-modal-overlay';
    overlay.className = 'modal-overlay';
    document.body.appendChild(overlay);
  }

  overlay.innerHTML = `
    <div class="modal-card" role="dialog" aria-modal="true" aria-label="Tài khoản và Đồng bộ Cloud">
      <div class="modal-head">
        <div>
          <h3 style="margin:0;font-size:18px;font-weight:700;color:var(--ink)">Tài khoản &amp; Đồng bộ Cloud</h3>
          <div style="font-size:13px;color:var(--muted)">Đăng nhập Gmail để lưu tiến độ xuyên Điện thoại ↔ Laptop</div>
        </div>
        <button class="btn btn-icon btn-sm" id="auth-close">${ICONS.x}</button>
      </div>

      ${user ? `
        <div class="card" style="background:var(--bg-subtle);display:flex;align-items:center;gap:12px;margin-bottom:14px;padding:14px">
          ${user.avatarUrl
            ? `<img src="${esc(user.avatarUrl)}" alt="" style="width:44px;height:44px;border-radius:50%;object-fit:cover">`
            : `<div class="phone-mini-avatar">${esc((user.name || 'U')[0].toUpperCase())}</div>`}
          <div style="flex:1;min-width:0">
            <div style="font-weight:700;color:var(--ink)">${esc(user.name)}</div>
            <div style="font-size:12.5px;color:var(--muted);overflow:hidden;text-overflow:ellipsis">${esc(user.email)}</div>
          </div>
          <span class="pill ${isPro ? 'pill-matcha' : ''}">${isPro ? (st.planTier === 'b2b' ? 'B2B' : 'PRO') : 'FREE'}</span>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:14px">
          <button class="btn btn-primary" id="auth-sync-now">${ICONS.refresh} Đồng bộ ngay</button>
          ${!isPro ? `<button class="btn btn-ocher" id="auth-open-pro">${ICONS.crown} Nâng cấp Pro</button>` : ''}
          <button class="btn" id="auth-signout">Đăng xuất</button>
        </div>
      ` : `
        <div style="display:flex;flex-direction:column;gap:10px;margin-bottom:14px">
          <button class="btn btn-primary" id="auth-google-btn" style="width:100%;padding:12px;font-size:14.5px;justify-content:center">
            <svg viewBox="0 0 24 24" width="18" height="18" style="flex-shrink:0"><path fill="currentColor" d="M21.35 11.1H12v3.2h5.35c-.23 1.4-1.65 4.1-5.35 4.1-3.22 0-5.85-2.66-5.85-5.95S8.78 6.5 12 6.5c1.83 0 3.06.78 3.76 1.45l2.56-2.47C16.68 3.96 14.55 3 12 3 7.03 3 3 7.03 3 12s4.03 9 9 9c5.19 0 8.64-3.65 8.64-8.79 0-.59-.06-1.04-.14-1.11z"/></svg>
            Tiếp tục với Gmail (Google)
          </button>
          <div style="font-size:12.5px;color:var(--muted);text-align:center">
            ${cloudReady
              ? 'Đăng nhập an toàn qua Google OAuth • Không lưu mật khẩu.'
              : 'Hệ thống đang chạy chế độ lưu tại máy. Liên hệ Zalo bên dưới nếu cần hỗ trợ tài khoản.'}
          </div>
          ${cloudReady ? `
            <div style="display:flex;gap:8px">
              <input type="email" id="auth-email-inp" class="search-input" placeholder="Hoặc nhập email nhận link đăng nhập..." style="flex:1">
              <button class="btn" id="auth-magic-btn">Gửi link</button>
            </div>
          ` : ''}
        </div>
      `}

      <!-- Direct Student Support Card (Always visible) -->
      <div class="card" style="padding:12px 14px;background:var(--bg-subtle);display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:${isAdmin ? '12px' : '0'}">
        <div style="font-size:12.5px;color:var(--ink-2)">
          <strong>Hỗ trợ học viên:</strong> Zalo <span class="mono">${esc(cfg.supportZalo)}</span>
        </div>
        <a class="btn btn-sm" href="${esc(zaloHref)}" target="_blank" rel="noopener">${ICONS.chat} Chat Zalo</a>
      </div>

      ${isAdmin ? `
        <!-- Strictly Admin-Only Controls (Hidden from all non-admin visitors) -->
        <div class="card" style="padding:14px;background:var(--indigo-soft);border-color:var(--indigo-border);margin-bottom:10px">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:10px">
            <strong class="pw-coupon-label" style="margin:0;color:var(--indigo)">${ICONS.shield} <span>Khu vực Admin (${esc(user?.email || 'localhost')})</span></strong>
            <span class="pill ${isPro ? 'pill-matcha' : 'pill-ocher'}">Xem: ${isPro ? 'PRO' : 'FREE'}</span>
          </div>
          <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:6px;margin-bottom:8px">
            <button class="btn btn-sm ${st.ownerPreviewTier === null ? 'btn-primary' : ''}" data-preview-tier="real">Mặc định</button>
            <button class="btn btn-sm ${st.ownerPreviewTier === 'free' ? 'btn-primary' : ''}" data-preview-tier="free">Xem FREE</button>
            <button class="btn btn-sm ${st.ownerPreviewTier === 'pro' ? 'btn-primary' : ''}" data-preview-tier="pro">Test PRO</button>
          </div>
          <button class="btn btn-sm btn-primary" id="auth-open-admin" style="width:100%;justify-content:center">${ICONS.chart} Mở Bảng Quản trị Admin (Doanh thu &amp; Coupon)</button>
        </div>

        <details class="dash-details-drawer">
          <summary class="dash-details-summary" style="padding:10px 14px;font-size:12.5px">
            <span>Cấu hình Supabase &amp; VietQR nhanh (Admin)</span>
            <span class="dash-details-chev">${ICONS.chevron}</span>
          </summary>
          <div style="padding:12px 14px;display:flex;flex-direction:column;gap:8px;border-top:1px solid var(--border)">
            <input id="cfg-sb-url" class="search-input" placeholder="SUPABASE_URL (https://xxx.supabase.co)" value="${esc(cfg.supabaseUrl)}">
            <input id="cfg-sb-key" class="search-input" placeholder="SUPABASE_ANON_KEY" value="${esc(cfg.supabaseAnonKey)}">
            <div style="display:grid;grid-template-columns:90px 1fr;gap:6px">
              <input id="cfg-bank-id" class="search-input" placeholder="MB / VCB" value="${esc(cfg.vietqr.bankId)}">
              <input id="cfg-bank-acc" class="search-input" placeholder="Số tài khoản VietQR" value="${esc(cfg.vietqr.accountNo)}">
            </div>
            <input id="cfg-bank-name" class="search-input" placeholder="Tên chủ tài khoản (KHÔNG DẤU)" value="${esc(cfg.vietqr.accountName)}">
            <button class="btn btn-primary btn-sm" id="cfg-save-btn">Lưu cấu hình Cloud &amp; VietQR</button>
          </div>
        </details>
      ` : ''}
    </div>
  `;

  overlay.style.display = 'flex';
  const close = () => { overlay.style.display = 'none'; };

  overlay.onclick = (e) => { if (e.target === overlay) close(); };
  overlay.querySelector('#auth-close')?.addEventListener('click', close);
  overlay.querySelector('#auth-google-btn')?.addEventListener('click', async () => { await signInWithGoogle(); });
  overlay.querySelector('#auth-magic-btn')?.addEventListener('click', async () => {
    const email = overlay.querySelector('#auth-email-inp')?.value.trim();
    if (!email) { showToast('Vui lòng nhập email.'); return; }
    const sb = await getSupabaseClient();
    if (!sb) { showToast('Chưa cấu hình Supabase URL / Anon Key.'); return; }
    const { error } = await sb.auth.signInWithOtp({ email, options: { emailRedirectTo: window.location.origin } });
    showToast(error ? `Lỗi gửi link: ${error.message}` : `Đã gửi link đăng nhập vào ${email}.`);
  });
  overlay.querySelector('#auth-signout')?.addEventListener('click', async () => { await signOutAccount(); close(); });
  overlay.querySelector('#auth-sync-now')?.addEventListener('click', async () => {
    await pushToCloud(store.getState());
    showToast('Đã đồng bộ tiến độ lên Cloud.');
  });
  overlay.querySelector('#auth-open-pro')?.addEventListener('click', () => { close(); onUpgrade?.(); });
  overlay.querySelector('#auth-open-admin')?.addEventListener('click', () => { close(); go?.('admin'); });

  overlay.querySelectorAll('[data-preview-tier]').forEach(btn => {
    btn.addEventListener('click', () => {
      const v = btn.dataset.previewTier;
      store.setOwnerPreviewTier(v === 'real' ? null : v);
      showToast(v === 'pro' ? 'Đã bật xem trước Gói PRO.' : v === 'free' ? 'Đã bật xem trước Gói FREE (kiểm tra khóa).' : 'Đã về quyền thực tế của tài khoản.');
      openAuthModal({ onUpgrade, onNavigate: go });
    });
  });

  overlay.querySelector('#cfg-save-btn')?.addEventListener('click', () => {
    saveLocalCloudConfig({
      supabaseUrl: overlay.querySelector('#cfg-sb-url').value.trim(),
      supabaseAnonKey: overlay.querySelector('#cfg-sb-key').value.trim(),
      bankId: overlay.querySelector('#cfg-bank-id').value.trim() || 'MB',
      accountNo: overlay.querySelector('#cfg-bank-acc').value.trim(),
      accountName: overlay.querySelector('#cfg-bank-name').value.trim() || 'BJT STUDIO PRO'
    });
    sbClient = null;
    showToast('Đã lưu cấu hình! Đăng nhập Gmail & VietQR đã sẵn sàng.');
    openAuthModal({ onUpgrade, onNavigate: go });
  });
}
