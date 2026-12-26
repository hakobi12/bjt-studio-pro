// 3 Flagship Pro Interactive Games (BJT Studio Pro v38)
// 1) exec_roleplay   — Đàm phán & Xử lý Khủng hoảng Tokyo (Branching 3-turn + Live Partner Trust Meter 0–100%)
// 2) chart_briefing  — Phòng Họp Chốt Số Liệu Part 2 (Interactive Clickable SVG Charts + 2-Speaker TTS)
// 3) voice_duel      — Đấu Phản Xạ Nói Kính Ngữ qua Mic (SpeechRecognition ja-JP + Speed-Tile fallback)

import { ICONS } from '../core/icons.js';
import { store, showToast } from '../core/store.js';
import { speakJapanese } from '../core/audioPlayer.js';
import { playCorrectSfx, playWrongSfx, playLevelClearSfx } from '../core/sfx.js';
import { requirePro } from '../core/paywall.js';

function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
}

export const FLAGSHIP_CATALOG = [
  {
    id: 'exec_roleplay',
    title: 'Đàm phán & Xử lý Khủng hoảng',
    badge: '5 Kịch bản rẽ nhánh',
    desc: 'Đối thoại 3 lượt cùng Sếp / Khách VIP Tokyo. Giữ Thanh Tín Nhiệm trên 80% để đạt hạng S.',
    icon: 'handshake',
    accent: 'matcha',
    statKey: 'roleplayBest',
    unit: '%'
  },
  {
    id: 'chart_briefing',
    title: 'Phòng Họp Số Liệu (Part 2)',
    badge: '5 Biểu đồ SVG',
    desc: 'Nghe cuộc họp Nam–Nữ thảo luận doanh số/lịch trình rồi bấm trực tiếp lên thanh biểu đồ chuẩn.',
    icon: 'chart',
    accent: 'indigo',
    statKey: 'chartBest',
    unit: '/5'
  },
  {
    id: 'voice_duel',
    title: 'Đấu Phản Xạ Nói qua Mic',
    badge: 'Nhận diện JA-JP',
    desc: 'Đọc trực tiếp câu Kính ngữ vào Mic để chấm % độ khớp chuẩn (kèm chế độ xếp chữ nếu không dùng Mic).',
    icon: 'mic',
    accent: 'ocher',
    statKey: 'voiceBest',
    unit: '%'
  }
];

