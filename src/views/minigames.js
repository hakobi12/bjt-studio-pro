// 4 Pro Studio BJT Mini-Games (Washi Lacquer Aesthetic • Calm Pacing • 100% Authentic BJT Data)
// 1) 60s Keigo Blitz Combo (496 GOOD/BAD items from Book 07, timer pauses on feedback!)
// 2) Office Phone Call Simulator (Realistic Handset UI + Live Waveform + TTS)
// 3) Architectural SVG Manner Puzzle (上座・下座 clickable blueprints)
// 4) Pro Mail Client Red-Pen Proofreader (with Vermilion Hanko approval stamp)

import { ICONS } from '../core/icons.js';
import { store, showToast, setFocusTheater } from '../core/store.js';
import { speakJapanese } from '../core/audioPlayer.js';
import { loadBookByEntry, loadQuizById } from '../core/dataLoader.js';
import { playCorrectSfx, playWrongSfx, playLevelClearSfx } from '../core/sfx.js';
import { FLAGSHIP_CATALOG, launchExecRoleplay, launchChartBriefing, launchVoiceDuel } from './flagshipGames.js';

function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
}

function shuffle(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

// Parse all ~496 authentic GOOD/BAD pairs directly from Book 07
let cachedBook07Pairs = null;
async function getBook07Pairs(manifest) {
  if (cachedBook07Pairs) return cachedBook07Pairs;
  const entry = (manifest?.datasets || []).find(b => b.id === '07_keigo_1min_master');
  const book = entry ? await loadBookByEntry(entry) : null;
  const items = [];
  let currentScene = 'Giao tiếp công sở';
  for (const sec of (book?.sections || [])) {
    const lines = String(sec.content || '').split(/\r?\n/);
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i].trim();
      if (!line) continue;
      if (line.startsWith('■')) {
        currentScene = line.replace(/^■\s*/, '').trim();
        continue;
      }
      const goodM = line.match(/^[◎○]\s*(?:VERY\s+)?GOOD(?:\s*\([^)]*\))?[｜|]\s*(.+)$/);
      const badM = line.match(/^[×✕]\s*BAD[｜|]\s*(.+)$/);
      if (goodM || badM) {
        const phrase = (goodM ? goodM[1] : badM[1]).trim();
        let note = '';
        if (i + 1 < lines.length && lines[i + 1].trim().startsWith('→')) {
          note = lines[i + 1].trim().replace(/^→\s*/, '');
        }
        if (phrase.length >= 4) {
          items.push({
            id: `b7_${items.length}`,
            scene: currentScene,
            chapter: sec.title || '',
            phrase,
            isOk: Boolean(goodM),
            note
          });
        }
      }
    }
  }
  cachedBook07Pairs = items;
  return items;
}

// 5 Architectural Blueprint SVG Puzzles (上座・下座 — Book 06)
const MANNER_PUZZLES = [
  {
    id: 'meeting_room',
    title: 'Phòng họp công ty (会議室)',
    prompt: 'Bấm chọn vị trí 上座 (Chỗ trang trọng #1) dành cho Khách VIP!',
    correctSpot: 'A',
    ruleVi: 'Ghế xa cửa ra vào nhất và quay mặt ra cửa (A) là 上座 #1 cho Khách VIP. Ghế sát cửa nhất (D) là 下座 dành cho nhân viên bên mình.',
    spots: [
      { id: 'A', label: 'Ghế A', x: 132, y: 64, rank: '1番上座 • Khách VIP' },
      { id: 'B', label: 'Ghế B', x: 248, y: 64, rank: '2番目 • Khách phụ' },
      { id: 'C', label: 'Ghế C', x: 132, y: 184, rank: '3番目 • Sếp mình' },
      { id: 'D', label: 'Ghế D', x: 248, y: 184, rank: '下座 • Bạn (Chủ nhà)' }
    ],
    renderBg: () => `
      <defs>
        <pattern id="bp-grid-1" width="20" height="20" patternUnits="userSpaceOnUse">
          <path d="M 20 0 L 0 0 0 20" fill="none" stroke="var(--border)" stroke-width="0.6" opacity="0.55"/>
        </pattern>
      </defs>
      <rect x="24" y="18" width="352" height="212" rx="14" fill="url(#bp-grid-1)" stroke="var(--indigo)" stroke-width="1.6"/>
      <rect x="24" y="18" width="352" height="212" rx="14" fill="var(--bg-subtle)" opacity="0.55"/>
      <!-- Window on far left -->
      <rect x="20" y="76" width="8" height="96" rx="3" fill="var(--indigo)" opacity="0.4"/>
      <text x="36" y="128" font-size="9.5" fill="var(--muted)" font-weight="600" transform="rotate(-90 36 128)" text-anchor="middle">CỬA SỔ / TRANH</text>
      <!-- Conference table -->
      <rect x="86" y="96" width="208" height="58" rx="10" fill="var(--surface)" stroke="var(--indigo)" stroke-width="1.8"/>
      <text x="190" y="129" text-anchor="middle" font-size="12" fill="var(--ink)" font-weight="700">Bàn họp (会議テーブル)</text>
      <!-- Door with swing arc -->
      <path d="M 376 150 A 38 38 0 0 0 338 188" fill="none" stroke="var(--ocher)" stroke-width="1.3" stroke-dasharray="3 3"/>
      <rect x="370" y="150" width="12" height="44" rx="3" fill="var(--ocher)"/>
      <text x="364" y="142" text-anchor="end" font-size="10.5" fill="var(--ocher)" font-weight="700">Cửa ra vào (入口)</text>
    `
  },
  {
    id: 'elevator',
    title: 'Thang máy công ty (エレベーター)',
    prompt: 'Bạn đi cùng Khách VIP: bấm chọn vị trí đứng của BẠN (下座 — giữ bảng nút)!',
    correctSpot: 'D',
    ruleVi: '2 góc trong cùng (A, B) là 上座 cho Khách/Sếp. Bạn (下座) đứng ngay trước bảng nút (D) để bấm giữ cửa và chọn tầng.',
    spots: [
      { id: 'A', label: 'Góc trái trong', x: 128, y: 68, rank: '1番上座 • Khách VIP' },
      { id: 'B', label: 'Góc phải trong', x: 272, y: 68, rank: '2番目 • Sếp/Khách' },
      { id: 'C', label: 'Trước cửa trái', x: 128, y: 170, rank: '3番目 • Nhân viên' },
      { id: 'D', label: 'Trước bảng nút', x: 272, y: 170, rank: '下座 • Bạn (Giữ nút)' }
    ],
    renderBg: () => `
      <rect x="64" y="18" width="272" height="198" rx="12" fill="var(--bg-subtle)" stroke="var(--indigo)" stroke-width="1.8"/>
      <line x1="78" y1="30" x2="322" y2="30" stroke="var(--border)" stroke-width="3" stroke-linecap="round"/>
      <text x="200" y="27" text-anchor="middle" font-size="9" fill="var(--muted)" font-weight="700">GƯƠNG / VÁCH TRONG</text>
      <line x1="138" y1="216" x2="262" y2="216" stroke="var(--indigo)" stroke-width="5" stroke-linecap="round"/>
      <text x="200" y="236" text-anchor="middle" font-size="11" fill="var(--indigo)" font-weight="700">▲ Cửa thang máy (ドア) ▲</text>
      <rect x="322" y="138" width="14" height="58" rx="4" fill="var(--ocher)"/>
      <circle cx="329" cy="152" r="2.5" fill="#fff"/><circle cx="329" cy="166" r="2.5" fill="#fff"/><circle cx="329" cy="180" r="2.5" fill="#fff"/>
      <text x="344" y="170" text-anchor="start" font-size="10" fill="var(--ocher)" font-weight="700">Bảng nút</text>
    `
  },
  {
    id: 'taxi',
    title: 'Đi xe Taxi cùng đối tác (タクシー)',
    prompt: 'Bấm chọn ghế 上座 #1 (an toàn & thoải mái nhất) dành cho Khách VIP!',
    correctSpot: 'A',
    ruleVi: 'Tại Nhật (lái tay phải, chạy làn trái), ghế sau lưng tài xế (A) là 上座 #1 vì bước lên từ vỉa hè an toàn nhất. Ghế phụ trước (D) là 下座 để bạn thanh toán.',
    spots: [
      { id: 'A', label: 'Sau tài xế', x: 266, y: 168, rank: '1番上座 • Khách VIP' },
      { id: 'B', label: 'Sau bên trái', x: 134, y: 168, rank: '2番目 • Khách phụ' },
      { id: 'C', label: 'Giữa hàng sau', x: 200, y: 168, rank: '3番目 • Hẹp nhất' },
      { id: 'D', label: 'Ghế phụ trước', x: 134, y: 80, rank: '下座 • Bạn (Trả tiền)' }
    ],
    renderBg: () => `
      <rect x="82" y="16" width="236" height="208" rx="34" fill="var(--bg-subtle)" stroke="var(--indigo)" stroke-width="1.8"/>
      <path d="M 106 44 Q 200 26 294 44" fill="none" stroke="var(--indigo)" stroke-width="2" opacity="0.45"/>
      <rect x="234" y="54" width="62" height="44" rx="10" fill="var(--surface)" stroke="var(--muted)" stroke-dasharray="4 2"/>
      <text x="265" y="80" text-anchor="middle" font-size="11" fill="var(--ink-2)" font-weight="700">Tài xế</text>
      <text x="200" y="34" text-anchor="middle" font-size="10" fill="var(--indigo)" font-weight="700">▲ ĐẦU XE (NHẬT LÁI TAY PHẢI)</text>
    `
  },
  {
    id: 'reception_sofa',
    title: 'Phòng tiếp khách (応接室 — Sofa)',
    prompt: 'Bấm chọn chỗ ngồi 上座 #1 dành cho Khách chính!',
    correctSpot: 'A',
    ruleVi: 'Ghế Sofa dài (xa cửa nhất) luôn là 上座 dành cho Khách. 2 ghế đơn gần cửa dành cho bên chủ nhà (người rót trà ngồi sát cửa nhất).',
    spots: [
      { id: 'A', label: 'Sofa xa cửa', x: 128, y: 64, rank: '1番上座 • Khách VIP' },
      { id: 'B', label: 'Sofa gần cửa', x: 238, y: 64, rank: '2番目 • Khách phụ' },
      { id: 'C', label: 'Ghế đơn trong', x: 128, y: 184, rank: '3番目 • Sếp mình' },
      { id: 'D', label: 'Ghế đơn cửa', x: 238, y: 184, rank: '下座 • Người rót trà' }
    ],
    renderBg: () => `
      <rect x="24" y="18" width="352" height="212" rx="14" fill="var(--bg-subtle)" stroke="var(--indigo)" stroke-width="1.6"/>
      <rect x="74" y="36" width="218" height="52" rx="12" fill="var(--surface)" stroke="var(--matcha)" stroke-width="1.8"/>
      <rect x="96" y="102" width="174" height="44" rx="8" fill="var(--surface)" stroke="var(--border)" stroke-width="1.5"/>
      <text x="183" y="128" text-anchor="middle" font-size="11" fill="var(--ink-2)" font-weight="600">Bàn trà (ローテーブル)</text>
      <rect x="370" y="148" width="12" height="48" rx="3" fill="var(--ocher)"/>
      <text x="364" y="140" text-anchor="end" font-size="10.5" fill="var(--ocher)" font-weight="700">Cửa vào</text>
    `
  },
  {
    id: 'washitsu',
    title: 'Phòng kiểu Nhật / Tiệc công ty (和室)',
    prompt: 'Phòng có hốc tường nghệ thuật 床の間 (Tokonoma). Bấm chọn vị trí 上座 #1!',
    correctSpot: 'A',
    ruleVi: 'Trong phòng kiểu Nhật (和室), chỗ ngồi ngay trước hốc tường nghệ thuật 床の間 (quay lưng vào bức tranh/bình hoa) luôn là 上座 #1.',
    spots: [
      { id: 'A', label: 'Trước 床の間', x: 200, y: 78, rank: '1番上座 • Khách VIP' },
      { id: 'B', label: 'Cạnh trái', x: 96, y: 132, rank: '2番目 • Sếp/Khách' },
      { id: 'C', label: 'Cạnh phải', x: 304, y: 132, rank: '3番目 • Chủ nhà' },
      { id: 'D', label: 'Gần cửa 襖', x: 200, y: 186, rank: '下座 • Điều phối' }
    ],
    renderBg: () => `
      <rect x="34" y="18" width="332" height="202" rx="12" fill="var(--bg-subtle)" stroke="var(--indigo)" stroke-width="1.6"/>
      <rect x="122" y="18" width="156" height="28" rx="5" fill="var(--vermilion-soft)" stroke="var(--vermilion)" stroke-width="1.6"/>
      <text x="200" y="36" text-anchor="middle" font-size="11" fill="var(--vermilion)" font-weight="700">床の間 (Hốc tranh / hoa)</text>
      <rect x="134" y="110" width="132" height="44" rx="6" fill="var(--surface)" stroke="var(--border)" stroke-width="1.5"/>
      <line x1="142" y1="220" x2="258" y2="220" stroke="var(--ocher)" stroke-width="5" stroke-linecap="round"/>
      <text x="200" y="238" text-anchor="middle" font-size="10.5" fill="var(--ocher)" font-weight="700">Cửa trượt (襖 / 入口)</text>
    `
  }
];

