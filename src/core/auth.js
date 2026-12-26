// Supabase Auth (Google Gmail OAuth + Magic Link) + Cloud Progress Sync + Owner Preview Mode
import { ICONS } from './icons.js';
import { store, registerCloudSync, showToast } from './store.js';

const LOCAL_CFG_KEY = 'bjt_cloud_cfg_v1';
let runtimeCfg = null;
let sbClient = null;

function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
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

  runtimeCfg = {
    supabaseUrl: serverCfg.supabaseUrl || localCfg.supabaseUrl || '',
    supabaseAnonKey: serverCfg.supabaseAnonKey || localCfg.supabaseAnonKey || '',
    vietqr: {
      bankId: serverCfg.vietqr?.bankId || localCfg.bankId || 'MB',
      accountNo: serverCfg.vietqr?.accountNo || localCfg.accountNo || '',
      accountName: serverCfg.vietqr?.accountName || localCfg.accountName || 'BJT STUDIO PRO',
      priceVnd: Number(serverCfg.vietqr?.priceVnd || localCfg.priceVnd || 499000),
      planLabel: serverCfg.vietqr?.planLabel || 'Gói Pro 6 tháng (J1–J1+)'
    },
    aiLive: Boolean(serverCfg.aiLive),
    paymentWebhookLive: Boolean(serverCfg.paymentWebhookLive)
  };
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
    const isActivePro = sub && (sub.tier === 'pro' || sub.tier === 'b2b') && (!sub.expires_at || new Date(sub.expires_at).getTime() > Date.now());
    store.setPlanTier(isActivePro ? 'pro' : 'free');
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

export async function initAuth(onAuthChanged) {
  registerCloudSync(pushToCloud);
  const sb = await getSupabaseClient();
  if (!sb) return;
  try {
    const { data } = await sb.auth.getSession();
    const user = data?.session?.user;
    if (user) {
      store.setUserProfile({
        id: user.id,
        email: user.email,
        name: user.user_metadata?.full_name || user.user_metadata?.name || user.email?.split('@')[0] || 'Học viên',
        avatarUrl: user.user_metadata?.avatar_url || ''
      });
      await syncFromCloud(sb, user);
    }
    sb.auth.onAuthStateChange(async (_evt, session) => {
      const u = session?.user;
      if (u) {
        store.setUserProfile({
          id: u.id,
          email: u.email,
          name: u.user_metadata?.full_name || u.user_metadata?.name || u.email?.split('@')[0] || 'Học viên',
          avatarUrl: u.user_metadata?.avatar_url || ''
        });
        await syncFromCloud(sb, u);
        showToast(`Đã đăng nhập: ${u.email}`);
      } else {
        store.setUserProfile(null);
      }
      onAuthChanged?.();
    });
  } catch {}
}

export async function signInWithGoogle() {
  const sb = await getSupabaseClient();
  if (!sb) {
    showToast('Chưa gắn khóa Supabase — mở phần "Cấu hình Cloud" bên dưới hoặc xem SETUP_COMMERCIAL.md.');
    return false;
  }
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
  showToast('Đã đăng xuất tài khoản.');
}

export async function openAuthModal({ onUpgrade } = {}) {
  const cfg = await getCommercialConfig();
  const st = store.getState();
  const user = st.userProfile;
  const isPro = store.isPro();
  const cloudReady = Boolean(cfg.supabaseUrl && cfg.supabaseAnonKey);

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
          <h3 style="margin:0;font-size:18px;font-weight:800;color:var(--ink)">Tài khoản &amp; Đồng bộ Cloud</h3>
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
            <div style="font-size:13px;color:var(--muted);overflow:hidden;text-overflow:ellipsis">${esc(user.email)}</div>
          </div>
          <span class="pill ${isPro ? 'pill-matcha' : ''}">${isPro ? 'PRO' : 'FREE'}</span>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:16px">
          <button class="btn btn-primary" id="auth-sync-now">${ICONS.refresh} Đồng bộ ngay</button>
          ${!isPro ? `<button class="btn btn-ocher" id="auth-open-pro">${ICONS.crown} Nâng cấp Pro</button>` : ''}
          <button class="btn" id="auth-signout">Đăng xuất</button>
        </div>
      ` : `
        <div style="display:flex;flex-direction:column;gap:10px;margin-bottom:16px">
          <button class="btn btn-primary" id="auth-google-btn" style="width:100%;padding:12px;font-size:15px;justify-content:center">
            <svg viewBox="0 0 24 24" width="18" height="18" style="flex-shrink:0"><path fill="currentColor" d="M21.35 11.1H12v3.2h5.35c-.23 1.4-1.65 4.1-5.35 4.1-3.22 0-5.85-2.66-5.85-5.95S8.78 6.5 12 6.5c1.83 0 3.06.78 3.76 1.45l2.56-2.47C16.68 3.96 14.55 3 12 3 7.03 3 3 7.03 3 12s4.03 9 9 9c5.19 0 8.64-3.65 8.64-8.79 0-.59-.06-1.04-.14-1.11z"/></svg>
            Tiếp tục với Gmail (Google)
          </button>
          <div style="font-size:12.5px;color:var(--muted);text-align:center">
            ${cloudReady
              ? 'Supabase Auth đã sẵn sàng • Đăng nhập an toàn qua Google OAuth.'
              : 'Chưa gắn biến môi trường Supabase trên Vercel — anh có thể dán nhanh ở mục Cấu hình bên dưới.'}
          </div>
          <div style="display:flex;gap:8px">
            <input type="email" id="auth-email-inp" class="search-input" placeholder="Hoặc nhập email nhận link đăng nhập..." style="flex:1">
            <button class="btn" id="auth-magic-btn">Gửi link</button>
          </div>
        </div>
      `}

      <!-- Owner Preview Switcher: Test Free Gating vs Pro Experience Instantly -->
      <div class="card" style="padding:14px;background:var(--bg-subtle);margin-bottom:12px">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:8px">
          <strong style="font-size:13px;color:var(--ink)">Chế độ Xem trước Gói (Dành cho Quản trị / Test)</strong>
          <span class="pill ${isPro ? 'pill-matcha' : 'pill-ocher'}">Đang xem: ${isPro ? 'PRO' : 'FREE'}</span>
        </div>
        <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:6px">
          <button class="btn btn-sm ${st.ownerPreviewTier === null ? 'btn-primary' : ''}" data-preview-tier="real">Mặc định</button>
          <button class="btn btn-sm ${st.ownerPreviewTier === 'free' ? 'btn-primary' : ''}" data-preview-tier="free">Xem như FREE</button>
          <button class="btn btn-sm ${st.ownerPreviewTier === 'pro' ? 'btn-primary' : ''}" data-preview-tier="pro">Mở khóa PRO</button>
        </div>
      </div>

      <details class="dash-details-drawer">
        <summary class="dash-details-summary" style="padding:10px 14px;font-size:13px">
          <span>Cấu hình Supabase &amp; VietQR (tùy chọn tại trình duyệt)</span>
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

  overlay.querySelectorAll('[data-preview-tier]').forEach(btn => {
    btn.addEventListener('click', () => {
      const v = btn.dataset.previewTier;
      store.setOwnerPreviewTier(v === 'real' ? null : v);
      showToast(v === 'pro' ? 'Đã bật xem trước Gói PRO.' : v === 'free' ? 'Đã bật xem trước Gói FREE (kiểm tra khóa).' : 'Đã về quyền thực tế của tài khoản.');
      openAuthModal({ onUpgrade });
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
    openAuthModal({ onUpgrade });
  });
}