// =========================================================================
// 1. EXECUTIVE ROLEPLAY SCENARIOS (Live Partner Trust Meter)
// =========================================================================
const ROLEPLAY_SCENARIOS = [
  {
    id: 'rp1',
    title: 'Báo cáo dự án trễ deadline với Giám đốc',
    partner: '山田 部長 (Giám đốc Dự án)',
    avatar: '山',
    voice: 'male',
    company: '本社・開発部',
    turns: [
      {
        partnerLine: '明日の顧客提出資料、もう最終確認は終わったかな？',
        choices: [
          { text: '申し訳ございません。実は一部データに不備が見つかり、本日中の修正が必要でございます。', delta: 20, mood: 'Đánh giá cao tính thẳng thắn', tipVi: 'Chuẩn ホウレンソウ: báo xấu sớm nhất + xin lỗi lịch sự ngay câu đầu bằng 申し訳ございません.' },
          { text: 'だいたい終わっていますが、もう少しだけ確認したいところがあります。', delta: 0, mood: 'Hơi nghi ngờ', tipVi: 'Mơ hồ 「だいたい」 là điều tối kỵ trong văn hóa Nhật — dễ gây hiểu lầm tiến độ.' },
          { text: 'すみません、忙しすぎてまだ全然終わっていません。', delta: -25, mood: 'Không hài lòng', tipVi: 'Dùng すみません + đổ lỗi 「忙しすぎて」 làm mất hẳn tín nhiệm cấp trên.' }
        ]
      },
      {
        partnerLine: 'なるほど。で、具体的にいつまでに完成する見込みなんだ？',
        choices: [
          { text: '本日18時までに修正を終え、18時半にはご査収いただけるよう提出いたします。', delta: 20, mood: 'Yên tâm & Tin tưởng', tipVi: 'Luôn chốt mốc giờ cụ thể + dùng từ chuẩn J1 「ご査収いただけるよう」.' },
          { text: 'できるだけ早くできるように頑張ります。', delta: -10, mood: 'Lo lắng', tipVi: '「できるだけ早く」 không có cam kết định lượng nên khiến sếp bất an.' },
          { text: '明日の朝までには出せると思います。', delta: -20, mood: 'Căng thẳng', tipVi: 'Không chốt chắc chắn và trễ sát giờ nộp khách.' }
        ]
      },
      {
        partnerLine: 'わかった。今後の再発防止策はどう考えている？',
        choices: [
          { text: 'ダブルチェックの工程を標準化し、提出2日前にチーム内で最終レビューを行います。', delta: 15, mood: 'Rất hài lòng (Chuẩn J1+)', tipVi: 'Giải pháp có hệ thống (quy trình + mốc thời gian) ghi điểm tuyệt đối trong doanh nghiệp Nhật.' },
          { text: 'これからはもっと気をつけて確認します。', delta: -5, mood: 'Chưa thuyết phục', tipVi: 'Chỉ hứa suông 「気をつけます」 không được đánh giá cao ở cấp quản lý Nhật.' },
          { text: '担当者のミスなので、その人に注意しておきます。', delta: -25, mood: 'Thất vọng', tipVi: 'Đổ lỗi cho cá nhân trước mặt cấp trên làm giảm điểm lãnh đạo nghiêm trọng.' }
        ]
      }
    ]
  },
  {
    id: 'rp2',
    title: 'Từ chối khéo yêu cầu giảm giá 20% của Khách VIP',
    partner: '佐藤 課長 (Khách hàng VIP)',
    avatar: '佐',
    voice: 'female',
    company: '株式会社ネクスト',
    turns: [
      {
        partnerLine: '今回の大口契約、思い切って20％ほど値引きしていただけませんか。',
        choices: [
          { text: 'いつもご愛顧いただきありがとうございます。恐れ入りますが、20％のお値引きは誠に厳しい状況でございます。', delta: 20, mood: 'Cảm nhận được sự tôn trọng', tipVi: 'Cấu trúc vàng khi từ chối: Cảm ơn → Cushion word 「恐れ入りますが」 → Khẳng định nhẹ nhàng 「厳しい状況」.' },
          { text: '20％は絶対に無理です。赤字になってしまいます。', delta: -25, mood: 'Khó chịu', tipVi: 'Từ chối trực diện 「絶対に無理」 làm đứt gãy quan hệ thương lượng.' },
          { text: 'ちょっと上司に聞いてみないと分かりません。', delta: -5, mood: 'Hụt hẫng', tipVi: 'Không thể hiện thiện chí trân trọng khách trước khi đưa ra hướng xử lý.' }
        ]
      },
      {
        partnerLine: 'そうですか。予算の上限があるので、少し困りましたね……。',
        choices: [
          { text: 'お値引きに代わり、保守サポート6か月無償または分割納品のご提案はいかがでしょうか。', delta: 20, mood: 'Hào hứng cân nhắc', tipVi: 'Đỉnh cao đàm phán BJT J1+: đưa phương án thay thế (代替案) bảo vệ giá mà vẫn có lợi cho khách.' },
          { text: 'どこも値上げしているので、ご理解ください。', delta: -15, mood: 'Xa cách', tipVi: 'Đẩy trách nhiệm thông cảm sang khách không tạo ra giải pháp.' },
          { text: 'それでは今回は契約を見送りましょうか。', delta: -25, mood: 'Chấm dứt đàm phán', tipVi: 'Buông bỏ thương lượng quá sớm khi khách chưa hề muốn hủy.' }
        ]
      },
      {
        partnerLine: '保守サポート無償は魅力的ですね。社内でも検討してみます。',
        choices: [
          { text: 'ありがとうございます。本日の夕方に改定お見積書をお送りいたしますので、ご検討のほどよろしくお願い申し上げます。', delta: 15, mood: 'Hài lòng tuyệt đối', tipVi: 'Chốt ngay bước tiếp theo (Next Action) rõ ràng + cảm ơn trang trọng.' },
          { text: 'では、決まったらまた連絡ください。', delta: -10, mood: 'Bình thường', tipVi: 'Thụ động chờ đợi; chuyên gia J1+ luôn chủ động hẹn gửi báo giá điều chỉnh.' },
          { text: 'これで絶対に契約してくださいね。', delta: -20, mood: 'Áp lực khó chịu', tipVi: 'Ép buộc khách 「絶対に」 phá vỡ thiện cảm vừa xây được.' }
        ]
      }
    ]
  },
  {
    id: 'rp3',
    title: 'Xử lý sự cố giao nhầm hàng gấp',
    partner: '高橋 様 (Khách hàng đang bực)',
    avatar: '高',
    voice: 'male',
    company: 'グローバル商事',
    turns: [
      {
        partnerLine: '先ほど届いた商品、注文した型番と違うんですけど！明日の展示会で使うんですよ。',
        choices: [
          { text: '大変申し訳ございません。多大なるご迷惑をおかけし、深くお詫び申し上げます。', delta: 20, mood: 'Hạ nhiệt đáng kể', tipVi: 'Nguyên tắc xử lý khiếu nại #1: Xin lỗi vô điều kiện trước, tuyệt đối chưa thanh minh lý do.' },
          { text: 'え、本当ですか？倉庫の人が間違えたと思います。', delta: -25, mood: 'Cực kỳ tức giận', tipVi: 'Đổ lỗi cho bộ phận kho ngay khi khách đang bức xúc là đại kỵ.' },
          { text: 'すみません、確認するので待ってください。', delta: -15, mood: 'Vẫn bực bội', tipVi: '「すみません」 quá nhẹ và 「待ってください」 thiếu khiêm nhường.' }
        ]
      },
      {
        partnerLine: '謝るだけじゃ困ります。明日の朝までに間に合いますか？',
        choices: [
          { text: 'ただいま在庫を確保いたしました。本日中に弊社スタッフが直接お届けできるよう手配いたします。', delta: 20, mood: 'Nhẹ nhõm & Tin tưởng', tipVi: 'Chủ động hành động khẩn cấp (giao trực tiếp) chứng minh tinh thần trách nhiệm cao.' },
          { text: '宅配便の都合なので、明日に間に合うか分かりません。', delta: -25, mood: 'Mất niềm tin hoàn toàn', tipVi: 'Khách cần giải pháp ngay, không muốn nghe lý do bất khả kháng.' },
          { text: '来週なら送れるんですが……いかがでしょうか。', delta: -20, mood: 'Bế tắc', tipVi: 'Lịch không đáp ứng được nhu cầu trưng bày ngày mai của khách.' }
        ]
      },
      {
        partnerLine: '直接届けていただけるなら助かります。よろしくお願いいたします。',
        choices: [
          { text: '畏まりました。出発時と到着30分前に改めてお電話にてご連絡申し上げます。', delta: 15, mood: 'Rất ấn tượng (Chuẩn VIP)', tipVi: 'Báo trước mốc liên hệ tiếp theo để khách hoàn toàn an tâm.' },
          { text: 'はい、了解です。後で行きます。', delta: -15, mood: 'Thiếu chuyên nghiệp', tipVi: 'Dùng 「了解」 và nói quá suồng sã với khách VIP.' },
          { text: 'では、着払いで送りますので受け取ってください。', delta: -25, mood: 'Phản cảm', tipVi: 'Lỗi phía mình nhưng lại bắt khách chịu phí ship là điều không thể chấp nhận.' }
        ]
      }
    ]
  },
  {
    id: 'rp4',
    title: 'Phản biện khéo đề xuất của Trưởng phòng',
    partner: '鈴木 部長 (Trưởng phòng Kinh doanh)',
    avatar: '鈴',
    voice: 'male',
    company: '社内会議室',
    turns: [
      {
        partnerLine: '新商品の発売、準備を急いで来週に前倒ししようと思うんだけど、どうかな？',
        choices: [
          { text: '早期発売のご方針は承知いたしました。ただ、品質検証の観点からも2週間の確保をご検討いただけませんでしょうか。', delta: 20, mood: 'Sẵn sàng lắng nghe', tipVi: 'Công thức phản biện Nhật: Ghi nhận ý sếp trước → 用 「ただ〜」 đưa rủi ro khách quan + đề xuất mềm.' },
          { text: 'それは無謀です。絶対に間に合わないので反対します。', delta: -25, mood: 'Phản ứng gay gắt', tipVi: 'Phủ định gay gắt trước mặt cuộc họp làm sếp mất thể diện.' },
          { text: 'はい、部長がおっしゃる通りでいいと思います。', delta: -10, mood: 'Bỏ sót rủi ro chất lượng', tipVi: 'Đồng ý mù quáng khi biết rõ có rủi ro chất lượng cũng bị trừ điểm.' }
        ]
      },
      {
        partnerLine: 'ふむ、競合の動きが速いから遅らせたくない気持ちもあるんだが……。',
        choices: [
          { text: 'おっしゃる通りでございます。先に一部顧客向け先行発表を行い、本発売を2週間後とする折衷案はいかがでしょうか。', delta: 20, mood: 'Rất tán thành', tipVi: 'Giải pháp dung hòa (折衷案) giải quyết cả tốc độ thị trường lẫn an toàn chất lượng!' },
          { text: '競合より品質の方が大事なので待つべきです。', delta: -10, mood: 'Cứng nhắc', tipVi: 'Áp đặt quan điểm 「べきです」 với cấp trên.' },
          { text: 'じゃあ来週発売で、バグが出たら後から直しましょう。', delta: -20, mood: 'Lo ngại uy tín', tipVi: 'Hy sinh uy tín sản phẩm khi chưa cân nhắc phương án an toàn.' }
        ]
      },
      {
        partnerLine: 'なるほど、先行発表という手はあるな。すぐに企画案をまとめてくれ。',
        choices: [
          { text: '承知いたしました。明日午前中にスケジュール案を共有いたしますので、ご指導のほどお願いいたします。', delta: 15, mood: 'Tin cậy tuyệt đối', tipVi: 'Nhận việc gọn gàng + nêu mốc bàn giao + thái độ cầu thị.' },
          { text: '了解しました。暇なときに作っておきます。', delta: -25, mood: 'Không hài lòng', tipVi: 'Dùng 「了解」 và 「暇なとき」 cực kỳ thiếu nghiêm túc.' },
          { text: '一人で大変なので誰か手伝わせてください。', delta: -10, mood: 'Thiếu chủ động', tipVi: 'Nên báo cáo dự thảo trước rồi xin phân bổ nguồn lực hợp lý.' }
        ]
      }
    ]
  },
  {
    id: 'rp5',
    title: 'Đón Chủ tịch đối tác vào phòng họp',
    partner: '林 社長 (Chủ tịch Đối tác)',
    avatar: '林',
    voice: 'male',
    company: '応接室・エレベーター',
    turns: [
      {
        partnerLine: '本日はよろしくお願いいたします。林でございます。',
        choices: [
          { text: 'お越しいただき誠にありがとうございます。担当の田中と申します。会議室へご案内いたします。', delta: 20, mood: 'Ấn tượng đầu xuất sắc', tipVi: 'Chuẩn tiếp đón: Cảm ơn → Xưng tên 「と申します」 → Dẫn đường bằng khiêm nhường ngữ 「ご案内いたします」.' },
          { text: 'どうも、田中です。ついて来てください。', delta: -25, mood: 'Ngạc nhiên vì thất lễ', tipVi: 'Thiếu kính ngữ cơ bản khi tiếp khách cấp cao.' },
          { text: 'こちらこそ。会議室は5階ですので勝手に行ってください。', delta: -25, mood: 'Rất bất lịch sự', tipVi: 'Không bao giờ để khách VIP tự đi tìm phòng.' }
        ]
      },
      {
        partnerLine: '（応接室に到着）立派な会議室ですね。',
        choices: [
          { text: '恐れ入ります。奥のお席へどうぞおかけくださいませ。弊社社長の山本はまもなく参ります。', delta: 20, mood: 'Thoải mái & Hài lòng', tipVi: 'Mời ngồi 上座 (奥のお席) + nói về sếp mình dùng 参ります (khiêm nhường, không dùng いらっしゃいます).' },
          { text: 'どうぞお座りください。山本社長はすぐいらっしゃいます。', delta: -15, mood: 'Hơi lấn cấn kính ngữ', tipVi: 'Bẫy ウチ・ソト: trước mặt khách không nâng sếp mình bằng 「山本社長・いらっしゃいます」!' },
          { text: '入口に近い席に座ってください。', delta: -25, mood: 'Sai phép lịch sự', tipVi: 'Ghế gần cửa là 下座 dành cho chủ nhà.' }
        ]
      },
      {
        partnerLine: 'ありがとうございます。では少し待たせていただきます。',
        choices: [
          { text: 'ただいまお飲み物をお持ちいたしますので、今しばらくお待ちくださいませ。', delta: 15, mood: 'Chuẩn hiếu khách Omotenashi', tipVi: 'Kết nối chu đáo bằng phục vụ nước (お飲み物をお持ちいたします).' },
          { text: 'はい、ここでじっとしていてください。', delta: -25, mood: 'Phản cảm', tipVi: '「じっとしていて」 mang sắc thái mệnh lệnh trẻ con.' },
          { text: 'お茶は自分で冷蔵庫から取ってください。', delta: -25, mood: 'Thất lễ nghiêm trọng', tipVi: 'Trái hoàn toàn văn hóa tiếp khách Nhật Bản.' }
        ]
      }
    ]
  }
];