// 4 Authentic Workplace Emails with planted real NG phrases from Book 02 & Book 07
const EMAIL_REDPEN_CASES = [
  {
    id: 'email_1',
    title: 'Gửi tài liệu báo giá cho đối tác',
    to: '株式会社山田商事 営業部 佐藤様',
    subject: 'お見積書送付のご案内',
    segments: [
      { type: 'text', text: '株式会社山田商事 営業部 佐藤様\n\n' },
      {
        type: 'bug', id: 'b1',
        ng: 'いつもお世話様です。',
        ok: 'いつも大変お世話になっております。',
        choices: ['いつも大変お世話になっております。', 'いつもご苦労様です。', 'いつもお世話様です。'],
        tipVi: '「お世話様です」 chỉ dùng từ trên xuống dưới; với đối tác bắt buộc dùng 「お世話になっております」.'
      },
      { type: 'text', text: '\nABC商事の田中です。先ほどお電話でお話ししたお見積書を添付いたします。\nご確認のほど、' },
      {
        type: 'bug', id: 'b2',
        ng: '了解しましたらご返信ください。',
        ok: 'ご査収のうえご返信いただけますと幸いです。',
        choices: ['ご査収のうえご返信いただけますと幸いです。', '了解しましたらご返信ください。', '見たら返事してください。'],
        tipVi: 'Khi gửi file đính kèm, từ chuẩn BJT là 「ご査収 (nhận và kiểm tra)」 — không dùng 「了解」 với khách.'
      },
      { type: 'text', text: '\n\n引き続き、' },
      {
        type: 'bug', id: 'b3',
        ng: 'よろしくお願いします！',
        ok: '何卒よろしくお願い申し上げます。',
        choices: ['何卒よろしくお願い申し上げます。', 'よろしくお願いします！', 'よろしくね。'],
        tipVi: 'Email công sở Nhật tuyệt đối KHÔNG dùng dấu chấm than 「！」; kết thư chuẩn dùng 「何卒よろしくお願い申し上げます。」.'
      }
    ]
  },
  {
    id: 'email_2',
    title: 'Xác nhận lịch họp với cấp trên nội bộ',
    to: '鈴木部長',
    subject: '明日の企画会議の件',
    segments: [
      { type: 'text', text: '鈴木部長\n\n' },
      {
        type: 'bug', id: 'b1',
        ng: 'ご苦労様です。',
        ok: 'お疲れ様です。',
        choices: ['お疲れ様です。', 'ご苦労様です。', 'こんにちは。'],
        tipVi: 'Bẫy kinh điển BJT: 「ご苦労様」 chỉ dùng từ sếp xuống nhân viên. Chào sếp luôn dùng 「お疲れ様です」.'
      },
      { type: 'text', text: '営業部の田中です。\n明日の会議資料の準備につきまして、' },
      {
        type: 'bug', id: 'b2',
        ng: '了解いたしました。',
        ok: '承知いたしました。',
        choices: ['承知いたしました。', '了解いたしました。', 'わかりました。'],
        tipVi: 'Với sếp và khách hàng, luôn thay 「了解」 bằng 「承知いたしました」 hoặc 「かしこまりました」.'
      },
      { type: 'text', text: '\n資料が完成次第、部長のデスクに' },
      {
        type: 'bug', id: 'b3',
        ng: '持っていかせていただきます。',
        ok: 'お持ちいたします。',
        choices: ['お持ちいたします。', '持っていかせていただきます。', '持っていきます。'],
        tipVi: 'Tránh lạm dụng 「〜させていただく」 khi không cần xin phép — dùng khiêm nhường ngữ gọn chuẩn 「お持ちいたします」.'
      }
    ]
  },
  {
    id: 'email_3',
    title: 'Xin lỗi giao hàng chậm cho khách hàng',
    to: '株式会社グローバル 購買部 高橋様',
    subject: '【お詫び】ご注文商品の納期遅延について',
    segments: [
      { type: 'text', text: '株式会社グローバル 購買部 高橋様\n\n平素は格別のご高配を賜り、厚く御礼申し上げます。\nこのたびは商品の納品が遅れ、' },
      {
        type: 'bug', id: 'b1',
        ng: '大変すみませんでした。',
        ok: '大変申し訳ございません。',
        choices: ['大変申し訳ございません。', '大変すみませんでした。', 'ごめんなさい。'],
        tipVi: '「すみません」 quá nhẹ trong thư xin lỗi đối tác; chuẩn thương mại là 「大変申し訳ございません」.'
      },
      { type: 'text', text: '\n配送状況を確認しましたところ、明日午前中には' },
      {
        type: 'bug', id: 'b2',
        ng: 'お届けできますので安心してください。',
        ok: 'お届けできる見込みでございます。',
        choices: ['お届けできる見込みでございます。', 'お届けできますので安心してください。', '届くと思います。'],
        tipVi: 'Tránh mệnh lệnh 「安心してください」; dùng 「〜見込みでございます」 lịch sự & khách quan.'
      },
      { type: 'text', text: '\n今後はこのようなことがないよう徹底いたしますので、' },
      {
        type: 'bug', id: 'b3',
        ng: '許してください。',
        ok: '何卒ご容赦くださいますようお願い申し上げます。',
        choices: ['何卒ご容赦くださいますようお願い申し上げます。', '許してください。', '勘弁してください。'],
        tipVi: 'Cụm từ vàng J1 khi xin khách bỏ qua lỗi: 「何卒ご容赦くださいますようお願い申し上げます」.'
      }
    ]
  },
  {
    id: 'email_4',
    title: 'Nhờ khách hàng xác nhận hợp đồng',
    to: '株式会社ネクスト 企画部 渡辺様',
    subject: 'ご契約内容ご確認のお願い',
    segments: [
      { type: 'text', text: '株式会社ネクスト 企画部 渡辺様\n\nいつも大変お世話になっております。ABC商事の田中です。\nお送りした契約書案は' },
      {
        type: 'bug', id: 'b1',
        ng: '見ましたか。',
        ok: 'ご覧いただけましたでしょうか。',
        choices: ['ご覧いただけましたでしょうか。', '見ましたか。', '拝見しましたか。'],
        tipVi: 'Hỏi khách đã xem chưa phải dùng tôn kính ngữ 「ご覧いただけましたでしょうか」 (không dùng 「拝見」).'
      },
      { type: 'text', text: '\nもしご不明な点がございましたら、' },
      {
        type: 'bug', id: 'b2',
        ng: 'いつでも言ってください。',
        ok: '遠慮なくお申し付けくださいませ。',
        choices: ['遠慮なくお申し付けくださいませ。', 'いつでも言ってください。', 'なんでも聞いてください。'],
        tipVi: '「お申し付けください」 là tôn kính ngữ chuẩn mực khi nói với khách "xin cứ yêu cầu / cho biết".'
      },
      { type: 'text', text: '\nお忙しいところ' },
      {
        type: 'bug', id: 'b3',
        ng: 'ごめいわくですが、',
        ok: '恐縮ではございますが、',
        choices: ['恐縮ではございますが、', 'ごめいわくですが、', '悪いですが、'],
        tipVi: 'Cushion word cực hay gặp trong BJT Email: 「お忙しいところ恐縮ではございますが、」.'
      },
      { type: 'text', text: '今週金曜日までにご返信いただけますと幸いです。' }
    ]
  }
];

