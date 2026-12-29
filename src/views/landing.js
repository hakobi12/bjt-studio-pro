// Dedicated Commercial Sales Landing Page (Playable Demo + 3-Tier Plans + B2B Zalo + Trust Footer)
import { ICONS } from '../core/icons.js';
import { speakJapanese } from '../core/audioPlayer.js';
import { openUpgradeModal } from '../core/paywall.js';
import { openAuthModal, signInWithGoogle, DEFAULT_SUPPORT_ZALO, DEFAULT_SUPPORT_EMAIL } from '../core/auth.js';
import { store } from '../core/store.js';
import { renderRoadmapPreview, renderGallery, bindGallery, focusLandingSection } from './landingPreview.js';

const GUIDE_PATH = '/guide/cheat-sheet-keigo-bjt.html';
const GUIDE_PENDING = 'bjt_keigo_guide_pending_v1';

export function hasPendingGuide() {
  try { return localStorage.getItem(GUIDE_PENDING) === '1'; } catch { return false; }
}

function setPendingGuide(pending) {
  try {
    if (pending) localStorage.setItem(GUIDE_PENDING, '1');
    else localStorage.removeItem(GUIDE_PENDING);
  } catch {}
}

function bindGuide(container) {
  const actions = container.querySelector('#lp-guide-actions');
  const link = `<a class="btn btn-primary" href="${GUIDE_PATH}" target="_blank" rel="noopener">${ICONS.download} Mở bản in A4 / Lưu PDF</a>`;
  let signedIn;
  function update() {
    const next = Boolean(store.getState().userProfile?.id);
    if (signedIn === next) return;
    signedIn = next;
    actions.innerHTML = signedIn ? link : `<button class="btn btn-primary" type="button">${ICONS.user} Tiếp tục với Gmail để nhận PDF</button>`;
    const button = actions.querySelector('button');
    button?.addEventListener('click', async () => {
      button.disabled = true;
      setPendingGuide(true);
      if (await signInWithGoogle().catch(() => false)) return;
      setPendingGuide(false);
      if (button.isConnected) {
        actions.innerHTML = `<p role="status">Chưa thể kết nối Gmail. Bạn vẫn có thể mở bản in miễn phí.</p>${link}`;
        actions.querySelector('a').focus();
      }
    });
  }
  update();
  return update;
}

const faq = [
  ['Học phí trả một lần hay tự động gia hạn?', 'Bạn chuyển khoản một lần cho thời hạn đã chọn. Khi gói 30 ngày hoặc 6 tháng hết hạn, bạn có thể chủ động mua tiếp. Gói Trọn đời không có ngày hết hạn.'],
  ['Có dùng trên điện thoại và học offline được không?', 'Bạn có thể học trên trình duyệt điện thoại. Mở Phòng nghe khi có mạng và lưu trước bộ audio để nghe offline. Đăng nhập, đồng bộ tiến độ, thanh toán và AI Coach cần mạng.'],
  ['Khác gì so với mua sách giấy ôn thi BJT?', 'Bạn có thể thi thử bấm giờ, luyện nghe theo đoạn, xem giải thích tiếng Việt và ôn lại câu sai theo lịch.'],
  ['Thanh toán VietQR kích hoạt Pro mất bao lâu?', 'Pro mở tự động khi hệ thống nhận đúng số tiền và mã đơn. Nếu sau 5 phút chưa mở, gửi mã đơn và biên lai cho Zalo hỗ trợ.'],
  ['Mã KHAITRUONG giảm 20% dùng như thế nào?', 'Chọn gói, nhập KHAITRUONG rồi bấm áp dụng trước khi quét VietQR. Chuyển đúng số tiền đã giảm và giữ nguyên nội dung chuyển khoản.'],
  ['Bài Test đầu vào 20 phút đánh giá chính xác đến đâu?', 'Bài test dùng 20 câu để ước lượng điểm và tìm nhóm kỹ năng cần ôn trước. Kết quả mang tính định hướng. Điểm BJT chính thức do đơn vị tổ chức kỳ thi cấp.'],
  ['AI Sửa Email có giới hạn lượt hoặc cần nhập API key không?', 'Gói miễn phí có hai lượt dùng thử AI Coach. Gói Pro không có hạn mức lượt học và hệ thống có thể yêu cầu chờ nếu gửi quá nhanh. Bạn không cần nhập API key.'],
  ['Doanh nghiệp hoặc trung tâm đăng ký gói B2B thế nào?', 'Gửi số lượng học viên, mục tiêu và lịch đào tạo qua Zalo tư vấn hoặc email trong mục B2B.'],
  ['Khi cần hỗ trợ thì liên hệ ở đâu?', `Nhắn <a href="https://zalo.me/${DEFAULT_SUPPORT_ZALO}">Zalo ${DEFAULT_SUPPORT_ZALO}</a> hoặc gửi email tới <a href="mailto:${DEFAULT_SUPPORT_EMAIL}">${DEFAULT_SUPPORT_EMAIL}</a>.`]
];