// =========================================================================
// 2. PART 2 INTERACTIVE SVG CHART BRIEFINGS (聴読解)
// =========================================================================
const CHART_CASES = [
  {
    id: 'ch1',
    title: 'Doanh số 4 Quý (四半期売上推移)',
    prompt: 'Nghe cuộc họp Nam–Nữ rồi bấm trực tiếp lên CỘT QUÝ đạt mục tiêu tăng trưởng cao nhất nhưng bị chi phí vượt kế hoạch!',
    script: [
      { sp: '男', voice: 'male', text: '今年の第1四半期から第4四半期の売上を見てみましょう。' },
      { sp: '女', voice: 'female', text: '第2四半期は好調でしたが、第3四半期が一番売上を伸ばしましたね。ただ広告費が大幅に増えました。' },
      { sp: '男', voice: 'male', text: 'ええ、第4四半期は落ち着いていますから、利益率の見直しが必要なのは第3四半期ですね。' }
    ],
    correctId: 'Q3',
    keywords: ['売上を伸ばす (tăng doanh số)', '大幅に増える (tăng mạnh)', '見直し (xem xét lại)'],
    ruleVi: 'Trong hội thoại, Q3 có doanh thu cao nhất nhưng chi phí quảng cáo tăng mạnh nhất → cần xem xét lại biên lợi nhuận.',
    type: 'bars',
    items: [
      { id: 'Q1', label: 'Q1', val: 48, sub: '48億' },
      { id: 'Q2', label: 'Q2', val: 72, sub: '72億' },
      { id: 'Q3', label: 'Q3', val: 95, sub: '95億' },
      { id: 'Q4', label: 'Q4', val: 64, sub: '64億' }
    ]
  },
  {
    id: 'ch2',
    title: 'Đánh giá 4 Nhà cung cấp (仕入先比較)',
    prompt: 'Nghe trưởng phòng chọn đối tác rồi bấm trực tiếp vào DÒNG CÔNG TY đáp ứng đủ điều kiện: giao dưới 5 ngày & đạt chuẩn ISO!',
    script: [
      { sp: '女', voice: 'female', text: '4社の見積もりが揃いましたが、今回は納期が5日以内でISO認証取得が必須条件です。' },
      { sp: '男', voice: 'male', text: 'A社は安いが7日かかる。C社はISOが未取得。となると、条件を満たして価格も納得できるのはB社ですね。' }
    ],
    correctId: 'B',
    keywords: ['納期が5日以内 (giao trong 5 ngày)', '必須条件 (điều kiện bắt buộc)', '未取得 (chưa có)'],
    ruleVi: 'A giao 7 ngày (loại), C chưa có ISO (loại), D giá quá cao → chỉ B (4 ngày, có ISO, giá hợp lý) đạt chuẩn.',
    type: 'table',
    headers: ['Nhà cung cấp', 'Giá', 'Giao hàng', 'ISO'],
    items: [
      { id: 'A', cols: ['A社', '¥100万', '7日', 'あり'] },
      { id: 'B', cols: ['B社', '¥115万', '4日', 'あり'] },
      { id: 'C', cols: ['C社', '¥108万', '3日', 'なし'] },
      { id: 'D', cols: ['D社', '¥148万', '2日', 'あり'] }
    ]
  },
  {
    id: 'ch3',
    title: 'Biểu đồ Thị phần 4 Chi nhánh (支店別シェア)',
    prompt: 'Nghe báo cáo khu vực rồi bấm chọn CHI NHÁNH đang bị sụt giảm (落ち込む) nhưng vẫn chiếm trên 20%!',
    script: [
      { sp: '男', voice: 'male', text: '東京支店は42％で横ばい、名古屋は急成長で18％に達しました。' },
      { sp: '女', voice: 'female', text: '一方で大阪支店は昨年より落ち込んで25％になっていますね。早急なてこ入れが必要です。' }
    ],
    correctId: 'OSAKA',
    keywords: ['横ばい (đi ngang)', '急成長 (tăng trưởng nhanh)', '落ち込む (sụt giảm)', 'てこ入れ (chấn chỉnh/thúc đẩy)'],
    ruleVi: 'Tokyo đi ngang (42%), Nagoya tăng mạnh (18%), Fukuoka ổn định (15%) → Osaka giảm xuống còn 25% (>20%).',
    type: 'bars',
    items: [
      { id: 'TOKYO', label: '東京', val: 84, sub: '42%' },
      { id: 'OSAKA', label: '大阪', val: 50, sub: '25%' },
      { id: 'NAGOYA', label: '名古屋', val: 36, sub: '18%' },
      { id: 'FUKUOKA', label: '福岡', val: 30, sub: '15%' }
    ]
  },
  {
    id: 'ch4',
    title: 'Lịch trình Ra mắt Sản phẩm (スケジュール)',
    prompt: 'Nghe trao đổi thay đổi lịch rồi bấm chọn GIAI ĐOẠN được đẩy lên sớm hơn (前倒し)!',
    script: [
      { sp: '女', voice: 'female', text: '試作品の製造は予定通り来週月曜からです。ただ、社内テストは3日ほど前倒しすることになりました。' },
      { sp: '男', voice: 'male', text: '了解です。広告配信と最終出荷の予定はそのままで大丈夫ですね。' }
    ],
    correctId: 'TEST',
    keywords: ['予定通り (đúng kế hoạch)', '前倒し (đẩy lịch lên sớm)', 'そのまま (giữ nguyên)'],
    ruleVi: '「前倒し」 (đẩy sớm) là từ khóa cực hay thi BJT Part 2 — giai đoạn được dời sớm là 社内テスト (Kiểm thử nội bộ).',
    type: 'table',
    headers: ['Giai đoạn', 'Kế hoạch cũ', 'Trạng thái'],
    items: [
      { id: 'PROTO', cols: ['試作品製造', '10/01〜', '予定通り'] },
      { id: 'TEST', cols: ['社内テスト', '10/10〜', '要確認'] },
      { id: 'AD', cols: ['広告配信', '10/20〜', 'そのまま'] },
      { id: 'SHIP', cols: ['最終出荷', '11/01〜', 'そのまま'] }
    ]
  },
  {
    id: 'ch5',
    title: 'Phân bổ Ngân sách Q4 (予算配分)',
    prompt: 'Nghe giám đốc tài chính chốt ngân sách rồi bấm vào HẠNG MỤC bị tạm hoãn (見送る) sang quý sau!',
    script: [
      { sp: '男', voice: 'male', text: '来期の予算配分ですが、システム投資と人材採用は最優先で進めます。' },
      { sp: '女', voice: 'female', text: 'ではオフィス改装の予算はどうしましょうか？' },
      { sp: '男', voice: 'male', text: '改装は今期は見送って、次の期に改めて検討しましょう。' }
    ],
    correctId: 'OFFICE',
    keywords: ['最優先 (ưu tiên số 1)', '見送る (tạm hoãn/gác lại)', '改めて検討 (xem xét lại sau)'],
    ruleVi: 'Hệ thống & Tuyển dụng được ưu tiên hàng đầu; 「オフィス改装」(Cải tạo văn phòng) bị 「見送る」(tạm hoãn sang kỳ sau).',
    type: 'bars',
    items: [
      { id: 'SYS', label: 'IT投資', val: 88, sub: '44%' },
      { id: 'HR', label: '採用', val: 56, sub: '28%' },
      { id: 'MKT', label: '販促', val: 36, sub: '18%' },
      { id: 'OFFICE', label: '改装', val: 20, sub: '10%' }
    ]
  }
];