export const MINIGAME_CATALOG = [
  {
    id: 'keigo_blitz',
    title: 'Phản xạ 60s Kính ngữ Combo',
    badge: '496 mẫu đối chiếu',
    desc: 'Phân biệt nhanh Chuẩn / Thất lễ với giọng Nhật tự phát, đồng hồ tự tạm dừng khi đọc giải thích & nhân Combo x5.',
    icon: 'zap',
    accent: 'ocher',
    statKey: 'blitzBest',
    unit: 'điểm'
  },
  {
    id: 'phone_sim',
    title: 'Giả lập Nhấc máy Điện thoại',
    badge: '35 tình huống',
    desc: 'Màn hình điện thoại công ty đổ chuông — nghe khách nói bằng TTS bản xứ & chọn câu đáp chuẩn công sở.',
    icon: 'phone',
    accent: 'indigo',
    statKey: 'phoneBest',
    unit: 'điểm'
  },
  {
    id: 'manner_svg',
    title: 'Bấm chọn Chỗ ngồi 上座・下座',
    badge: '5 Bản vẽ SVG',
    desc: 'Phòng họp, thang máy, taxi, sofa tiếp khách & phòng Nhật — bấm trực tiếp lên sơ đồ kiến trúc để kiểm tra.',
    icon: 'compass',
    accent: 'matcha',
    statKey: 'mannerBest',
    unit: '/5'
  },
  {
    id: 'email_redpen',
    title: 'Bút đỏ Soi lỗi Email',
    badge: '4 Thư thực chiến',
    desc: 'Giao diện hòm thư công sở thực tế — bấm sửa 3 lỗi kính ngữ cài sẵn để đóng dấu chuẩn BJT trước khi Gửi.',
    icon: 'mail',
    accent: 'vermilion',
    statKey: 'emailBest',
    unit: '/4 thư'
  }
];

