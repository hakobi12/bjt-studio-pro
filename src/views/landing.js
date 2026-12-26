// Dedicated Commercial Sales Landing Page (with Live Playable 3-Card Keigo Demo & 3-Tier Pricing)
import { ICONS } from '../core/icons.js';
import { speakJapanese } from '../core/audioPlayer.js';
import { openUpgradeModal } from '../core/paywall.js';
import { openAuthModal } from '../core/auth.js';

function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

const DEMO_CARDS = [
  {
    scene: 'Chào cấp trên nội bộ buổi sáng',
    phrase: '部長、昨日も遅くまでご苦労様でした！',
    isOk: false,
    whyVi: 'Sai bẫy kinh điển BJT! 「ご苦労様」 chỉ dùng từ sếp nói xuống nhân viên. Phải nói 「お疲れ様でした」.'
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
    whyVi: 'Sai chủ thể kính ngữ! 「拝見する」 là khiêm nhường ngữ (chỉ MÌNH xem). Phải hỏi 「ご覧いただけましたでしょうか」.'
  }
];

export function renderLanding(container, _data, navigate) {
  let demoIdx = 0;
  let demoPicked = null;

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
            Luyện ngắn 5–10 phút mỗi ngày với <strong>7 Game mô phỏng thực chiến</strong>, <strong>631 câu hỏi giải thích tiếng Việt 100%</strong>, <strong>334 audio bản xứ</strong> và <strong>AI Sửa Email chuẩn J1+</strong>.
          </p>
          <div class="lp-cta-row">
            <button class="btn btn-primary lp-btn-lg" id="lp-test-btn">${ICONS.target} Làm Bài Test Đầu Vào 10 Phút</button>
            <button class="btn lp-btn-lg" id="lp-try-app">${ICONS.zap} Vào Học Thử Miễn Phí</button>
            <button class="btn btn-ghost lp-btn-lg" id="lp-gmail-btn">Đăng nhập Gmail</button>
          </div>
          <div class="lp-stats-strip">
            <div><strong>631+</strong><span>Câu hỏi giải thích Tiếng Việt</span></div>
            <div><strong>334</strong><span>Audio hội thoại &amp; biểu đồ</span></div>
            <div><strong>7</strong><span>Game Mô phỏng &amp; Mic Pro</span></div>
            <div><strong>100%</strong><span>Đồng bộ Điện thoại ↔ Laptop</span></div>
          </div>
        </section>

        <!-- Embedded Playable 3-Card Keigo Demo (No Login Required!) -->
        <section class="lp-section">
          <div class="lp-sec-head">
            <span class="pill pill-matcha">CHƠI THỬ NGAY • KHÔNG CẦN ĐĂNG KÝ</span>
            <h2>Bạn có nhận ra bẫy Kính ngữ BJT trong 5 giây?</h2>
          </div>
          <div class="card" style="max-width:700px;margin:0 auto;padding:26px">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;flex-wrap:wrap;gap:8px">
              <span class="pill pill-indigo">Câu thử ${demoIdx + 1} / ${DEMO_CARDS.length}</span>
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

        <!-- 6 Executive Feature Pillars -->
        <section class="lp-section">
          <div class="lp-sec-head">
            <span class="pill">TẠI SAO NGƯỜI ĐI LÀM CHỌN BJT STUDIO PRO?</span>
            <h2>Học nhanh như chơi — chắc chắn như đi thi thật</h2>
          </div>
          <div class="grid-3">
            <div class="card"><div class="dash-bento-icon tone-indigo" style="margin-bottom:10px">${ICONS.target}</div><h3 style="margin:0 0 6px;font-size:16px">Test Đầu Vào &amp; Lộ trình 30 ngày</h3><p style="margin:0;font-size:14px;color:var(--muted)">Chẩn đoán chính xác band J3–J1+ sau 10 phút, vạch rõ kỹ năng yếu nhất cần vá trước.</p></div>
            <div class="card"><div class="dash-bento-icon tone-matcha" style="margin-bottom:10px">${ICONS.handshake}</div><h3 style="margin:0 0 6px;font-size:16px">7 Game Mô phỏng Độc quyền</h3><p style="margin:0;font-size:14px;color:var(--muted)">Đàm phán rẽ nhánh Tokyo, Nghe bấm Biểu đồ SVG Part 2, Luyện nói qua Mic &amp; Soi lỗi Email.</p></div>
            <div class="card"><div class="dash-bento-icon tone-ocher" style="margin-bottom:10px">${ICONS.sparkle}</div><h3 style="margin:0 0 6px;font-size:16px">AI Sửa Email &amp; Phỏng vấn J1+</h3><p style="margin:0;font-size:14px;color:var(--muted)">Dán email thật trước khi gửi khách Nhật — AI chấm điểm lịch sự và viết lại chuẩn thương mại.</p></div>
          </div>
        </section>

        <!-- 3-Tier Pricing Table -->
        <section class="lp-section">
          <div class="lp-sec-head">
            <span class="pill pill-ocher">BẢNG GIÁ MINH BẠCH • KÍCH HOẠT TỰ ĐỘNG VIETQR 5 GIÂY</span>
            <h2>Chọn gói phù hợp với mục tiêu BJT của bạn</h2>
          </div>
          <div class="lp-pricing-grid">
            <div class="card lp-price-card">
              <div class="stat-label">Khởi động</div>
              <h3 style="margin:4px 0;font-size:22px">Free</h3>
              <div class="lp-price-num">0đ<span> / mãi mãi</span></div>
              <ul class="pw-list" style="margin:16px 0">
                <li>${ICONS.check} <span>Test đầu vào 10 phút &amp; ước lượng điểm</span></li>
                <li>${ICONS.check} <span>Lộ trình Màn 1–3 &amp; 4 Mini-game cơ bản</span></li>
                <li>${ICONS.check} <span>Luyện đề ngắn 3–15 câu mỗi lượt</span></li>
                <li>${ICONS.check} <span>2 lượt dùng thử AI Sửa Email</span></li>
              </ul>
              <button class="btn" style="width:100%" id="lp-plan-free">Bắt đầu học miễn phí</button>
            </div>

            <div class="card lp-price-card is-featured">
              <span class="pill pill-indigo" style="position:absolute;top:-12px;right:20px;background:var(--surface);border-color:var(--indigo)">PHỔ BIẾN NHẤT</span>
              <div class="stat-label" style="color:var(--indigo)">Chinh phục J1–J1+</div>
              <h3 style="margin:4px 0;font-size:22px">Pro 6 Tháng</h3>
              <div class="lp-price-num">499.000đ<span> / 6 tháng (~83k/tháng)</span></div>
              <ul class="pw-list" style="margin:16px 0">
                <li>${ICONS.check} <span><strong>Đủ 12 Màn học</strong> &amp; <strong>7 Game Flagship Pro</strong></span></li>
                <li>${ICONS.check} <span><strong>631 câu hỏi</strong> giải thích tiếng Việt 100%</span></li>
                <li>${ICONS.check} <span><strong>AI Sửa Email &amp; Phỏng vấn không giới hạn</strong></span></li>
                <li>${ICONS.check} <span>Thi thử <strong>CBT 80 câu</strong> &amp; Đồng bộ Gmail</span></li>
              </ul>
              <button class="btn btn-primary" style="width:100%;padding:12px" id="lp-plan-pro">${ICONS.crown} Nâng cấp Pro (Quét VietQR)</button>
            </div>

            <div class="card lp-price-card">
              <div class="stat-label">Đào tạo BrSE / Nhân sự</div>
              <h3 style="margin:4px 0;font-size:22px">Doanh nghiệp (B2B)</h3>
              <div class="lp-price-num">Liên hệ<span> / gói 10+ học viên</span></div>
              <ul class="pw-list" style="margin:16px 0">
                <li>${ICONS.check} <span>Cấp tài khoản hàng loạt cho team IT/BrSE</span></li>
                <li>${ICONS.check} <span>Báo cáo tiến độ &amp; điểm BJT theo phòng ban</span></li>
                <li>${ICONS.check} <span>Tùy biến bộ tình huống Email / Họp riêng</span></li>
                <li>${ICONS.check} <span>Hóa đơn VAT &amp; hỗ trợ trực tiếp 1-1</span></li>
              </ul>
              <button class="btn" style="width:100%" id="lp-plan-b2b">Liên hệ tư vấn B2B</button>
            </div>
          </div>
        </section>
      </div>
    `;

    container.querySelector('#lp-test-btn')?.addEventListener('click', () => navigate?.('placement'));
    container.querySelector('#lp-try-app')?.addEventListener('click', () => navigate?.('dashboard'));
    container.querySelector('#lp-gmail-btn')?.addEventListener('click', () => openAuthModal({ onUpgrade: () => openUpgradeModal() }));
    container.querySelector('#lp-demo-tts')?.addEventListener('click', () => speakJapanese(dc.phrase));
    container.querySelector('#lp-demo-ng')?.addEventListener('click', () => { demoPicked = false; draw(); });
    container.querySelector('#lp-demo-ok')?.addEventListener('click', () => { demoPicked = true; draw(); });
    container.querySelector('#lp-demo-next')?.addEventListener('click', () => { demoIdx = (demoIdx + 1) % DEMO_CARDS.length; demoPicked = null; draw(); });
    container.querySelector('#lp-plan-free')?.addEventListener('click', () => navigate?.('dashboard'));
    container.querySelector('#lp-plan-pro')?.addEventListener('click', () => openUpgradeModal('Kích hoạt tự động trong 5 giây qua VietQR'));
    container.querySelector('#lp-plan-b2b')?.addEventListener('click', () => {
      alert('Gói Doanh nghiệp B2B (BrSE / Công ty Nhật):\nVui lòng liên hệ Zalo/Email quản trị viên để nhận báo giá chiết khấu 30–50% và tài khoản quản lý đội ngũ.');
    });
  }

  draw();
}