// =========================================================================
// 3. VOICE KEIGO DUEL (ja-JP SpeechRecognition + Fallback Tile Mode)
// =========================================================================
const VOICE_PROMPTS = [
  { id: 'v1', scene: 'Nhấc máy điện thoại công ty', partner: 'プルルル……（電話が鳴っています）', target: 'はい、ABC商事営業部でございます。', keywords: ['営業部', 'でございます'] },
  { id: 'v2', scene: 'Tự giới thiệu lần đầu gặp khách', partner: 'はじめまして。ネクストの佐藤と申します。', target: 'はじめてお目にかかります。田中と申します。', keywords: ['お目にかかります', '申します'] },
  { id: 'v3', scene: 'Báo sếp mình đi vắng trước mặt khách', partner: '鈴木部長はいらっしゃいますか？', target: 'あいにく鈴木はただいま席を外しております。', keywords: ['あいにく', '席を外して', 'おります'] },
  { id: 'v4', scene: 'Nhận yêu cầu từ khách hàng', partner: '明日までに見積書をお願いできますか？', target: 'かしこまりました。明日中にお送りいたします。', keywords: ['かしこまりました', 'お送りいたします'] },
  { id: 'v5', scene: 'Xin lỗi khách khi giao chậm', partner: '注文した商品がまだ届いていないんですが。', target: '大変申し訳ございません。すぐに確認いたします。', keywords: ['申し訳ございません', '確認いたします'] }
];

