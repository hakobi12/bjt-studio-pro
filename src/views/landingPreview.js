import { ICONS } from '../core/icons.js';

const roadmap = [
  ['target', 'Test đầu vào 20 phút', 'Ước lượng điểm và tìm điểm yếu trong 5 nhóm kỹ năng.'],
  ['keigo', 'Nền tảng Kính ngữ & Công sở', '12 màn luyện phản xạ qua tình huống công sở.'],
  ['book', 'Kho 631 câu & {audio} bài nghe', 'Đọc hiểu, Shadowing và ôn câu sai theo lịch SRS.'],
  ['exam', 'Thi thử CBT 3 chặng & AI Coach', 'Luyện đề bấm giờ hướng tới mục tiêu 530–800 điểm.']
];

export function renderRoadmapPreview(audioCount) {
  return `
    <section class="lp-section" aria-labelledby="lp-roadmap-title">
      <div class="lp-sec-head"><h2 id="lp-roadmap-title">Lộ trình J3 → J1+</h2></div>
      <ol class="lp-roadmap">
        ${roadmap.map(([icon, title, description], index) => `
          <li>
            <span class="lp-road-node" aria-hidden="true">${ICONS[icon]}</span>
            ${index < roadmap.length - 1 ? `<svg class="lp-road-connector" viewBox="0 0 100 24" preserveAspectRatio="none" fill="none" stroke="currentColor" stroke-width="1.75" aria-hidden="true"><path class="road-horizontal" vector-effect="non-scaling-stroke" d="M0 12H100"/><path class="road-vertical" vector-effect="non-scaling-stroke" d="M50 0V24"/></svg>` : ''}
            <h3>${title.replace('{audio}', audioCount).replaceAll('&', '&amp;')}</h3>
            <p>${description}</p>
          </li>`).join('')}
      </ol>
    </section>`;
}

function previews(audioCount) {
  return [
    ['exam', 'Phòng thi CBT 3 chặng', `
      <div class="lp-preview-toolbar"><span lang="ja">聴解 / 聴読解 / <strong>読解</strong></span><b class="mono">23:48</b></div>
      <p lang="ja">会議の日程について、正しいものはどれですか。</p>
      <div class="lp-preview-line is-picked" lang="ja">A　金曜日の午後に変更する。</div>
      <div class="lp-preview-line" lang="ja"><s>B　木曜日の午前に変更する。</s></div>
      <div class="lp-preview-toolbar"><span>${ICONS.flag} Gắn cờ (F)</span><span>${ICONS.x} Gạch loại đáp án</span></div>`],
    ['keigo', 'Nhập vai Kính ngữ công sở', `
      <div class="lp-preview-toolbar"><span>Đối đáp nhanh</span><b class="mono">02 / 08</b></div>
      <p lang="ja">先方「田中部長はいらっしゃいますか。」</p>
      <div class="lp-preview-line is-picked" lang="ja">田中はただいま席を外しております。</div>
      <div class="lp-preview-line">${ICONS.check} Dùng họ trần khi nói với khách về cấp trên công ty mình.</div>`],
    ['audio', `Phòng nghe Shadowing · ${audioCount} bài`, `
      <div class="lp-preview-toolbar"><span>${ICONS.volume} Hội thoại thương mại</span><b class="mono">0:18 / 0:48</b></div>
      <div class="progress-bar"><div class="progress-fill"></div></div>
      <div class="lp-preview-toolbar"><span>Ẩn · <strong>Từ khóa</strong> · Đầy đủ</span><span class="mono">0,85× · Lặp A–B</span></div>
      <div class="lp-preview-line" lang="ja">資料 … ご確認 … 金曜日まで</div>`],
    ['mail', 'AI Sửa Email J1+', `
      <div class="lp-preview-toolbar"><span>${ICONS.sparkle} Chấm mức lịch sự</span><b class="mono">78 / 100</b></div>
      <div class="lp-preview-line" lang="ja">金曜日までに返事をください。</div>
      <p><strong>Gợi ý viết lại</strong></p>
      <div class="lp-preview-line is-picked" lang="ja">恐れ入りますが、金曜日までにご返信いただけますと幸いです。</div>`]
  ];
}

export function renderGallery(audioCount) {
  return `
    <section class="lp-section" aria-labelledby="lp-gallery-title">
      <div class="lp-sec-head"><h2 id="lp-gallery-title">Xem trước 4 màn hình thực tế</h2></div>
      <div class="lp-gallery">
        ${previews(audioCount).map(([icon, title, screen], index) => `
          <div class="card lp-gallery-card">
            <h3>${ICONS[icon]} ${title}</h3>
            <div class="lp-preview-screen" aria-hidden="true">${screen}</div>
            <button class="btn btn-sm" data-preview="${index}" aria-label="Phóng to: ${title}" aria-haspopup="dialog">${ICONS.search} Phóng to</button>
          </div>`).join('')}
      </div>
    </section>
    <dialog class="lp-lightbox" aria-labelledby="lp-lightbox-title">
      <div class="lp-preview-toolbar">
        <h2 id="lp-lightbox-title" aria-live="polite"></h2>
        <button class="btn btn-sm conversion-close" data-gallery-close aria-label="Đóng xem trước" autofocus>${ICONS.x}</button>
      </div>
      <div class="lp-preview-screen" data-gallery-screen></div>
      <div class="lp-preview-toolbar lp-lightbox-actions">
        <div class="conversion-actions">
          <button class="btn btn-sm" data-gallery-step="-1">${ICONS.arrowLeft} Trước</button>
          <button class="btn btn-sm" data-gallery-step="1">Tiếp ${ICONS.chevron}</button>
        </div>
        <button class="btn btn-primary btn-sm" data-gallery-pricing>Xem bảng giá</button>
      </div>
    </dialog>`;
}

export function focusLandingSection(container, section) {
  if (section !== 'pricing' && section !== 'keigo-guide') return;
  const target = container.querySelector(`#${section}`);
  target?.focus({ preventScroll: true });
  target?.scrollIntoView({ block: 'start' });
}

export function bindGallery(container, audioCount) {
  const items = previews(audioCount);
  const dialog = container.querySelector('.lp-lightbox');
  const title = dialog.querySelector('#lp-lightbox-title');
  const screen = dialog.querySelector('[data-gallery-screen]');
  let index = 0;
  let trigger = null;

  function show(next) {
    index = (next + items.length) % items.length;
    const [, name, markup] = items[index];
    title.textContent = name;
    screen.innerHTML = markup;
  }

  container.querySelectorAll('.lp-gallery-card').forEach(card => {
    const button = card.querySelector('[data-preview]');
    card.addEventListener('click', () => {
      trigger = button;
      show(Number(button.dataset.preview));
      dialog.showModal();
    });
  });
  dialog.querySelector('[data-gallery-close]').addEventListener('click', () => dialog.close());
  dialog.querySelectorAll('[data-gallery-step]').forEach(button => {
    button.addEventListener('click', () => show(index + Number(button.dataset.galleryStep)));
  });
  dialog.addEventListener('keydown', event => {
    if (!['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
    event.preventDefault();
    show(index + (event.key === 'ArrowLeft' ? -1 : 1));
  });
  dialog.addEventListener('close', () => {
    if (dialog.returnValue === 'pricing') focusLandingSection(container, 'pricing');
    else trigger?.focus();
    dialog.returnValue = '';
  });
  dialog.querySelector('[data-gallery-pricing]').addEventListener('click', () => dialog.close('pricing'));
}