function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

const DEMO_CARDS = [
  {
    scene: 'Chào cấp trên nội bộ buổi sáng',
    phrase: '部長、昨日も遅くまでご苦労様でした！',
    isOk: false,
    whyVi: 'Khi chào cấp trên, 「ご苦労様」 dễ tạo sắc thái từ trên nói xuống. 「お疲れ様でした」 phù hợp hơn.'
  },
  {
    scene: 'Trả lời khách khi nhận yêu cầu qua điện thoại',
    phrase: 'はい、かしこまりました。すぐに担当者へ申し伝えます。',
    isOk: true,
    whyVi: 'Chuẩn công sở J1! 「かしこまりました」 (vâng, tôi rõ) + 「申し伝える」 (truyền đạt lại nội bộ) cực kỳ lịch sự.'
  },
  {
    scene: 'Hỏi khách hàng đã xem tài liệu gửi chưa',
    phrase: '先ほどお送りした資料は、拝見いたしましたか？',
    isOk: false,
    whyVi: 'Sai chủ thể kính ngữ! 「拝見する」 là khiêm nhường ngữ (chỉ MÌNH xem). Phải hỏi 「ご覧いただけましたか」.'
  }
];

export function renderLanding(container, data, navigate, { section } = {}) {
  const audioCount = data?.manifest?.total_audio_tracks || 334;
  if (section === 'keigo-guide' && store.getState().userProfile?.id) setPendingGuide(false);
  let updateGuide;
  let demoIdx = 0;
  let demoPicked = null;
  const zaloHref = `https://zalo.me/${DEFAULT_SUPPORT_ZALO}`;

  function draw() {
    const dc = DEMO_CARDS[demoIdx];
    const isCorrect = demoPicked === dc.isOk;

    container.innerHTML = `
      <div class="lp-shell">
        <!-- Hero -->
        <section class="lp-hero">
          <span class="pill pill-indigo" style="margin-bottom:14px">${ICONS.sparkle} Nền tảng luyện thi BJT J1–J1+ thực chiến</span>
          <h1 class="lp-title">Làm chủ Tiếng Nhật Công sở &amp;<br>Chinh phục <span>BJT J1–J1+ (530–800đ)</span></h1>
          <p class="lp-sub">
            Biết mình đang ở đâu, luyện đúng kỹ năng còn yếu và làm quen nhịp thi CBT qua các tình huống tiếng Nhật công sở.
          </p>
          <div class="lp-cta-row">
            <button class="dash-hero-btn-primary lp-btn-lg" id="lp-test-btn">${ICONS.target} Làm Test Đầu Vào BJT (Miễn phí)</button>
            <button class="dash-hero-btn-ghost lp-btn-lg" id="lp-try-app">${ICONS.zap} Vào Học Thử Ngay</button>
            <button class="dash-hero-btn-ghost lp-btn-lg" id="lp-gmail-btn">Đăng nhập Gmail</button>
          </div>
          <div class="lp-stats-strip">
            <div><strong>631</strong><span>Câu hỏi chuẩn Việt hóa</span></div>
            <div><strong>${audioCount}</strong><span>Audio bản xứ</span></div>
            <div><strong>12</strong><span>Màn thực chiến</span></div>
            <div><strong>J1+</strong><span>AI Coach</span></div>
          </div>
        </section>

        ${renderRoadmapPreview(audioCount)}
        ${renderGallery(audioCount)}

        <!-- Embedded Playable 3-Card Keigo Demo (No Login Required!) -->
        <section class="lp-section">
          <div class="lp-sec-head">
            <span class="pill pill-matcha">CHƠI THỬ NGAY • KHÔNG CẦN ĐĂNG KÝ</span>
            <h2>Bạn có nhận ra bẫy Kính ngữ BJT trong 5 giây?</h2>
          </div>
          <div class="card" style="max-width:700px;margin:0 auto;padding:26px;width:100%">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;flex-wrap:wrap;gap:8px">
              <span class="pill pill-indigo mono">CÂU THỬ ${demoIdx + 1} / ${DEMO_CARDS.length}</span>
              <span style="font-size:13.5px;color:var(--muted)">Tình huống: <strong>${esc(dc.scene)}</strong></span>
            </div>
            <div class="mg-center-phrase" style="margin-bottom:16px">
              <div class="mg-phrase-quote jp-text" style="font-size:22px">${esc(dc.phrase)}</div>
              <button class="mg-tts-fab" id="lp-demo-tts">${ICONS.volume} Nghe giọng Nhật</button>
            </div>
            <div class="mg-split-actions">
              <button class="mg-choice-card is-ng" id="lp-demo-ng" ${demoPicked !== null ? 'disabled' : ''}>
                <span class="mg-choice-icon">${ICONS.x}</span>
                <span class="mg-choice-body"><strong>Thất lễ / Sai (NG)</strong><small>Chứa bẫy kính ngữ</small></span>
              </button>
              <button class="mg-choice-card is-ok" id="lp-demo-ok" ${demoPicked !== null ? 'disabled' : ''}>
                <span class="mg-choice-icon">${ICONS.check}</span>
                <span class="mg-choice-body"><strong>Chuẩn công sở (OK)</strong><small>Dùng chuẩn BJT</small></span>
              </button>
            </div>
            ${demoPicked !== null ? `
              <div class="mg-feedback-drawer ${isCorrect ? 'is-ok' : 'is-ng'}" style="margin-top:14px">
                <div style="flex:1">
                  <div class="mg-fb-title">${isCorrect ? `${ICONS.check} Chính xác!` : `${ICONS.x} Dính bẫy rồi!`}</div>
                  <div class="mg-fb-note">${esc(dc.whyVi)}</div>
                </div>
                <button class="btn btn-primary btn-sm" id="lp-demo-next">${demoIdx + 1 < DEMO_CARDS.length ? 'Câu thử tiếp →' : 'Chơi lại Demo'}</button>
              </div>
            ` : ''}
          </div>
        </section>

        <!-- 3 Executive Feature Pillars -->
        <section class="lp-section">
          <div class="lp-sec-head">
            <span class="pill">TẠI SAO NGƯỜI ĐI LÀM CHỌN BJT STUDIO PRO?</span>
            <h2>Học nhanh như chơi — chắc chắn như đi thi thật</h2>
          </div>
          <div class="grid-3">
            <div class="card"><div class="dash-bento-icon tone-indigo" style="margin-bottom:10px">${ICONS.target}</div><h3 style="margin:0 0 6px;font-size:16px">Test Đầu Vào 5 Kỹ Năng BJT</h3><p style="margin:0;font-size:13.5px;color:var(--muted)">Chẩn đoán chuẩn cả Nghe, Nghe-Đọc Biểu đồ, Kính ngữ, Điện thoại &amp; Đọc hiểu để định hướng lộ trình ôn tập.</p></div>
            <div class="card"><div class="dash-bento-icon tone-matcha" style="margin-bottom:10px">${ICONS.handshake}</div><h3 style="margin:0 0 6px;font-size:16px">7 Game Mô phỏng Độc quyền</h3><p style="margin:0;font-size:13.5px;color:var(--muted)">Đàm phán rẽ nhánh Tokyo, Nghe bấm Biểu đồ SVG Part 2, Luyện nói qua Mic &amp; Soi lỗi Email.</p></div>
            <div class="card"><div class="dash-bento-icon tone-ocher" style="margin-bottom:10px">${ICONS.sparkle}</div><h3 style="margin:0 0 6px;font-size:16px">AI Sửa Email &amp; Phỏng vấn J1+</h3><p style="margin:0;font-size:13.5px;color:var(--muted)">Dán email thật trước khi gửi khách Nhật — AI chấm điểm lịch sự và viết lại chuẩn thương mại.</p></div>
          </div>
        </section>

        <section class="lp-section" id="pricing" tabindex="-1" aria-labelledby="lp-pricing-title">
          <div class="lp-sec-head">
            <span class="pill pill-ocher">MÃ RA MẮT: KHAITRUONG (-20%) • KÍCH HOẠT TỰ ĐỘNG VIETQR</span>
            <h2 id="lp-pricing-title">Chọn gói phù hợp với lịch thi BJT của bạn</h2>
          </div>
          <div class="lp-pricing-grid">
            <div class="card lp-price-card">
              <div class="stat-label">Chạy nước rút trước kỳ thi</div>
              <h3 style="margin:4px 0;font-size:21px">Gói Cấp tốc 30 ngày</h3>
              <div class="lp-price-num">199.000đ<span> / 30 ngày</span></div>
              <ul class="pw-list" style="margin:16px 0">
                <li>${ICONS.check} <span>Mở khóa đủ <strong>12 Màn</strong> &amp; <strong>7 Game Pro</strong></span></li>
                <li>${ICONS.check} <span><strong>631 câu hỏi</strong> giải thích tiếng Việt 100%</span></li>
                <li>${ICONS.check} <span>Thi thử <strong>CBT 80 câu</strong> bấm giờ chuẩn</span></li>
                <li>${ICONS.check} <span>AI Sửa Email &amp; Phỏng vấn không giới hạn</span></li>
              </ul>
              <button class="btn" style="width:100%;margin-top:auto" data-lp-buy="pro_1m">Chọn gói Cấp tốc</button>
            </div>

            <div class="card lp-price-card is-featured">
              <span class="pill pill-indigo mono" style="position:absolute;top:-12px;right:20px;background:var(--surface);border-color:var(--indigo)">PHỔ BIẾN NHẤT</span>
              <div class="stat-label" style="color:var(--indigo)">Luyện toàn diện để đạt J1</div>
              <h3 style="margin:4px 0;font-size:21px">Gói Chuẩn J1</h3>
              <div class="lp-price-num">499.000đ<span> / 6 tháng (~83k/tháng)</span></div>
              <ul class="pw-list" style="margin:16px 0">
                <li>${ICONS.check} <span><strong>631 câu và ${audioCount} bài nghe</strong> suốt 6 tháng</span></li>
                <li>${ICONS.check} <span>Ôn câu sai theo SRS và thi thử <strong>CBT 3 chặng</strong></span></li>
                <li>${ICONS.check} <span><strong>AI Sửa Email công việc</strong> không giới hạn</span></li>
                <li>${ICONS.check} <span>Đồng bộ tiến độ Gmail Điện thoại ↔ Laptop</span></li>
              </ul>
              <button class="btn btn-primary" style="width:100%;padding:12px;margin-top:auto" data-lp-buy="pro_6m">${ICONS.crown} Chọn gói Chuẩn J1</button>
            </div>

            <div class="card lp-price-card">
              <div class="stat-label">Dùng lâu dài cho thi cử và công việc</div>
              <h3 style="margin:4px 0;font-size:21px">Gói J1+ Trọn đời</h3>
              <div class="lp-price-num">799.000đ<span> / trọn đời</span></div>
              <ul class="pw-list" style="margin:16px 0">
                <li>${ICONS.check} <span><strong>Mở vĩnh viễn</strong> toàn bộ quyền lợi Pro</span></li>
                <li>${ICONS.check} <span>Trợ lý <strong>AI Sửa Email gửi khách Nhật</strong></span></li>
                <li>${ICONS.check} <span>Cập nhật miễn phí đề thi &amp; tình huống mới</span></li>
                <li>${ICONS.check} <span>Hỗ trợ ưu tiên trực tiếp qua <strong>Zalo Admin</strong></span></li>
              </ul>
              <button class="btn" style="width:100%;margin-top:auto" data-lp-buy="pro_lifetime">Chọn gói Trọn đời</button>
            </div>
          </div>

          <!-- Dedicated B2B Team Banner -->
          <div class="card lp-b2b-banner">
            <div>
              <span class="pill pill-matcha" style="margin-bottom:6px">${ICONS.building} ĐÀO TẠO DOANH NGHIỆP (B2B)</span>
              <h3 style="margin:0 0 4px;font-size:18px">Gói Team IT / BrSE / Comtor (10–100+ nhân sự)</h3>
              <p style="margin:0;font-size:13.5px;color:var(--muted)">Chiết khấu 30–50%, xuất báo cáo tiến độ BJT theo phòng ban &amp; tùy biến tình huống họp/email nội bộ.</p>
            </div>
            <div style="display:flex;gap:8px;flex-wrap:wrap">
              <a class="btn btn-primary" href="${zaloHref}" target="_blank" rel="noopener">${ICONS.chat} Tư vấn Zalo ${DEFAULT_SUPPORT_ZALO}</a>
              <a class="btn" href="mailto:${DEFAULT_SUPPORT_EMAIL}?subject=Tu%20van%20goi%20B2B%20BJT%20Studio%20Pro">${ICONS.mail} Gửi Email</a>
            </div>
          </div>
        </section>

        <section class="card lp-guide" id="keigo-guide" tabindex="-1" aria-labelledby="lp-guide-title">
          <div>
            <h2 id="lp-guide-title">Bản đồ Kính ngữ BJT &amp; 30 bẫy hay sai nhất</h2>
            <p>Tặng miễn phí bản in A4 kèm 20 câu mở và kết email công sở Nhật.</p>
          </div>
          <div id="lp-guide-actions"></div>
        </section>

        <section class="lp-section" aria-labelledby="lp-faq-title">
          <div class="lp-sec-head"><h2 id="lp-faq-title">Câu hỏi thường gặp</h2></div>
          <div class="lp-faq">
            ${faq.map(([question, answer]) => `<details><summary>${question}${ICONS.chevron}</summary><p>${answer}</p></details>`).join('')}
          </div>
        </section>

        <!-- Commercial Trust Footer + Terms & Policy -->
        <footer class="lp-footer">
          <div class="lp-footer-row">
            <div>
              <strong>BJT Studio Pro</strong> — Luyện thi Tiếng Nhật Thương mại (J1–J1+)<br>
              <span>Hỗ trợ trực tiếp: Zalo <a href="${zaloHref}" target="_blank" rel="noopener" class="mono">${DEFAULT_SUPPORT_ZALO}</a> • Email: <a href="mailto:${DEFAULT_SUPPORT_EMAIL}">${DEFAULT_SUPPORT_EMAIL}</a></span>
            </div>
            <button class="btn btn-sm" id="lp-free-go">← Quay về Màn hình Học</button>
          </div>
          <nav class="lp-footer-guides" aria-label="Góc kiến thức BJT">
            <a href="/guide/thi-bjt-la-gi-lo-trinh-j1.html">Thi BJT là gì? Lộ trình J1</a>
            <a href="/guide/30-bay-kinh-ngu-bjt.html">30 bẫy Kính ngữ BJT</a>
            <a href="/guide/cau-truc-de-thi-bjt.html">Cấu trúc đề thi BJT</a>
            <a href="${GUIDE_PATH}">Bản in Kính ngữ A4</a>
          </nav>
          <details class="dash-details-drawer" style="margin-top:12px">
            <summary class="dash-details-summary" style="padding:10px 14px;font-size:12.5px">
              <span>Điều khoản sử dụng, Bảo mật &amp; Chính sách bảo hành tài khoản</span>
              <span class="dash-details-chev">${ICONS.chevron}</span>
            </summary>
            <div style="padding:12px 16px;font-size:12.5px;color:var(--ink-2);line-height:1.65;border-top:1px solid var(--border)">
              <p style="margin:0 0 6px"><strong>1. Kích hoạt &amp; Bảo hành:</strong> Gói Pro gắn liền với Gmail của học viên. Nếu có lỗi thanh toán hoặc chưa tự mở khóa sau 5 phút, liên hệ Zalo <strong>${DEFAULT_SUPPORT_ZALO}</strong> để được kích hoạt ngay lập tức.</p>
              <p style="margin:0 0 6px"><strong>2. Hoàn tiền:</strong> Hỗ trợ hoàn 100% trong vòng 72 giờ đầu nếu hệ thống phát sinh lỗi kỹ thuật nghiêm trọng không thể khắc phục cho học viên.</p>
              <p style="margin:0"><strong>3. Bảo mật &amp; Bản quyền:</strong> Tiến độ học được bảo mật theo tài khoản Google cá nhân (Row Level Security). Không chia sẻ hoặc kinh doanh lại tài khoản Pro cho nhiều người.</p>
            </div>
          </details>
        </footer>
      </div>
    `;

    updateGuide = bindGuide(container);
    bindGallery(container, audioCount);
    container.querySelector('#lp-test-btn')?.addEventListener('click', () => navigate?.('placement'));
    container.querySelector('#lp-try-app')?.addEventListener('click', () => navigate?.('dashboard'));
    container.querySelector('#lp-free-go')?.addEventListener('click', () => navigate?.('dashboard'));
    container.querySelector('#lp-gmail-btn')?.addEventListener('click', () => openAuthModal({ onUpgrade: () => openUpgradeModal(), onNavigate: navigate }));
    container.querySelector('#lp-demo-tts')?.addEventListener('click', () => speakJapanese(dc.phrase));
    container.querySelector('#lp-demo-ng')?.addEventListener('click', () => { demoPicked = false; draw(); });
    container.querySelector('#lp-demo-ok')?.addEventListener('click', () => { demoPicked = true; draw(); });
    container.querySelector('#lp-demo-next')?.addEventListener('click', () => { demoIdx = (demoIdx + 1) % DEMO_CARDS.length; demoPicked = null; draw(); });

    container.querySelectorAll('[data-lp-buy]').forEach(btn => {
      btn.addEventListener('click', () => openUpgradeModal('Chọn mã KHAITRUONG trong khung để giảm ngay 20%!', btn.dataset.lpBuy));
    });
  }

  draw();
  focusLandingSection(container, section);
  return store.subscribe(() => updateGuide());
}