function scoreTranscript(spoken, target, keywords) {
  const norm = s => String(s || '').replace(/[\s、。！？・「」]/g, '');
  const sp = norm(spoken);
  const tg = norm(target);
  if (!sp) return 0;
  let kwHits = 0;
  for (const kw of keywords) {
    if (sp.includes(norm(kw))) kwHits += 1;
  }
  const kwScore = keywords.length ? (kwHits / keywords.length) * 65 : 50;
  let charHits = 0;
  const chars = new Set(tg.split(''));
  for (const ch of chars) if (sp.includes(ch)) charHits += 1;
  const charScore = chars.size ? (charHits / chars.size) * 35 : 0;
  return Math.min(100, Math.round(kwScore + charScore));
}

// =========================================================================
// LAUNCHERS
// =========================================================================
export function launchExecRoleplay(container, onExit) {
  let scIdx = 0;
  let turnIdx = 0;
  let trust = 60;
  let chosen = null;
  let history = [];
  let finished = false;
  const isPro = store.isPro();

  function drawScenarioSelect() {
    container.innerHTML = `
      <div class="mg-arena-shell">
        <div class="mg-hud-bar">
          <button class="btn btn-sm" id="rp-exit">${ICONS.arrowLeft} Về Phòng Game</button>
          <span class="pill pill-matcha">5 Kịch bản Đàm phán Tokyo</span>
        </div>
        <div class="card" style="padding:24px">
          <h2 style="margin:0 0 6px;font-size:21px;font-weight:800">Chọn kịch bản Đàm phán &amp; Xử lý Khủng hoảng</h2>
          <p style="margin:0 0 16px;font-size:14px;color:var(--muted)">Mỗi kịch bản gồm 3 lượt đối thoại thực tế. Kịch bản #1 miễn phí; #2–#5 mở trong Gói PRO.</p>
          <div style="display:flex;flex-direction:column;gap:10px">
            ${ROLEPLAY_SCENARIOS.map((sc, i) => {
              const locked = i > 0 && !isPro;
              return `
                <button class="dash-bento-card" data-rp-pick="${i}" style="padding:14px 16px">
                  <span class="dash-bento-icon ${locked ? '' : 'tone-matcha'}">${locked ? ICONS.lock : ICONS.handshake}</span>
                  <div class="dash-bento-body">
                    <strong>#${i + 1} • ${esc(sc.title)} ${locked ? '<span class="pill pill-ocher" style="margin-left:6px">PRO</span>' : ''}</strong>
                    <span>${esc(sc.partner)} • ${esc(sc.company)}</span>
                  </div>
                  <span class="dash-bento-arrow">→</span>
                </button>
              `;
            }).join('')}
          </div>
        </div>
      </div>
    `;
    container.querySelector('#rp-exit')?.addEventListener('click', onExit);
    container.querySelectorAll('[data-rp-pick]').forEach(btn => {
      btn.addEventListener('click', () => {
        const i = Number(btn.dataset.rpPick);
        if (i > 0 && !store.isPro()) { requirePro('Kịch bản Đàm phán Tokyo #2–#5'); return; }
        scIdx = i; turnIdx = 0; trust = 60; chosen = null; history = []; finished = false;
        drawTurn(true);
      });
    });
  }

  function drawTurn(autoSpeak = false) {
    const sc = ROLEPLAY_SCENARIOS[scIdx];
    if (finished) {
      playLevelClearSfx();
      const rank = trust >= 95 ? 'S' : trust >= 75 ? 'A' : trust >= 50 ? 'B' : 'C';
      const xp = Math.max(20, Math.round(trust / 2));
      const res = store.recordMinigameScore('roleplayBest', trust, xp);
      container.innerHTML = `
        <div class="card mg-victory-card">
          <div class="hanko-seal ${rank === 'S' || rank === 'A' ? 'is-gold' : ''}">${rank}</div>
          <span class="pill pill-matcha">HOÀN THÀNH ĐÀM PHÁN TOKYO</span>
          <h2 style="margin:10px 0 4px;font-size:26px">Thanh Tín Nhiệm: ${trust}% ${res.isNewBest ? '• Kỷ lục mới!' : ''}</h2>
          <div class="mg-victory-stats">
            <div class="mg-vstat"><div class="mg-vstat-val tabular">${rank}</div><div class="mg-vstat-lbl">Xếp hạng đối ứng</div></div>
            <div class="mg-vstat"><div class="mg-vstat-val tabular" style="color:var(--matcha)">+${xp} XP</div><div class="mg-vstat-lbl">Điểm kinh nghiệm</div></div>
          </div>
          <div style="display:flex;justify-content:center;gap:10px;flex-wrap:wrap;margin-top:20px">
            <button class="btn" id="rp-list">Chọn kịch bản khác</button>
            <button class="btn btn-primary" id="rp-exit">${ICONS.arrowLeft} Về Phòng Game</button>
          </div>
        </div>
      `;
      container.querySelector('#rp-list')?.addEventListener('click', drawScenarioSelect);
      container.querySelector('#rp-exit')?.addEventListener('click', onExit);
      return;
    }

    const turn = sc.turns[turnIdx];
    const trustColor = trust >= 75 ? 'var(--matcha)' : trust >= 45 ? 'var(--ocher)' : 'var(--vermilion)';
    container.innerHTML = `
      <div class="mg-arena-shell">
        <div class="mg-hud-bar">
          <button class="btn btn-sm" id="rp-list">${ICONS.arrowLeft} Thoát</button>
          <div style="flex:1;max-width:340px">
            <div style="display:flex;justify-content:space-between;font-size:12px;font-weight:700;margin-bottom:3px">
              <span>THANH TÍN NHIỆM ĐỐI TÁC</span>
              <span class="tabular" style="color:${trustColor}">${trust}%</span>
            </div>
            <div class="progress-bar" style="height:8px"><div class="progress-fill" style="width:${trust}%;background:${trustColor};transition:width .35s ease"></div></div>
          </div>
          <span class="pill pill-indigo">Lượt ${turnIdx + 1}/${sc.turns.length}</span>
        </div>

        <div class="card mg-stage-card">
          <div class="phone-live-banner" style="margin-bottom:14px">
            <div style="display:flex;align-items:center;gap:10px">
              <div class="phone-mini-avatar">${esc(sc.avatar)}</div>
              <div>
                <div style="font-weight:700;font-size:15px">${esc(sc.partner)}</div>
                <div style="font-size:12.5px;color:var(--muted)">${esc(sc.company)} • ${esc(sc.title)}</div>
              </div>
            </div>
            <button class="mg-tts-fab" id="rp-tts">${ICONS.volume} Nghe lại</button>
          </div>

          <div class="phone-caller-bubble" style="margin-bottom:16px">
            <div class="jp-text" style="font-size:19px;font-weight:600;line-height:1.65">${esc(turn.partnerLine)}</div>
          </div>

          <div class="quest-mcq-list">
            ${turn.choices.map((ch, i) => {
              let cls = 'quest-mcq-opt';
              if (chosen !== null) {
                if (i === chosen) cls += ch.delta > 0 ? ' is-correct' : ' is-wrong';
                else if (ch.delta >= 15) cls += ' is-correct';
              }
              return `
                <button class="${cls}" data-rp-ch="${i}" ${chosen !== null ? 'disabled' : ''}>
                  <span class="opt-idx">${i + 1}</span>
                  <span class="jp-text">${esc(ch.text)}</span>
                </button>
              `;
            }).join('')}
          </div>

          ${chosen !== null ? (() => {
            const c = turn.choices[chosen];
            return `
              <div class="mg-feedback-drawer ${c.delta > 0 ? 'is-ok' : 'is-ng'}">
                <div style="flex:1">
                  <div class="mg-fb-title">${c.delta >= 0 ? `+${c.delta}%` : `${c.delta}%`} Tín nhiệm • ${esc(c.mood)}</div>
                  <div class="mg-fb-note">${esc(c.tipVi)}</div>
                </div>
                <button class="btn btn-primary" id="rp-next">${turnIdx + 1 >= sc.turns.length ? 'Xem tổng kết →' : 'Lượt tiếp theo →'}</button>
              </div>
            `;
          })() : ''}
        </div>
      </div>
    `;

    if (autoSpeak && store.getState().soundEnabled !== false) speakJapanese(turn.partnerLine, sc.voice);
    container.querySelector('#rp-list')?.addEventListener('click', drawScenarioSelect);
    container.querySelector('#rp-tts')?.addEventListener('click', () => speakJapanese(turn.partnerLine, sc.voice));
    container.querySelectorAll('[data-rp-ch]').forEach(btn => {
      btn.addEventListener('click', () => {
        const i = Number(btn.dataset.rpCh);
        chosen = i;
        const delta = turn.choices[i].delta;
        trust = Math.max(0, Math.min(100, trust + delta));
        if (delta > 0) playCorrectSfx(); else playWrongSfx();
        history.push({ partner: turn.partnerLine, choice: turn.choices[i] });
        drawTurn(false);
      });
    });
    container.querySelector('#rp-next')?.addEventListener('click', () => {
      if (turnIdx + 1 >= sc.turns.length) finished = true;
      else { turnIdx += 1; chosen = null; }
      drawTurn(true);
    });
  }

  drawScenarioSelect();
  return () => {};
}