export function renderMinigames(container, data, navigate, opts = {}) {
  let activeGame = opts.gameId || null;
  let activeTimer = null;
  let activeKeyHandler = null;
  let flagshipCleanup = null;

  function clearRuntime() {
    if (activeTimer) { clearInterval(activeTimer); activeTimer = null; }
    if (activeKeyHandler) { window.removeEventListener('keydown', activeKeyHandler); activeKeyHandler = null; }
    if (typeof flagshipCleanup === 'function') { flagshipCleanup(); flagshipCleanup = null; }
  }

  function renderHub() {
    clearRuntime();
    setFocusTheater(false);
    const st = store.getState();
    const stats = st.minigameStats || {};
    container.innerHTML = `
      <div class="card quest-hero-banner" style="margin-bottom:18px">
        <div class="quest-hero-main">
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:8px">
            <span class="pill pill-indigo">7 Game Tương tác Pro</span>
            <span class="pill pill-ocher tabular">${ICONS.zap} ${st.xp || 0} XP</span>
            <span class="pill pill-matcha tabular">Hôm nay: ${store.getTodayXp()} / 50 XP</span>
          </div>
          <h2 style="margin:0 0 6px;font-size:22px;font-weight:800">Phòng Game Mô phỏng Thực chiến BJT</h2>
          <p style="margin:0;color:var(--ink-2);font-size:14px">
            3 Game mô phỏng cao cấp (Đàm phán rẽ nhánh • Biểu đồ SVG Part 2 • Luyện nói qua Mic) &amp; 4 Mini-game phản xạ tốc độ.
          </p>
        </div>
        <div class="quest-hero-actions">
          <button class="btn btn-sm" id="mg-sound-toggle">
            ${st.soundEnabled !== false ? ICONS.volume : ICONS.volumeOff}
            Âm thanh: ${st.soundEnabled !== false ? 'Bật' : 'Tắt'}
          </button>
          <button class="btn btn-sm" id="mg-timer-toggle">
            ${ICONS.clock}
            Đồng hồ: ${st.gameTimerEnabled !== false ? 'Phản xạ nhanh' : 'Học chậm'}
          </button>
        </div>
      </div>

      <div style="display:flex;align-items:center;gap:8px;margin-bottom:10px">
        <h3 style="margin:0;font-size:16px;font-weight:800;color:var(--ink)">1. 3 Game Mô phỏng Thực chiến (Flagship)</h3>
        <span class="pill pill-matcha">MỚI</span>
      </div>
      <div class="mg-flagship-grid" style="margin-bottom:22px">
        ${FLAGSHIP_CATALOG.map(g => {
          const best = stats[g.statKey] || 0;
          return `
            <button class="card mg-hub-card mg-accent-${g.accent}" data-launch-mg="${g.id}">
              <div class="mg-hub-top">
                <span class="mg-hub-icon mg-icon-${g.accent}">${ICONS[g.icon] || ICONS.zap}</span>
                <span class="pill pill-indigo">${esc(g.badge)}</span>
              </div>
              <h3 class="mg-hub-title">${esc(g.title)}</h3>
              <p class="mg-hub-desc">${esc(g.desc)}</p>
              <div class="mg-hub-foot">
                <span>${best > 0 ? `Kỷ lục: <strong>${best} ${g.unit}</strong>` : 'Trải nghiệm mới'}</span>
                <span class="quest-node-cta">Vào chơi →</span>
              </div>
            </button>
          `;
        }).join('')}
      </div>

      <h3 style="margin:0 0 10px;font-size:16px;font-weight:800;color:var(--ink)">2. 4 Mini-game Phản xạ Tốc độ (2 phút)</h3>
      <div class="mg-hub-grid">
        ${MINIGAME_CATALOG.map(g => {
          const best = stats[g.statKey] || 0;
          return `
            <button class="card mg-hub-card mg-accent-${g.accent}" data-launch-mg="${g.id}">
              <div class="mg-hub-top">
                <span class="mg-hub-icon mg-icon-${g.accent}">${ICONS[g.icon] || ICONS.zap}</span>
                <span class="pill">${esc(g.badge)}</span>
              </div>
              <h3 class="mg-hub-title">${esc(g.title)}</h3>
              <p class="mg-hub-desc">${esc(g.desc)}</p>
              <div class="mg-hub-foot">
                <span>${best > 0 ? `Kỷ lục: <strong>${best} ${g.unit}</strong>` : 'Sẵn sàng trải nghiệm'}</span>
                <span class="quest-node-cta">Chơi ngay →</span>
              </div>
            </button>
          `;
        }).join('')}
      </div>
    `;

    container.querySelector('#mg-sound-toggle')?.addEventListener('click', () => {
      const on = store.toggleSound();
      showToast(on ? 'Đã bật âm thanh phản hồi' : 'Đã tắt âm thanh phản hồi');
      renderHub();
    });
    container.querySelector('#mg-timer-toggle')?.addEventListener('click', () => {
      const on = store.toggleGameTimer();
      showToast(on ? 'Chế độ Phản xạ nhanh (có đồng hồ)' : 'Chế độ Học chậm (tắt đồng hồ)');
      renderHub();
    });
    container.querySelectorAll('[data-launch-mg]').forEach(btn => {
      btn.addEventListener('click', () => launchGame(btn.dataset.launchMg));
    });
  }

  // =========================================================================
  // GAME 1: 60s KEIGO BLITZ COMBO (Pro Studio Arena • Timer Pauses on Feedback!)
  // =========================================================================
  async function launchKeigoBlitz() {
    clearRuntime();
    container.innerHTML = `<div class="card" style="padding:36px;text-align:center">Đang nạp 496 mẫu câu Kính ngữ đối chiếu...</div>`;
    const allItems = await getBook07Pairs(data.manifest);
    const deck = shuffle(allItems);
    let idx = 0;
    let score = 0;
    let combo = 0;
    let maxCombo = 0;
    let correct = 0;
    let total = 0;
    let timeLeft = 60;
    let locked = false; // true while showing feedback — timer PAUSES!
    let lastFeedback = null;
    let finished = false;
    const timed = store.getState().gameTimerEnabled !== false;

    function finishBlitz() {
      clearRuntime();
      finished = true;
      playLevelClearSfx();
      const acc = total > 0 ? Math.round((correct / total) * 100) : 0;
      const xpEarned = Math.max(10, Math.min(80, Math.round(score / 4)));
      const res = store.recordMinigameScore('blitzBest', score, xpEarned);
      container.innerHTML = `
        <div class="card mg-victory-card">
          <div class="hanko-seal ${acc >= 80 ? 'is-gold' : ''}">完</div>
          <span class="pill pill-matcha">HOÀN THÀNH LƯỢT PHẢN XẠ KÍNH NGỮ</span>
          <h2 style="margin:10px 0 4px;font-family:var(--font-serif);font-size:28px">${score} điểm ${res.isNewBest ? '• Kỷ lục mới!' : ''}</h2>
          <div class="mg-victory-stats">
            <div class="mg-vstat"><div class="mg-vstat-val tabular">${correct}/${total}</div><div class="mg-vstat-lbl">Đúng (${acc}%)</div></div>
            <div class="mg-vstat"><div class="mg-vstat-val tabular" style="color:var(--ocher)">x${Math.max(1, maxCombo)}</div><div class="mg-vstat-lbl">Combo tối đa</div></div>
            <div class="mg-vstat"><div class="mg-vstat-val tabular" style="color:var(--matcha)">+${xpEarned} XP</div><div class="mg-vstat-lbl">Điểm kinh nghiệm</div></div>
          </div>
          <div style="display:flex;justify-content:center;gap:10px;flex-wrap:wrap;margin-top:20px">
            <button class="btn" id="mg-back">${ICONS.arrowLeft} Về 4 Mini-game</button>
            <button class="btn btn-primary" id="mg-retry">${ICONS.refresh} Chơi lượt mới</button>
          </div>
        </div>
      `;
      container.querySelector('#mg-back')?.addEventListener('click', () => { activeGame = null; renderHub(); });
      container.querySelector('#mg-retry')?.addEventListener('click', () => launchKeigoBlitz());
    }

    function goNextCard() {
      if (finished) return;
      idx += 1;
      locked = false;
      lastFeedback = null;
      drawCard(true);
    }

    function drawCard(autoSpeak = true) {
      if (finished) return;
      const item = deck[idx % deck.length];
      const mult = combo >= 8 ? 5 : combo >= 5 ? 3 : combo >= 3 ? 2 : 1;
      const st = store.getState();
      const timePct = Math.max(0, Math.min(100, Math.round((timeLeft / 60) * 100)));
      const timerTone = timeLeft <= 10 ? 'vermilion' : timeLeft <= 25 ? 'ocher' : 'indigo';
      const comboTone = mult >= 5 ? 'vermilion' : mult >= 3 ? 'ocher' : mult >= 2 ? 'indigo' : '';

      container.innerHTML = `
        <div class="mg-arena-shell">
          <div class="mg-hud-bar">
            <button class="btn btn-sm" id="mg-exit">${ICONS.arrowLeft} Thoát</button>
            <div class="mg-hud-metrics">
              <div class="mg-metric-pill">
                <span class="mg-metric-lbl">ĐIỂM</span>
                <strong class="mg-metric-val tabular">${score}</strong>
                ${lastFeedback?.ok ? `<span class="mg-score-pop">+${lastFeedback.pts}</span>` : ''}
              </div>
              <div class="mg-metric-pill ${comboTone ? `tone-${comboTone}` : ''} ${combo > 0 ? 'combo-active' : ''}">
                <span class="mg-metric-lbl">COMBO</span>
                <strong class="mg-metric-val tabular">x${mult} <small>(${combo})</small></strong>
              </div>
              ${timed ? `
                <div class="mg-metric-pill tone-${timerTone}" id="blitz-timer-pill">
                  <span class="mg-metric-lbl">${locked ? 'TẠM DỪNG' : 'THỜI GIAN'}</span>
                  <strong class="mg-metric-val tabular" id="blitz-timer">${timeLeft}s</strong>
                </div>
              ` : `<div class="mg-metric-pill"><span class="mg-metric-lbl">CHẾ ĐỘ</span><strong class="mg-metric-val">Học chậm</strong></div>`}
            </div>
            <button class="btn btn-sm" id="mg-end-now">Tổng kết</button>
          </div>

          <div class="card mg-stage-card ${lastFeedback ? (lastFeedback.ok ? 'stage-ok' : 'stage-ng') : ''}">
            ${timed ? `<div class="mg-liquid-bar"><div class="mg-liquid-fill tone-${timerTone}" id="blitz-bar" style="width:${timePct}%"></div></div>` : ''}

            <div class="mg-stage-meta">
              <span class="pill pill-indigo">Câu ${total + (locked ? 0 : 1)} • 496 mẫu đối chiếu</span>
              <span class="mg-scene-tag">Tình huống: <strong>${esc(item.scene)}</strong></span>
            </div>

            <div class="mg-center-phrase">
              <div class="mg-phrase-quote jp-text">${esc(item.phrase)}</div>
              <button class="mg-tts-fab" id="blitz-tts" title="Nghe lại giọng Nhật bản xứ">
                ${ICONS.volume} <span>Nghe lại</span>
              </button>
            </div>

            <div class="mg-split-actions">
              <button class="mg-choice-card is-ng ${locked && !item.isOk ? 'is-truth' : ''}" id="blitz-ng" ${locked ? 'disabled' : ''}>
                <span class="mg-choice-icon">${ICONS.x}</span>
                <span class="mg-choice-body">
                  <strong>Thất lễ / Sai (NG)</strong>
                  <small>Tránh dùng trong công sở Nhật</small>
                </span>
                <kbd class="mg-keycap">←</kbd>
              </button>
              <button class="mg-choice-card is-ok ${locked && item.isOk ? 'is-truth' : ''}" id="blitz-ok" ${locked ? 'disabled' : ''}>
                <span class="mg-choice-icon">${ICONS.check}</span>
                <span class="mg-choice-body">
                  <strong>Chuẩn công sở (OK)</strong>
                  <small>Lịch sự, đúng sắc thái BJT</small>
                </span>
                <kbd class="mg-keycap">→</kbd>
              </button>
            </div>

            ${lastFeedback ? `
              <div class="mg-feedback-drawer ${lastFeedback.ok ? 'is-ok' : 'is-ng'}">
                <div style="flex:1;min-width:0">
                  <div class="mg-fb-title">
                    ${lastFeedback.ok
                      ? `${ICONS.check} Chính xác! +${lastFeedback.pts} điểm (Combo x${mult})`
                      : `${ICONS.x} Chưa đúng — Câu này là <u>${item.isOk ? 'CHUẨN CÔNG SỞ (OK)' : 'THẤT LỄ / NG'}</u>`}
                  </div>
                  ${item.note ? `<div class="mg-fb-note jp-text">${esc(item.note)}</div>` : ''}
                  ${!lastFeedback.ok ? `<div style="font-size:12px;color:var(--muted);margin-top:4px">Đã tự động lưu vào Sổ tay của tôi để ôn lại.</div>` : ''}
                </div>
                <button class="btn btn-primary" id="blitz-next" style="flex-shrink:0">Câu tiếp theo → <kbd style="margin-left:4px;opacity:.8">Space</kbd></button>
              </div>
            ` : `
              <div class="mg-stage-hint">Bấm chọn hoặc dùng phím mũi tên <kbd>←</kbd> / <kbd>→</kbd> • Đồng hồ tự tạm dừng khi bạn đọc giải thích</div>
            `}
          </div>
        </div>
      `;

      if (autoSpeak && !locked && st.soundEnabled !== false) {
        speakJapanese(item.phrase);
      }

      container.querySelector('#mg-exit')?.addEventListener('click', () => { clearRuntime(); activeGame = null; renderHub(); });
      container.querySelector('#mg-end-now')?.addEventListener('click', () => finishBlitz());
      container.querySelector('#blitz-tts')?.addEventListener('click', () => speakJapanese(item.phrase));
      container.querySelector('#blitz-ng')?.addEventListener('click', () => submit(false));
      container.querySelector('#blitz-ok')?.addEventListener('click', () => submit(true));
      container.querySelector('#blitz-next')?.addEventListener('click', goNextCard);
    }

    function submit(guessOk) {
      if (locked || finished) return;
      const item = deck[idx % deck.length];
      locked = true;
      total += 1;
      const isRight = guessOk === item.isOk;
      if (isRight) {
        combo += 1;
        maxCombo = Math.max(maxCombo, combo);
        const mult = combo >= 8 ? 5 : combo >= 5 ? 3 : combo >= 3 ? 2 : 1;
        const pts = 10 * mult;
        score += pts;
        correct += 1;
        lastFeedback = { ok: true, pts };
        playCorrectSfx();
      } else {
        combo = 0;
        lastFeedback = { ok: false, pts: 0 };
        playWrongSfx();
        store.toggleBookmark({
          id: `blitz_${item.id}`,
          type: 'Kính ngữ đối chiếu',
          front: `[${item.scene}] ${item.phrase}`,
          back: `${item.isOk ? 'CHUẨN CÔNG SỞ' : 'THẤT LỄ (NG)'} — ${item.note || ''}`
        });
      }
      drawCard(false);
    }

    activeKeyHandler = (e) => {
      if (finished) return;
      if (!locked && e.key === 'ArrowLeft') { e.preventDefault(); submit(false); }
      else if (!locked && e.key === 'ArrowRight') { e.preventDefault(); submit(true); }
      else if (locked && (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowRight')) {
        e.preventDefault();
        goNextCard();
      }
    };
    window.addEventListener('keydown', activeKeyHandler);

    if (timed) {
      activeTimer = setInterval(() => {
        if (locked || finished) return; // PAUSE clock while user reads feedback!
        timeLeft -= 1;
        const el = container.querySelector('#blitz-timer');
        const bar = container.querySelector('#blitz-bar');
        if (el) el.textContent = `${timeLeft}s`;
        if (bar) bar.style.width = `${Math.max(0, Math.round((timeLeft / 60) * 100))}%`;
        if (timeLeft <= 0) finishBlitz();
      }, 1000);
    }

    drawCard(true);
  }

  // =========================================================================
  // GAME 2: PHONE CALL SIMULATOR (Realistic Office Handset UI + Live Waveform)
  // =========================================================================
  async function launchPhoneSim() {
    clearRuntime();
    container.innerHTML = `<div class="card" style="padding:36px;text-align:center">Đang kết nối đường dây giả lập...</div>`;
    const quiz = await loadQuizById(data.manifest, '01_phone_quiz');
    const validQs = (quiz?.questions || []).filter(q => (q.options || []).length >= 3 && q.question && q.question.length >= 10);
    const callTurns = shuffle(validQs).slice(0, 3);
    const callers = [
      { company: '株式会社山田商事', name: '佐藤 様', dept: '営業部', avatar: '佐', ext: '外線 03-5421-XXXX' },
      { company: 'ABC証券株式会社', name: '河上 様', dept: '企画課', avatar: '河', ext: '外線 03-3210-XXXX' },
      { company: '株式会社グローバル', name: '高橋 様', dept: '総務部', avatar: '高', ext: '外線 06-6842-XXXX' }
    ];
    const caller = callers[Math.floor(Math.random() * callers.length)];
    const timed = store.getState().gameTimerEnabled !== false;

    let phase = 'ringing';
    let turnIdx = 0;
    let turnTime = 15;
    let answered = false;
    let selectedOpt = null;
    let correctCount = 0;

    function startTurnTimer() {
      if (activeTimer) { clearInterval(activeTimer); activeTimer = null; }
      if (!timed || phase !== 'call') return;
      turnTime = 15;
      activeTimer = setInterval(() => {
        if (answered) return;
        turnTime -= 1;
        const el = container.querySelector('#phone-turn-timer');
        if (el) el.textContent = `${turnTime}s`;
        if (turnTime <= 0) {
          clearInterval(activeTimer); activeTimer = null;
          if (!answered) pickOption(-1);
        }
      }, 1000);
    }

    function pickOption(optNum) {
      if (answered) return;
      if (activeTimer) { clearInterval(activeTimer); activeTimer = null; }
      answered = true;
      selectedOpt = optNum;
      const q = callTurns[turnIdx];
      const ok = optNum === Number(q.answer);
      if (ok) {
        correctCount += 1;
        playCorrectSfx();
      } else {
        playWrongSfx();
        store.recordDokkaiAnswer(`phone_sim_${q.id}`, optNum > 0 ? optNum : 0, q);
      }
      draw();
    }

    function draw() {
      if (phase === 'ringing') {
        container.innerHTML = `
          <div class="phone-handset-bezel">
            <div class="phone-handset-notch"></div>
            <div class="phone-status-row">
              <span>${esc(caller.ext)}</span>
              <span class="phone-live-dot">● ĐANG ĐỔ CHUÔNG</span>
            </div>
            <div class="phone-avatar-stage">
              <div class="phone-sonar-ring r1"></div>
              <div class="phone-sonar-ring r2"></div>
              <div class="phone-avatar-circle">${esc(caller.avatar)}</div>
            </div>
            <h2 class="jp-text" style="margin:8px 0 2px;font-family:var(--font-serif);font-size:23px;color:#fff">${esc(caller.company)}</h2>
            <p class="jp-text" style="margin:0 0 26px;color:rgba(255,255,255,0.75);font-size:15px">${esc(caller.dept)} • ${esc(caller.name)}</p>
            <div class="phone-ring-actions">
              <button class="phone-decline-btn" id="mg-exit">${ICONS.arrowLeft} Quay lại</button>
              <button class="phone-accept-btn" id="phone-pickup">${ICONS.phone} Nhấc máy (応答)</button>
            </div>
          </div>
        `;
        container.querySelector('#mg-exit')?.addEventListener('click', () => { clearRuntime(); activeGame = null; renderHub(); });
        container.querySelector('#phone-pickup')?.addEventListener('click', () => {
          phase = 'call';
          turnIdx = 0;
          answered = false;
          selectedOpt = null;
          draw();
          startTurnTimer();
        });
        return;
      }

      if (phase === 'done') {
        clearRuntime();
        const score = correctCount * 35;
        const xpEarned = Math.max(15, correctCount * 20);
        const res = store.recordMinigameScore('phoneBest', score, xpEarned);
        playLevelClearSfx();
        container.innerHTML = `
          <div class="card mg-victory-card">
            <div class="hanko-seal ${correctCount === callTurns.length ? 'is-gold' : ''}">済</div>
            <span class="pill pill-matcha">KẾT THÚC CUỘC GỌI ĐỐI ỨNG</span>
            <h2 style="margin:10px 0 4px;font-family:var(--font-serif);font-size:26px">Xử lý chuẩn ${correctCount} / ${callTurns.length} lượt thoại</h2>
            <div class="mg-victory-stats">
              <div class="mg-vstat"><div class="mg-vstat-val tabular">${score}</div><div class="mg-vstat-lbl">${res.isNewBest ? 'Kỷ lục mới!' : 'Điểm đối ứng'}</div></div>
              <div class="mg-vstat"><div class="mg-vstat-val tabular" style="color:var(--matcha)">+${xpEarned} XP</div><div class="mg-vstat-lbl">Điểm kinh nghiệm</div></div>
            </div>
            <div style="display:flex;justify-content:center;gap:10px;flex-wrap:wrap;margin-top:20px">
              <button class="btn" id="mg-back">${ICONS.arrowLeft} Về 4 Mini-game</button>
              <button class="btn btn-primary" id="mg-retry">${ICONS.phone} Nhận cuộc gọi mới</button>
            </div>
          </div>
        `;
        container.querySelector('#mg-back')?.addEventListener('click', () => { activeGame = null; renderHub(); });
        container.querySelector('#mg-retry')?.addEventListener('click', () => launchPhoneSim());
        return;
      }

      const q = callTurns[turnIdx];
      const callerLine = String(q.question || '').replace(/^\[[^\]]+\]\s*/, '').trim();
      const st = store.getState();

      container.innerHTML = `
        <div class="mg-arena-shell">
          <div class="mg-hud-bar">
            <button class="btn btn-sm" id="mg-exit">${ICONS.arrowLeft} Cúp máy</button>
            <div class="mg-hud-metrics">
              <div class="mg-metric-pill tone-indigo">
                <span class="mg-metric-lbl">ĐANG KẾT NỐI</span>
                <strong class="mg-metric-val">Lượt ${turnIdx + 1}/${callTurns.length}</strong>
              </div>
              ${timed ? `
                <div class="mg-metric-pill ${turnTime <= 5 ? 'tone-vermilion' : ''}">
                  <span class="mg-metric-lbl">${answered ? 'TẠM DỪNG' : 'PHẢN XẠ'}</span>
                  <strong class="mg-metric-val tabular" id="phone-turn-timer">${turnTime}s</strong>
                </div>
              ` : `<div class="mg-metric-pill"><span class="mg-metric-lbl">CHẾ ĐỘ</span><strong class="mg-metric-val">Học chậm</strong></div>`}
            </div>
            <span class="pill">${esc(caller.company)}</span>
          </div>

          <div class="card mg-stage-card">
            <div class="phone-live-banner">
              <div style="display:flex;align-items:center;gap:10px">
                <div class="phone-mini-avatar">${esc(caller.avatar)}</div>
                <div>
                  <div class="jp-text" style="font-weight:700;font-size:14px">${esc(caller.company)} • ${esc(caller.name)}</div>
                  <div class="phone-waveform" aria-hidden="true"><span></span><span></span><span></span><span></span><span></span></div>
                </div>
              </div>
              <button class="mg-tts-fab" id="phone-tts">${ICONS.volume} <span>Nghe lại</span></button>
            </div>

            <div class="phone-caller-bubble" style="margin:14px 0 18px">
              <div class="jp-text" style="font-family:var(--font-serif);font-size:19px;line-height:1.75">${esc(callerLine)}</div>
            </div>

            <div style="font-size:12.5px;color:var(--muted);margin-bottom:10px;font-weight:700;text-transform:uppercase;letter-spacing:.04em">Chọn câu đáp lại lịch sự nhất (phím 1–3):</div>
            <div class="quest-mcq-list">
              ${(q.options || []).map((opt, i) => {
                const n = i + 1;
                let cls = 'quest-mcq-opt';
                if (answered) {
                  if (n === Number(q.answer)) cls += ' is-correct';
                  else if (n === selectedOpt) cls += ' is-wrong';
                }
                return `
                  <button class="${cls}" data-p-opt="${n}" ${answered ? 'disabled' : ''}>
                    <span class="opt-idx">${n}</span>
                    <span class="jp-text">${esc(opt)}</span>
                  </button>
                `;
              }).join('')}
            </div>

            ${answered ? `
              <div class="mg-feedback-drawer ${selectedOpt === Number(q.answer) ? 'is-ok' : 'is-ng'}" style="margin-top:16px">
                <div style="flex:1">
                  <div class="mg-fb-title">
                    ${selectedOpt === Number(q.answer) ? `${ICONS.check} Đối ứng chuẩn xác!` : (selectedOpt === -1 ? 'Hết giờ phản xạ!' : `${ICONS.x} Chưa tự nhiên — Đáp án chuẩn:`)}
                  </div>
                  <div class="jp-text" style="font-size:14.5px;font-weight:600;margin-top:4px">${esc(q.answer_text || (q.options || [])[q.answer - 1] || '')}</div>
                  ${q.explanation ? `<div class="mg-fb-note jp-text">${esc(q.explanation)}</div>` : ''}
                </div>
                <button class="btn btn-primary" id="phone-next">${turnIdx + 1 >= callTurns.length ? 'Kết thúc cuộc gọi →' : 'Lượt tiếp theo →'}</button>
              </div>
            ` : ''}
          </div>
        </div>
      `;

      if (!answered && st.soundEnabled !== false) {
        speakJapanese(callerLine);
      }

      container.querySelector('#mg-exit')?.addEventListener('click', () => { clearRuntime(); activeGame = null; renderHub(); });
      container.querySelector('#phone-tts')?.addEventListener('click', () => speakJapanese(callerLine));
      container.querySelectorAll('[data-p-opt]').forEach(b => {
        b.addEventListener('click', () => pickOption(Number(b.dataset.pOpt)));
      });
      container.querySelector('#phone-next')?.addEventListener('click', () => {
        if (turnIdx + 1 >= callTurns.length) {
          phase = 'done';
          draw();
        } else {
          turnIdx += 1;
          answered = false;
          selectedOpt = null;
          draw();
          startTurnTimer();
        }
      });
    }

    activeKeyHandler = (e) => {
      if (phase !== 'call') return;
      if (!answered && ['1', '2', '3', '4'].includes(e.key)) {
        const n = Number(e.key);
        if (n <= (callTurns[turnIdx]?.options?.length || 0)) { e.preventDefault(); pickOption(n); }
      } else if (answered && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault();
        container.querySelector('#phone-next')?.click();
      }
    };
    window.addEventListener('keydown', activeKeyHandler);

    draw();
  }

  // =========================================================================
  // GAME 3: ARCHITECTURAL SVG MANNER PUZZLE (上座・下座 5 Blueprints)
  // =========================================================================
  function launchMannerSvg() {
    clearRuntime();
    let idx = 0;
    let picked = null;
    let correctCount = 0;

    function draw() {
      if (idx >= MANNER_PUZZLES.length) {
        playLevelClearSfx();
        const xpEarned = Math.max(15, correctCount * 15);
        const res = store.recordMinigameScore('mannerBest', correctCount, xpEarned);
        container.innerHTML = `
          <div class="card mg-victory-card">
            <div class="hanko-seal ${correctCount >= 4 ? 'is-gold' : ''}">礼</div>
            <span class="pill pill-matcha">HOÀN THÀNH 5 SƠ ĐỒ TÁC PHONG</span>
            <h2 style="margin:10px 0 4px;font-family:var(--font-serif);font-size:26px">Đúng ${correctCount} / ${MANNER_PUZZLES.length} sơ đồ 上座・下座</h2>
            <div class="mg-victory-stats">
              <div class="mg-vstat"><div class="mg-vstat-val tabular">${correctCount}/5</div><div class="mg-vstat-lbl">${res.isNewBest ? 'Kỷ lục mới!' : 'Sơ đồ chuẩn'}</div></div>
              <div class="mg-vstat"><div class="mg-vstat-val tabular" style="color:var(--matcha)">+${xpEarned} XP</div><div class="mg-vstat-lbl">Điểm kinh nghiệm</div></div>
            </div>
            <div style="display:flex;justify-content:center;gap:10px;flex-wrap:wrap;margin-top:20px">
              <button class="btn" id="mg-back">${ICONS.arrowLeft} Về 4 Mini-game</button>
              <button class="btn btn-primary" id="mg-retry">${ICONS.refresh} Chơi lại 5 sơ đồ</button>
            </div>
          </div>
        `;
        container.querySelector('#mg-back')?.addEventListener('click', () => { activeGame = null; renderHub(); });
        container.querySelector('#mg-retry')?.addEventListener('click', () => launchMannerSvg());
        return;
      }

      const pz = MANNER_PUZZLES[idx];
      const isCorrect = picked === pz.correctSpot;

      container.innerHTML = `
        <div class="mg-arena-shell">
          <div class="mg-hud-bar">
            <button class="btn btn-sm" id="mg-exit">${ICONS.arrowLeft} Thoát</button>
            <div class="mg-hud-metrics">
              <div class="mg-metric-pill tone-indigo">
                <span class="mg-metric-lbl">SƠ ĐỒ</span>
                <strong class="mg-metric-val tabular">${idx + 1} / ${MANNER_PUZZLES.length}</strong>
              </div>
              <div class="mg-metric-pill tone-matcha">
                <span class="mg-metric-lbl">CHUẨN XÁC</span>
                <strong class="mg-metric-val tabular">${correctCount}</strong>
              </div>
            </div>
            <span class="pill">${esc(pz.title)}</span>
          </div>

          <div class="card mg-stage-card">
            <div style="text-align:center;margin-bottom:14px">
              <h3 style="margin:0 0 4px;font-family:var(--font-serif);font-size:20px">${esc(pz.prompt)}</h3>
              <p style="margin:0;font-size:13px;color:var(--muted)">Bấm trực tiếp vào một vòng tròn vị trí (A, B, C, D) trên bản vẽ:</p>
            </div>

            <div class="manner-svg-stage">
              <svg viewBox="0 0 400 250" class="manner-svg-canvas" role="img" aria-label="${esc(pz.title)}">
                ${pz.renderBg()}
                ${pz.spots.map(sp => {
                  let fill = 'var(--surface)';
                  let stroke = 'var(--indigo)';
                  let textColor = 'var(--ink)';
                  if (picked) {
                    if (sp.id === pz.correctSpot) {
                      fill = 'var(--matcha)'; stroke = 'var(--matcha)'; textColor = '#fff';
                    } else if (sp.id === picked) {
                      fill = 'var(--vermilion)'; stroke = 'var(--vermilion)'; textColor = '#fff';
                    }
                  }
                  return `
                    <g class="manner-spot ${picked ? 'is-locked' : ''}" data-spot="${sp.id}" style="cursor:${picked ? 'default' : 'pointer'}">
                      <circle cx="${sp.x}" cy="${sp.y}" r="23" fill="${fill}" stroke="${stroke}" stroke-width="2.2"/>
                      <text x="${sp.x}" y="${sp.y + 5}" text-anchor="middle" font-size="14" font-weight="800" fill="${textColor}">${esc(sp.id)}</text>
                      <text x="${sp.x}" y="${sp.y + 36}" text-anchor="middle" font-size="9.5" font-weight="600" fill="var(--ink-2)">${esc(picked ? sp.rank : sp.label)}</text>
                    </g>
                  `;
                }).join('')}
              </svg>
            </div>

            ${picked ? `
              <div class="mg-feedback-drawer ${isCorrect ? 'is-ok' : 'is-ng'}" style="margin-top:16px">
                <div style="flex:1">
                  <div class="mg-fb-title">${isCorrect ? `${ICONS.check} Chính xác! Bạn nắm vững phép lịch sự Nhật.` : `${ICONS.x} Chưa đúng — Vị trí chuẩn là ${pz.correctSpot}!`}</div>
                  <div class="mg-fb-note">${esc(pz.ruleVi)}</div>
                </div>
                <button class="btn btn-primary" id="manner-next">${idx + 1 >= MANNER_PUZZLES.length ? 'Xem kết quả →' : 'Sơ đồ tiếp theo →'}</button>
              </div>
            ` : ''}
          </div>
        </div>
      `;

      container.querySelector('#mg-exit')?.addEventListener('click', () => { activeGame = null; renderHub(); });
      if (!picked) {
        container.querySelectorAll('[data-spot]').forEach(g => {
          g.addEventListener('click', () => {
            picked = g.dataset.spot;
            if (picked === pz.correctSpot) {
              correctCount += 1;
              playCorrectSfx();
            } else {
              playWrongSfx();
            }
            draw();
          });
        });
      }
      container.querySelector('#manner-next')?.addEventListener('click', () => {
        idx += 1;
        picked = null;
        draw();
      });
    }

    draw();
  }

  // =========================================================================
  // GAME 4: PRO MAIL CLIENT RED-PEN PROOFREADER (With Vermilion Hanko Seal)
  // =========================================================================
  function launchEmailRedpen() {
    clearRuntime();
    let caseIdx = 0;
    let fixedMap = {};
    let activeBugId = null;
    let completedEmails = 0;

    function draw() {
      if (caseIdx >= EMAIL_REDPEN_CASES.length) {
        playLevelClearSfx();
        const xpEarned = Math.max(20, completedEmails * 20);
        const res = store.recordMinigameScore('emailBest', completedEmails, xpEarned);
        container.innerHTML = `
          <div class="card mg-victory-card">
            <div class="hanko-seal is-gold">認</div>
            <span class="pill pill-matcha">HOÀN THÀNH SOI LỖI EMAIL CÔNG SỞ</span>
            <h2 style="margin:10px 0 4px;font-family:var(--font-serif);font-size:26px">Đã duyệt &amp; gửi chuẩn ${completedEmails} / ${EMAIL_REDPEN_CASES.length} bức thư</h2>
            <div class="mg-victory-stats">
              <div class="mg-vstat"><div class="mg-vstat-val tabular">${completedEmails}/4</div><div class="mg-vstat-lbl">${res.isNewBest ? 'Kỷ lục mới!' : 'Thư chuẩn BJT'}</div></div>
              <div class="mg-vstat"><div class="mg-vstat-val tabular" style="color:var(--matcha)">+${xpEarned} XP</div><div class="mg-vstat-lbl">Điểm kinh nghiệm</div></div>
            </div>
            <div style="display:flex;justify-content:center;gap:10px;flex-wrap:wrap;margin-top:20px">
              <button class="btn" id="mg-back">${ICONS.arrowLeft} Về 4 Mini-game</button>
              <button class="btn btn-primary" id="mg-retry">${ICONS.refresh} Chơi lại 4 Email</button>
            </div>
          </div>
        `;
        container.querySelector('#mg-back')?.addEventListener('click', () => { activeGame = null; renderHub(); });
        container.querySelector('#mg-retry')?.addEventListener('click', () => launchEmailRedpen());
        return;
      }

      const item = EMAIL_REDPEN_CASES[caseIdx];
      const bugs = item.segments.filter(s => s.type === 'bug');
      const fixedCount = bugs.filter(b => fixedMap[b.id]).length;
      const allFixed = fixedCount === bugs.length;
      const activeBug = bugs.find(b => b.id === activeBugId) || null;

      container.innerHTML = `
        <div class="mg-arena-shell">
          <div class="mg-hud-bar">
            <button class="btn btn-sm" id="mg-exit">${ICONS.arrowLeft} Thoát</button>
            <div class="mg-hud-metrics">
              <div class="mg-metric-pill tone-indigo">
                <span class="mg-metric-lbl">EMAIL</span>
                <strong class="mg-metric-val tabular">${caseIdx + 1} / ${EMAIL_REDPEN_CASES.length}</strong>
              </div>
              <div class="mg-metric-pill ${allFixed ? 'tone-matcha' : 'tone-ocher'}">
                <span class="mg-metric-lbl">ĐÃ SỬA LỖI</span>
                <strong class="mg-metric-val tabular">${fixedCount} / ${bugs.length}</strong>
              </div>
            </div>
            <span class="pill">${esc(item.title)}</span>
          </div>

          <div class="card mail-client-window">
            <div class="mail-window-bar">
              <div class="mail-dots"><span></span><span></span><span></span></div>
              <div class="mail-window-title">BJT Business Mail Studio — Soạn thảo &amp; Duyệt thư</div>
              <div class="mail-bug-dots">
                ${bugs.map(b => `<span class="mail-bdot ${fixedMap[b.id] ? 'fixed' : ''}" title="${fixedMap[b.id] ? 'Đã sửa chuẩn' : 'Còn lỗi kính ngữ'}"></span>`).join('')}
              </div>
            </div>

            <div class="email-redpen-header">
              <div><span class="email-field-lbl">宛先</span> <span class="jp-text">${esc(item.to)}</span></div>
              <div><span class="email-field-lbl">件名</span> <strong class="jp-text">${esc(item.subject)}</strong></div>
            </div>

            <div class="email-redpen-body jp-text" style="position:relative">
              ${allFixed ? `<div class="mail-hanko-stamp">承認済</div>` : ''}
              ${item.segments.map(seg => {
                if (seg.type === 'text') return esc(seg.text).replace(/\n/g, '<br>');
                if (fixedMap[seg.id]) {
                  return `<span class="redpen-fixed"><del>${esc(seg.ng)}</del> <strong>${esc(seg.ok)}</strong></span>`;
                }
                return `<button class="redpen-bug ${activeBugId === seg.id ? 'is-selected' : ''}" data-bug="${seg.id}">${esc(seg.ng)}</button>`;
              }).join('')}
            </div>

            ${activeBug && !fixedMap[activeBug.id] ? `
              <div class="redpen-picker">
                <div style="font-size:13px;font-weight:700;color:var(--vermilion);margin-bottom:10px">
                  Bút đỏ: Chọn cụm chuẩn BJT thay cho 「${esc(activeBug.ng)}」:
                </div>
                <div style="display:flex;flex-direction:column;gap:8px">
                  ${shuffle(activeBug.choices).map((ch, idx) => `
                    <button class="btn redpen-choice-btn jp-text" data-fix-choice="${esc(ch)}">
                      <span class="opt-idx" style="margin-right:8px">${idx + 1}</span> ${esc(ch)}
                    </button>
                  `).join('')}
                </div>
              </div>
            ` : `
              <div class="mg-stage-hint" style="margin-top:14px;text-align:left">
                ${allFixed
                  ? '<strong style="color:var(--matcha)">✓ Đã đóng dấu duyệt chuẩn BJT! Bạn có thể bấm nút 送信 (Gửi thư) bên dưới.</strong>'
                  : 'Bấm trực tiếp vào các cụm gạch nét đứt màu đỏ trong nội dung thư để sửa thành kính ngữ chuẩn.'}
              </div>
            `}

            <div style="display:flex;justify-content:flex-end;gap:10px;margin-top:16px">
              <button class="btn btn-primary" id="redpen-send" ${allFixed ? '' : 'disabled'}>
                ${ICONS.mail} 送信 (Gửi thư chuẩn) →
              </button>
            </div>
          </div>
        </div>
      `;

      container.querySelector('#mg-exit')?.addEventListener('click', () => { activeGame = null; renderHub(); });
      container.querySelectorAll('[data-bug]').forEach(btn => {
        btn.addEventListener('click', () => {
          activeBugId = btn.dataset.bug;
          draw();
        });
      });
      container.querySelectorAll('[data-fix-choice]').forEach(btn => {
        btn.addEventListener('click', () => {
          if (!activeBug) return;
          if (btn.dataset.fixChoice === activeBug.ok) {
            fixedMap[activeBug.id] = true;
            activeBugId = null;
            playCorrectSfx();
            showToast(`Chuẩn! ${activeBug.tipVi}`);
            draw();
          } else {
            playWrongSfx();
            showToast('Cụm này vẫn chưa đủ trang trọng — thử chọn lại nhé!');
          }
        });
      });
      container.querySelector('#redpen-send')?.addEventListener('click', () => {
        completedEmails += 1;
        caseIdx += 1;
        fixedMap = {};
        activeBugId = null;
        playCorrectSfx();
        draw();
      });
    }

    draw();
  }

  function launchGame(id) {
    activeGame = id;
    const allIds = ['keigo_blitz', 'phone_sim', 'manner_svg', 'email_redpen', 'exec_roleplay', 'chart_briefing', 'voice_duel'];
    setFocusTheater(allIds.includes(id));
    const exitToHub = () => { activeGame = null; renderHub(); };
    if (id === 'exec_roleplay') { clearRuntime(); flagshipCleanup = launchExecRoleplay(container, exitToHub); }
    else if (id === 'chart_briefing') { clearRuntime(); flagshipCleanup = launchChartBriefing(container, exitToHub); }
    else if (id === 'voice_duel') { clearRuntime(); flagshipCleanup = launchVoiceDuel(container, exitToHub); }
    else if (id === 'keigo_blitz') launchKeigoBlitz();
    else if (id === 'phone_sim') launchPhoneSim();
    else if (id === 'manner_svg') launchMannerSvg();
    else if (id === 'email_redpen') launchEmailRedpen();
    else renderHub();
  }

  if (activeGame) launchGame(activeGame);
  else renderHub();

  return () => {
    clearRuntime();
    setFocusTheater(false);
  };
}