export function launchChartBriefing(container, onExit) {
  let idx = 0;
  let picked = null;
  let correctCount = 0;
  let speakSeqAbort = false;

  async function playMeetingAudio(script) {
    speakSeqAbort = false;
    for (const ln of script) {
      if (speakSeqAbort) break;
      await speakJapanese(ln.text, ln.voice);
      await new Promise(r => setTimeout(r, 250));
    }
  }

  function draw() {
    if (idx >= CHART_CASES.length) {
      playLevelClearSfx();
      const xp = Math.max(20, correctCount * 18);
      const res = store.recordMinigameScore('chartBest', correctCount, xp);
      container.innerHTML = `
        <div class="card mg-victory-card">
          <div class="hanko-seal ${correctCount >= 4 ? 'is-gold' : ''}">図</div>
          <span class="pill pill-matcha">HOÀN THÀNH PHÒNG HỌP SỐ LIỆU PART 2</span>
          <h2 style="margin:10px 0 4px;font-size:26px">Đúng ${correctCount}/${CHART_CASES.length} biểu đồ ${res.isNewBest ? '• Kỷ lục mới!' : ''}</h2>
          <div class="mg-victory-stats">
            <div class="mg-vstat"><div class="mg-vstat-val tabular">${correctCount}/5</div><div class="mg-vstat-lbl">Chốt số liệu chuẩn</div></div>
            <div class="mg-vstat"><div class="mg-vstat-val tabular" style="color:var(--matcha)">+${xp} XP</div><div class="mg-vstat-lbl">Điểm kinh nghiệm</div></div>
          </div>
          <div style="display:flex;justify-content:center;gap:10px;margin-top:20px;flex-wrap:wrap">
            <button class="btn" id="cb-exit">${ICONS.arrowLeft} Về Phòng Game</button>
            <button class="btn btn-primary" id="cb-retry">${ICONS.refresh} Chơi lại 5 biểu đồ</button>
          </div>
        </div>
      `;
      container.querySelector('#cb-exit')?.addEventListener('click', onExit);
      container.querySelector('#cb-retry')?.addEventListener('click', () => { idx = 0; picked = null; correctCount = 0; draw(); });
      return;
    }

    const c = CHART_CASES[idx];
    const isOk = picked === c.correctId;

    const svgChart = c.type === 'bars' ? `
      <svg viewBox="0 0 420 220" style="width:100%;max-width:480px;height:auto;display:block;margin:0 auto">
        <line x1="40" y1="180" x2="395" y2="180" stroke="var(--border-strong)" stroke-width="1.5"/>
        <line x1="40" y1="20" x2="40" y2="180" stroke="var(--border-strong)" stroke-width="1.5"/>
        ${c.items.map((it, i) => {
          const x = 68 + i * 82;
          const h = Math.round((it.val / 100) * 140);
          const y = 180 - h;
          let fill = 'var(--indigo)';
          if (picked) {
            if (it.id === c.correctId) fill = 'var(--matcha)';
            else if (it.id === picked) fill = 'var(--vermilion)';
            else fill = 'var(--border-strong)';
          }
          return `
            <g data-cb-pick="${it.id}" style="cursor:${picked ? 'default' : 'pointer'}">
              <rect x="${x}" y="${y}" width="52" height="${h}" rx="7" fill="${fill}" opacity="${picked && it.id !== c.correctId && it.id !== picked ? '0.45' : '0.92'}"/>
              <text x="${x + 26}" y="${y - 8}" text-anchor="middle" font-size="12" font-weight="700" fill="var(--ink)">${esc(it.sub)}</text>
              <text x="${x + 26}" y="200" text-anchor="middle" font-size="13" font-weight="700" fill="var(--ink-2)">${esc(it.label)}</text>
            </g>
          `;
        }).join('')}
      </svg>
    ` : `
      <div style="overflow-x:auto">
        <table class="clean-table" style="max-width:560px;margin:0 auto">
          <thead><tr>${c.headers.map(h => `<th>${esc(h)}</th>`).join('')}</tr></thead>
          <tbody>
            ${c.items.map(it => {
              let bg = '';
              if (picked) {
                if (it.id === c.correctId) bg = 'background:var(--matcha-soft);font-weight:700';
                else if (it.id === picked) bg = 'background:var(--vermilion-soft)';
              }
              return `<tr data-cb-pick="${it.id}" style="cursor:${picked ? 'default' : 'pointer'};${bg}">${it.cols.map(col => `<td class="jp-text">${esc(col)}</td>`).join('')}</tr>`;
            }).join('')}
          </tbody>
        </table>
      </div>
    `;

    container.innerHTML = `
      <div class="mg-arena-shell">
        <div class="mg-hud-bar">
          <button class="btn btn-sm" id="cb-exit">${ICONS.arrowLeft} Thoát</button>
          <span class="pill pill-indigo">Biểu đồ ${idx + 1}/${CHART_CASES.length} • ${esc(c.title)}</span>
          <span class="pill pill-matcha">Đúng: ${correctCount}</span>
        </div>

        <div class="card mg-stage-card">
          <h3 style="margin:0 0 6px;font-size:18px;font-weight:700">${esc(c.prompt)}</h3>
          <div style="display:flex;gap:8px;flex-wrap:wrap;margin:10px 0 16px">
            <button class="btn btn-primary btn-sm" id="cb-play-meeting">${ICONS.volume} Nghe cuộc họp (Nam–Nữ)</button>
            <button class="btn btn-sm" id="cb-toggle-script">Hiện lời thoại</button>
          </div>
          <div id="cb-script-box" style="display:none;margin-bottom:14px;padding:12px 14px;border-radius:10px;background:var(--bg-subtle);border:1px solid var(--border);font-size:14px">
            ${c.script.map(l => `<div class="jp-text" style="margin-bottom:4px"><strong>${esc(l.sp)}:</strong> ${esc(l.text)}</div>`).join('')}
          </div>

          <div style="padding:14px;border-radius:12px;background:var(--bg-subtle);border:1px solid var(--border)">
            ${svgChart}
          </div>

          ${picked ? `
            <div class="mg-feedback-drawer ${isOk ? 'is-ok' : 'is-ng'}">
              <div style="flex:1">
                <div class="mg-fb-title">${isOk ? `${ICONS.check} Chính xác!` : `${ICONS.x} Chưa đúng — Đáp án đúng là ${esc(c.correctId)}!`}</div>
                <div class="mg-fb-note">${esc(c.ruleVi)}</div>
                <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px">
                  ${c.keywords.map(k => `<span class="pill">${esc(k)}</span>`).join('')}
                </div>
              </div>
              <button class="btn btn-primary" id="cb-next">${idx + 1 >= CHART_CASES.length ? 'Xem kết quả →' : 'Biểu đồ tiếp →'}</button>
            </div>
          ` : `<div class="mg-stage-hint">Bấm trực tiếp vào cột biểu đồ hoặc dòng dữ liệu đúng ở trên!</div>`}
        </div>
      </div>
    `;

    container.querySelector('#cb-exit')?.addEventListener('click', () => { speakSeqAbort = true; onExit(); });
    container.querySelector('#cb-play-meeting')?.addEventListener('click', () => playMeetingAudio(c.script));
    container.querySelector('#cb-toggle-script')?.addEventListener('click', () => {
      const box = container.querySelector('#cb-script-box');
      if (box) box.style.display = box.style.display === 'none' ? 'block' : 'none';
    });
    if (!picked) {
      container.querySelectorAll('[data-cb-pick]').forEach(el => {
        el.addEventListener('click', () => {
          picked = el.dataset.cbPick;
          if (picked === c.correctId) { correctCount += 1; playCorrectSfx(); } else playWrongSfx();
          draw();
        });
      });
    }
    container.querySelector('#cb-next')?.addEventListener('click', () => {
      speakSeqAbort = true;
      idx += 1; picked = null; draw();
    });
  }

  draw();
  return () => { speakSeqAbort = true; };
}

export function launchVoiceDuel(container, onExit) {
  let idx = 0;
  let totalScore = 0;
  let spokenText = '';
  let lastPct = null;
  let listening = false;
  let recog = null;
  const srSupported = Boolean(window.SpeechRecognition || window.webkitSpeechRecognition);

  const stopRec = () => { listening = false; if (recog) { try { recog.stop(); } catch {} recog = null; } };

  function draw() {
    if (idx >= VOICE_PROMPTS.length) {
      playLevelClearSfx();
      const avg = Math.round(totalScore / VOICE_PROMPTS.length);
      const xp = Math.max(20, Math.round(avg / 2));
      const res = store.recordMinigameScore('voiceBest', avg, xp);
      container.innerHTML = `
        <div class="card mg-victory-card">
          <div class="hanko-seal ${avg >= 75 ? 'is-gold' : ''}">声</div>
          <span class="pill pill-matcha">HOÀN THÀNH ĐẤU PHẢN XẠ GIỌNG NÓI</span>
          <h2 style="margin:10px 0 4px;font-size:26px">Độ khớp trung bình: ${avg}% ${res.isNewBest ? '• Kỷ lục mới!' : ''}</h2>
          <div class="mg-victory-stats">
            <div class="mg-vstat"><div class="mg-vstat-val tabular">${avg}%</div><div class="mg-vstat-lbl">Chuẩn Kính ngữ &amp; Phát âm</div></div>
            <div class="mg-vstat"><div class="mg-vstat-val tabular" style="color:var(--matcha)">+${xp} XP</div><div class="mg-vstat-lbl">Điểm kinh nghiệm</div></div>
          </div>
          <div style="display:flex;justify-content:center;gap:10px;margin-top:20px;flex-wrap:wrap">
            <button class="btn" id="vd-exit">${ICONS.arrowLeft} Về Phòng Game</button>
            <button class="btn btn-primary" id="vd-retry">${ICONS.refresh} Luyện lượt mới</button>
          </div>
        </div>
      `;
      container.querySelector('#vd-exit')?.addEventListener('click', onExit);
      container.querySelector('#vd-retry')?.addEventListener('click', () => { idx = 0; totalScore = 0; spokenText = ''; lastPct = null; draw(); });
      return;
    }

    const p = VOICE_PROMPTS[idx];
    container.innerHTML = `
      <div class="mg-arena-shell">
        <div class="mg-hud-bar">
          <button class="btn btn-sm" id="vd-exit">${ICONS.arrowLeft} Thoát</button>
          <span class="pill pill-ocher">Thử thách nói ${idx + 1}/${VOICE_PROMPTS.length} • ${esc(p.scene)}</span>
          <span class="pill pill-indigo">TB: ${idx ? Math.round(totalScore / idx) : 0}%</span>
        </div>

        <div class="card mg-stage-card">
          <div class="phone-caller-bubble" style="margin-bottom:14px">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:4px">
              <strong style="font-size:12px;color:var(--indigo)">Đối tác nói:</strong>
              <button class="mg-tts-fab" id="vd-listen-partner">${ICONS.volume} Nghe</button>
            </div>
            <div class="jp-text" style="font-size:18px;font-weight:600">${esc(p.partner)}</div>
          </div>

          <div style="padding:14px 16px;border-radius:12px;background:var(--bg-subtle);border:1px solid var(--border);margin-bottom:16px">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:4px">
              <span class="stat-label" style="margin:0">Câu Kính ngữ mục tiêu (đọc to rõ ràng):</span>
              <button class="btn btn-sm" id="vd-listen-target">${ICONS.audio} Nghe mẫu</button>
            </div>
            <div class="jp-text" style="font-size:20px;font-weight:700;color:var(--ink)">${esc(p.target)}</div>
          </div>

          <div style="display:flex;flex-direction:column;align-items:center;gap:12px">
            ${srSupported ? `
              <button class="btn ${listening ? 'btn-vermilion' : 'btn-primary'}" id="vd-mic-btn" style="padding:14px 28px;border-radius:99px;font-size:15px">
                ${ICONS.mic} ${listening ? 'Đang lắng nghe tiếng Nhật...' : 'Bấm giữ để Nói (ja-JP)'}
              </button>
            ` : `<div class="pill pill-ocher">Trình duyệt này chưa bật Mic — dùng ô gõ nhanh bên dưới!</div>`}

            <div style="width:100%;display:flex;gap:8px">
              <input id="vd-manual-inp" class="search-input jp-text" style="flex:1" placeholder="Hoặc gõ câu bạn vừa đọc để chấm điểm ngay..." value="${esc(spokenText)}">
              <button class="btn btn-sm" id="vd-grade-manual">Chấm điểm</button>
            </div>
          </div>

          ${lastPct !== null ? `
            <div class="mg-feedback-drawer ${lastPct >= 70 ? 'is-ok' : 'is-ng'}">
              <div style="flex:1">
                <div class="mg-fb-title">${lastPct >= 70 ? `${ICONS.check} Tuyệt vời!` : `${ICONS.refresh} Thử đọc lại rõ hơn!`} Độ khớp: ${lastPct}%</div>
                <div class="mg-fb-note jp-text">Bạn vừa nói: 「${esc(spokenText)}」</div>
              </div>
              <button class="btn btn-primary" id="vd-next">${idx + 1 >= VOICE_PROMPTS.length ? 'Xem tổng kết →' : 'Câu tiếp →'}</button>
            </div>
          ` : ''}
        </div>
      </div>
    `;

    container.querySelector('#vd-exit')?.addEventListener('click', () => { stopRec(); onExit(); });
    container.querySelector('#vd-listen-partner')?.addEventListener('click', () => speakJapanese(p.partner));
    container.querySelector('#vd-listen-target')?.addEventListener('click', () => speakJapanese(p.target));
    container.querySelector('#vd-grade-manual')?.addEventListener('click', () => {
      spokenText = container.querySelector('#vd-manual-inp')?.value.trim() || '';
      if (!spokenText) return;
      lastPct = scoreTranscript(spokenText, p.target, p.keywords);
      if (lastPct >= 70) playCorrectSfx(); else playWrongSfx();
      draw();
    });
    container.querySelector('#vd-mic-btn')?.addEventListener('click', () => {
      if (listening) { stopRec(); draw(); return; }
      const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (!SR) return;
      recog = new SR();
      recog.lang = 'ja-JP';
      recog.interimResults = false;
      listening = true;
      draw();
      recog.onresult = (e) => {
        spokenText = e.results?.[0]?.[0]?.transcript || '';
        lastPct = scoreTranscript(spokenText, p.target, p.keywords);
        if (lastPct >= 70) playCorrectSfx(); else playWrongSfx();
      };
      recog.onend = () => { listening = false; draw(); };
      recog.onerror = () => { listening = false; showToast('Không nghe rõ — thử lại hoặc gõ vào ô chấm điểm.'); draw(); };
      recog.start();
    });
    container.querySelector('#vd-next')?.addEventListener('click', () => {
      stopRec();
      totalScore += lastPct || 0;
      idx += 1; spokenText = ''; lastPct = null;
      draw();
    });
  }

  draw();
  return () => stopRec();
}
