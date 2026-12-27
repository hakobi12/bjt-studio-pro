// Visual Keigo Studio — 1-Row Compact Toolbar + 4 Collapsible Interactive SVG Diagrams + 62 NG-vs-OK Cards + Spot-the-NG Mini-Game
import { ICONS } from '../core/icons.js';
import { speakJapanese } from '../core/audioPlayer.js';
import { store, showToast } from '../core/store.js';
import { reflowJapanese, formatExplanationHtml } from '../core/formatJp.js';

function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

const CHAPTER_LABELS = {
  'Chapter 1 基本の挨拶': '1. Chào hỏi cơ bản',
  'Chapter 2 コミュニケーションの潤滑油に': '2. Đệm lời mềm mỏng',
  'Chapter 3 お祝い・お礼の場面で': '3. Cảm ơn & Chúc mừng',
  'Chapter 4 社外での敬語': '4. Với khách & đối tác',
  'Chapter 5 社内での敬語': '5. Nội bộ công ty',
  'Chapter 6 電話応対の敬語': '6. Kính ngữ điện thoại',
  'Chapter 7 ビジネスメールと就職・転職活動の敬語': '7. Email & Phỏng vấn',
  'Chapter 8 接客での敬語': '8. Tiếp đón khách',
  'Chapter 9 酒席・パーティ等での敬語': '9. Tiệc & Giao lưu',
  'Chapter 10 お詫びの敬語': '10. Xin lỗi khách hàng'
};

const UCHI_SOTO_SCENARIOS = [
  {
    id: 'client_about_boss',
    title: '1. Nói với Khách về Sếp mình',
    badge: 'Bẫy số 1 trong đề BJT',
    ruleVi: 'Trước mặt người ngoài (ソト), Sếp mình vẫn thuộc phe Nội bộ (ウチ). Phải bỏ chức danh sau tên sếp và dùng Khiêm nhường ngữ hạ phe mình xuống.',
    ng: '× 田中部長はもう帰られました。',
    ok: '◎ 部長の田中はすでに退社いたしました。',
    activeArrow: 'boss_to_client'
  },
  {
    id: 'direct_client',
    title: '2. Giao tiếp trực tiếp với Đối tác',
    badge: 'Quy tắc Nâng khách – Hạ mình',
    ruleVi: 'Hành động, tài sản của Khách (御社・貴社) nâng lên bằng Tôn kính ngữ. Hành động của bản thân & công ty mình (弊社) hạ xuống bằng Khiêm nhường ngữ.',
    ng: '× 御社の資料を見ましたので、明日行きます。',
    ok: '◎ 貴社の資料を拝見いたしましたので、明日伺います。',
    activeArrow: 'me_to_client'
  },
  {
    id: 'inside_company',
    title: '3. Nói chuyện với Sếp trong nội bộ',
    badge: 'Không có người ngoài',
    ruleVi: 'Khi chỉ nói chuyện nội bộ, ranh giới chuyển vào trong công ty: dùng Tôn kính ngữ với cấp trên, tuyệt đối tránh các câu bề trên như「ご苦労様」「了解です」.',
    ng: '× 部長、了解しました。出張ご苦労様でした。',
    ok: '◎ 部長、かしこまりました。出張お疲れ様でございました。',
    activeArrow: 'me_to_boss'
  }
];

const FIVE_KEIGO_TYPES = [
  {
    id: 'sonkei',
    jp: '尊敬語',
    vi: 'Tôn kính ngữ (Nâng đối phương ↑)',
    badge: 'Chủ ngữ = Khách hàng / Sếp',
    ruleVi: 'Dùng để nâng cao hành động, trạng thái, đồ vật của người đối diện hoặc người bề trên. Tuyệt đối KHÔNG dùng cho hành động của bản thân hay phe công ty mình.',
    ng: '× 私が資料をご覧になります。',
    ok: '◎ 部長が資料をご覧になります。',
    verbs: 'いらっしゃる・おっしゃる・ご覧になる・なさる'
  },
  {
    id: 'kenjo1',
    jp: '謙譲語Ⅰ',
    vi: 'Khiêm nhường ngữ I (Hạ mình hướng tới đối phương ↓)',
    badge: 'Có đối tượng tiếp nhận (Khách/Sếp)',
    ruleVi: 'Hạ thấp hành động của bản thân/công ty mình khi hành động đó tác động trực tiếp đến Khách hàng hoặc Cấp trên (như đến thăm, gửi tài liệu, hỏi ý kiến).',
    ng: '× 明日、御社に参ります。（Chưa nhấn đối tượng）',
    ok: '◎ 明日、御社に伺います。／資料をお送りいたします。',
    verbs: '伺う・申し上げる・拝見する・差し上げる・お〜する'
  },
  {
    id: 'kenjo2',
    jp: '謙譲語Ⅱ (丁重語)',
    vi: 'Khiêm nhường ngữ II / Đinh trọng ngữ',
    badge: 'Không cần đối tượng tiếp nhận',
    ruleVi: 'Diễn đạt hành động của mình một cách trang trọng với người nghe (như tự giới thiệu tên, báo cáo việc công ty mình di chuyển/tổ chức) dù không tác động lên người nghe.',
    ng: '× 私は山本商事の田中と言います。',
    ok: '◎ わたくし、山本商事の田中と申します。／間もなく電車が参ります。',
    verbs: '参る・申す・いたす・おる・存じる'
  },
  {
    id: 'teinei',
    jp: '丁寧語',
    vi: 'Lịch sự ngữ (です・ます・ございます)',
    badge: 'Nền tảng bắt buộc mọi câu công sở',
    ruleVi: 'Thể hiện thái độ lịch sự cơ bản với người nghe ở cuối câu. Trong môi trường BJT,「〜でございます」lịch sự hơn「〜です」khi tiếp khách hoặc trực điện thoại.',
    ng: '× はい、山本商事だ。／こちらが資料です。',
    ok: '◎ はい、山本商事でございます。／こちらが資料でございます。',
    verbs: '〜です・〜ます・〜でございます'
  },
  {
    id: 'bika',
    jp: '美化語',
    vi: 'Mỹ hóa ngữ (お・ご làm đẹp từ)',
    badge: 'Làm lời nói thanh lịch hơn',
    ruleVi: 'Gắn tiền tố「お」(từ thuần Nhật) hoặc「ご」(từ Hán-Nhật) để làm mềm và lịch sự hóa danh từ chung — KHÔNG nhằm nâng ai lên.',
    ng: '× 酒をお持ちしましょうか。／連絡を待ちます。',
    ok: '◎ お飲み物をお持ちいたしましょうか。／ご連絡をお待ちしております。',
    verbs: 'お酒・お茶・お菓子・お料理・ご連絡'
  }
];

const DOUBLE_KEIGO_CASES = [
  {
    id: 'ossharu',
    title: '1. おっしゃられる (NG)',
    isException: false,
    ng: '× 部長がおっしゃられました。',
    ok: '◎ 部長がおっしゃいました。',
    ruleVi: '「おっしゃる」bản thân đã là Tôn kính ngữ của「言う」. Gắn thêm「〜られる」thành Kính ngữ kép (二重敬語) → Sai ngữ pháp BJT.'
  },
  {
    id: 'goran',
    title: '2. ご覧になられる (NG)',
    isException: false,
    ng: '× 資料をご覧になられましたか。',
    ok: '◎ 資料をご覧になりましたか。',
    ruleVi: '「ご覧になる」đã là Tôn kính ngữ của「見る」. Không gắn thêm「〜られる」ở đuôi.'
  },
  {
    id: 'okaeri',
    title: '3. お帰りになられる (NG)',
    isException: false,
    ng: '× 社長はもうお帰りになられました。',
    ok: '◎ 社長はもうお帰りになりました。（Hoặc 帰られました）',
    ruleVi: 'Không gộp đồng thời 2 khung tôn kính「お〜になる」và「〜られる」vào cùng một động từ.'
  },
  {
    id: 'shachosama',
    title: '4. 社長様・部長様 (NG)',
    isException: false,
    ng: '× 田中部長様はいらっしゃいますか。',
    ok: '◎ 部長の田中様はいらっしゃいますか。（Hoặc 田中部長）',
    ruleVi: 'Chức danh「部長・社長」vốn đã mang sắc thái tôn kính, không ghép thêm「様」ngay sau chức danh.'
  },
  {
    id: 'exceptions',
    title: '5. Ngoại lệ ĐƯỢC PHÉP (OK)',
    isException: true,
    ng: '× Lầm tưởng là sai nên né dùng',
    ok: '◎ お召し上がりになる ／ お伺いする ／ お見えになる',
    ruleVi: 'Bộ Văn hóa Nhật công nhận 3 cụm quen dùng lâu đời này là CHUẨN MỰC (không bị tính là lỗi Kính ngữ kép trong BJT)!'
  }
];

const MANNER_SCENES = [
  {
    id: 'meeting_room',
    title: '1. Phòng họp & Tiếp khách',
    badge: 'Quy tắc vàng: Xa cửa = 上座 (VIP)',
    ruleVi: 'Ghế ngồi xa cửa ra vào nhất (và hướng mặt ra cửa / có tranh đẹp phía sau) là 上座 (Kamiza) dành cho Khách hàng & Cấp trên. Ghế gần cửa nhất là 下座 (Shimoza) dành cho Mình để tiện ra vào phục vụ.',
    ok: '◎ Mời khách ngồi ghế số 1 (xa cửa nhất), người đón tiếp ngồi ghế số 4 (sát cửa).'
  },
  {
    id: 'elevator_taxi',
    title: '2. Thang máy & Xe Taxi',
    badge: 'Người phục vụ đứng sát nút bấm / ghế phụ',
    ruleVi: 'Trong thang máy: đứng trước bảng nút bấm là 下座 (mình bấm nút giữ cửa cho khách), góc trong bên trái/phải là 上座. Trên Taxi: ghế sau ghế lái là 上座 (số 1), ghế phụ cạnh tài xế là 下座 (mình ngồi để thanh toán).',
    ok: '◎ Lên thang máy sau khách (hoặc vào trước giữ nút Mở), xuống sau khách.'
  },
  {
    id: 'meishi',
    title: '3. Trao đổi Danh thiếp (名刺交換)',
    badge: '3 bước không mất điểm tác phong',
    ruleVi: '(1) Đứng dậy, trao bằng 2 tay, xoay chiều chữ hướng về phía đối tác, cầm mép thẻ không che tên/logo. (2) Đưa danh thiếp mình ở vị trí THẤP hơn danh thiếp khách. (3) Nhận xong đọc to tên khách「〇〇様でいらっしゃいますね」rồi đặt lên hộp danh thiếp trên bàn theo thứ tự chỗ ngồi.',
    ok: '◎ 頂戴いたします。〇〇株式会社の〇〇様でいらっしゃいますね。'
  }
];

const CORE_VERB_TABLE = [
  { base: '行く・来る (Đi / Đến)', sonkei: 'いらっしゃる / お越しになる', kenjo: '伺う (うかがう) / 参る' },
  { base: 'いる (Có mặt)', sonkei: 'いらっしゃる / おいでになる', kenjo: 'おる' },
  { base: '言う (Nói)', sonkei: 'おっしゃる', kenjo: '申し上げる / 申す' },
  { base: '見る (Xem)', sonkei: 'ご覧になる', kenjo: '拝見する (はいけんする)' },
  { base: '聞く・訪ねる (Hỏi / Thăm)', sonkei: 'お聞きになる', kenjo: '伺う / 拝聴する' },
  { base: '知っている (Biết)', sonkei: 'ご存じだ', kenjo: '存じておる / 存じ上げる' },
  { base: '食べる・飲む (Ăn / Uống)', sonkei: '召し上がる', kenjo: 'いただく' },
  { base: 'する (Làm)', sonkei: 'なさる', kenjo: 'いたす' }
];

function parseKeigoCards(questions) {
  return (questions || []).map((q, idx) => {
    const m = String(q.question || '').match(/【([^】]+)】/);
    const scene = m ? m[1] : `Tình huống ${idx + 1}`;
    const okText = q.answer_text || q.options?.[q.answer - 1] || '';
    const exp = String(q.explanation || '');
    const parts = exp.split(/【NG表現の解説】/);
    const okNote = (parts[0] || '').replace(/^◎[^\n]*\n?/, '').trim();

    const ngMap = new Map();
    const ngBlock = parts[1] || '';
    ngBlock.split(/\n(?=・×)/).forEach(line => {
      const mm = line.match(/・×「([^」]+)」\s*→\s*([\s\S]+)/);
      if (mm) ngMap.set(mm[1].trim(), mm[2].trim());
    });

    const ngItems = (q.options || [])
      .filter((_, i) => i + 1 !== q.answer)
      .map(opt => ({
        text: opt,
        reason: ngMap.get(opt.trim()) || 'Cách nói thiếu trang trọng hoặc sai vai vế trong môi trường công sở.'
      }));

    return {
      id: q.id || `keigo_${idx + 1}`,
      num: idx + 1,
      chapterKey: q.part || '',
      chapterLabel: CHAPTER_LABELS[q.part] || q.part || 'Thực chiến',
      scene,
      okText,
      okNote,
      ngItems,
      rawQuestion: q
    };
  });
}

function renderUchiSotoSvg(activeArrow) {
  const isBossClient = activeArrow === 'boss_to_client';
  const isMeClient = activeArrow === 'me_to_client';
  const isMeBoss = activeArrow === 'me_to_boss';

  return `
    <svg viewBox="0 0 540 205" class="keigo-diagram-svg" role="img" aria-label="Sơ đồ Uchi và Soto trong Kính ngữ Nhật Bản">
      <rect x="12" y="14" width="265" height="176" rx="14" fill="var(--accent-indigo-soft)" stroke="var(--accent-indigo)" stroke-width="1.5" stroke-dasharray="5 3"/>
      <text x="26" y="36" font-size="12" font-weight="700" fill="var(--accent-indigo)">ウチ (PHE NỘI BỘ CÔNG TY MÌNH)</text>

      <rect x="308" y="14" width="220" height="176" rx="14" fill="var(--accent-vermilion-soft)" stroke="var(--accent-vermilion)" stroke-width="1.5"/>
      <text x="324" y="36" font-size="12" font-weight="700" fill="var(--accent-vermilion)">ソト (KHÁCH HÀNG / ĐỐI TÁC)</text>

      <g opacity="${isMeClient ? '0.55' : '1'}">
        <rect x="32" y="54" width="104" height="52" rx="10" fill="var(--bg-surface)" stroke="${isBossClient || isMeBoss ? 'var(--accent-indigo)' : 'var(--border-subtle)'}" stroke-width="${isBossClient || isMeBoss ? '2.2' : '1.2'}"/>
        <text x="84" y="76" text-anchor="middle" font-size="12.5" font-weight="700" fill="var(--text-primary)">Sếp (部長)</text>
        <text x="84" y="94" text-anchor="middle" font-size="10.5" fill="var(--text-muted)">${isBossClient ? 'Hạ xuống (謙譲語)' : 'Cấp trên nội bộ'}</text>
      </g>

      <g>
        <rect x="150" y="118" width="110" height="52" rx="10" fill="var(--accent-indigo)" stroke="var(--accent-indigo)"/>
        <text x="205" y="140" text-anchor="middle" font-size="12.5" font-weight="700" fill="#FFFFFF">Bạn (社員)</text>
        <text x="205" y="157" text-anchor="middle" font-size="10.5" fill="rgba(255,255,255,0.85)">Người đang nói</text>
      </g>

      <g opacity="${isMeBoss ? '0.45' : '1'}">
        <rect x="352" y="76" width="142" height="68" rx="12" fill="var(--bg-surface)" stroke="${!isMeBoss ? 'var(--accent-vermilion)' : 'var(--border-subtle)'}" stroke-width="${!isMeBoss ? '2.2' : '1.2'}"/>
        <text x="423" y="103" text-anchor="middle" font-size="13" font-weight="700" fill="var(--text-primary)">Khách hàng (様)</text>
        <text x="423" y="123" text-anchor="middle" font-size="11" fill="var(--accent-vermilion)" font-weight="600">Luôn nâng lên (尊敬語)</text>
      </g>

      ${isBossClient ? `
        <path d="M 260 136 C 300 136, 315 112, 348 112" fill="none" stroke="var(--accent-vermilion)" stroke-width="2.4"/>
        <polygon points="350,112 342,107 342,117" fill="var(--accent-vermilion)"/>
        <path d="M 84 108 L 84 134 L 146 134" fill="none" stroke="var(--accent-indigo)" stroke-width="1.8" stroke-dasharray="4 3"/>
        <rect x="246" y="54" width="102" height="24" rx="12" fill="var(--accent-vermilion)"/>
        <text x="297" y="70" text-anchor="middle" font-size="10.5" font-weight="700" fill="#FFF">Hạ cả Sếp mình</text>
      ` : ''}

      ${isMeClient ? `
        <path d="M 260 142 C 302 142, 316 112, 348 112" fill="none" stroke="var(--color-matcha)" stroke-width="2.5"/>
        <polygon points="350,112 342,107 342,117" fill="var(--color-matcha)"/>
        <rect x="246" y="54" width="104" height="24" rx="12" fill="var(--color-matcha)"/>
        <text x="298" y="70" text-anchor="middle" font-size="10.5" font-weight="700" fill="#FFF">Mình ↓ • Khách ↑</text>
      ` : ''}

      ${isMeBoss ? `
        <path d="M 150 142 C 110 142, 92 126, 86 110" fill="none" stroke="var(--accent-indigo)" stroke-width="2.5"/>
        <polygon points="85,107 82,116 91,114" fill="var(--accent-indigo)"/>
        <rect x="144" y="64" width="118" height="24" rx="12" fill="var(--accent-indigo)"/>
        <text x="203" y="80" text-anchor="middle" font-size="10.5" font-weight="700" fill="#FFF">Nâng Sếp nội bộ ↑</text>
      ` : ''}
    </svg>
  `;
}

function renderFiveTypesSvg(activeId) {
  const box = (id, x, y, w, h, title, sub, accent) => {
    const act = activeId === id;
    return `
      <g class="svg-click-node" data-five="${id}" style="cursor:pointer">
        <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="10"
          fill="${act ? accent : 'var(--bg-surface)'}"
          stroke="${accent}" stroke-width="${act ? '2.4' : '1.4'}"/>
        <text x="${x + w / 2}" y="${y + 22}" text-anchor="middle" font-size="13" font-weight="700" fill="${act ? '#FFF' : 'var(--text-primary)'}">${title}</text>
        <text x="${x + w / 2}" y="${y + 39}" text-anchor="middle" font-size="10.5" fill="${act ? 'rgba(255,255,255,0.9)' : 'var(--text-muted)'}">${sub}</text>
      </g>
    `;
  };
  return `
    <svg viewBox="0 0 540 205" class="keigo-diagram-svg" role="img" aria-label="Sơ đồ 5 loại Kính ngữ Nhật Bản">
      <text x="270" y="22" text-anchor="middle" font-size="11.5" font-weight="700" fill="var(--text-muted)">BẤM VÀO TỪNG Ô ĐỂ XEM QUY TẮC & VÍ DỤ</text>
      ${box('sonkei', 22, 34, 240, 52, '1. 尊敬語 (Tôn kính ngữ)', 'Nâng hành động Đối phương ↑', 'var(--accent-vermilion)')}
      ${box('kenjo1', 278, 34, 240, 52, '2. 謙譲語Ⅰ (Khiêm nhường I)', 'Hạ mình hướng tới Đối phương ↓', 'var(--color-matcha)')}
      ${box('kenjo2', 22, 98, 162, 52, '3. 謙譲語Ⅱ (丁重語)', 'Hạ mình trang trọng', 'var(--accent-indigo)')}
      ${box('teinei', 194, 98, 152, 52, '4. 丁寧語 (Lịch sự)', 'です・ます・ございます', 'var(--accent-indigo)')}
      ${box('bika', 356, 98, 162, 52, '5. 美化語 (Mỹ hóa)', 'お・ご làm đẹp từ', 'var(--ocher)')}
      <rect x="22" y="162" width="496" height="30" rx="8" fill="var(--bg-surface)" stroke="var(--border-subtle)"/>
      <text x="270" y="181" text-anchor="middle" font-size="11" fill="var(--text-secondary)">Gợi nhớ nhanh: Nâng khách (1) • Hạ mình có đối tượng (2) • Nói trang trọng (3–5)</text>
    </svg>
  `;
}

function renderDoubleKeigoSvg(activeCase) {
  const isExc = activeCase.isException;
  return `
    <svg viewBox="0 0 540 205" class="keigo-diagram-svg" role="img" aria-label="Sơ đồ Bẫy Kính ngữ kép">
      <rect x="18" y="18" width="504" height="74" rx="12" fill="${isExc ? 'var(--matcha-soft)' : 'var(--accent-vermilion-soft)'}" stroke="${isExc ? 'var(--color-matcha)' : 'var(--accent-vermilion)'}" stroke-width="1.6"/>
      <text x="36" y="42" font-size="11.5" font-weight="700" fill="${isExc ? 'var(--color-matcha)' : 'var(--accent-vermilion)'}">
        ${isExc ? 'NGOẠI LỆ CHUẨN MỰC (ĐƯỢC PHÉP DÙNG TRONG BJT)' : 'CẢNH BÁO BẪY KÍNH NGỮ KÉP (二重敬語 — MẤT ĐIỂM)'}
      </text>
      <text x="36" y="72" font-size="15.5" font-weight="700" fill="var(--text-primary)">${esc(isExc ? activeCase.ok : activeCase.ng)}</text>

      <line x1="270" y1="94" x2="270" y2="118" stroke="var(--accent-indigo)" stroke-width="2"/>
      <polygon points="270,122 264,113 276,113" fill="var(--accent-indigo)"/>

      <rect x="18" y="124" width="504" height="64" rx="12" fill="var(--matcha-soft)" stroke="var(--color-matcha)" stroke-width="1.8"/>
      <text x="36" y="146" font-size="11.5" font-weight="700" fill="var(--color-matcha)">CÁCH NÓI CHUẨN BJT J1+</text>
      <text x="36" y="172" font-size="15" font-weight="700" fill="var(--text-primary)">${esc(activeCase.ok)}</text>
    </svg>
  `;
}

function renderMannerSvg(sceneId) {
  if (sceneId === 'elevator_taxi') {
    return `
      <svg viewBox="0 0 540 205" class="keigo-diagram-svg" role="img" aria-label="Sơ đồ vị trí đứng Thang máy và Taxi">
        <!-- Elevator -->
        <rect x="18" y="18" width="242" height="170" rx="12" fill="var(--bg-surface)" stroke="var(--border-strong)" stroke-width="1.5"/>
        <text x="139" y="38" text-anchor="middle" font-size="12" font-weight="700" fill="var(--accent-indigo)">THANG MÁY (エレベーター)</text>
        <rect x="36" y="50" width="94" height="44" rx="8" fill="var(--accent-vermilion-soft)" stroke="var(--accent-vermilion)" stroke-width="1.6"/>
        <text x="83" y="70" text-anchor="middle" font-size="11.5" font-weight="700" fill="var(--accent-vermilion)">① 上座 (Khách)</text>
        <text x="83" y="85" text-anchor="middle" font-size="10" fill="var(--text-muted)">Góc trong cùng</text>
        <rect x="148" y="50" width="94" height="44" rx="8" fill="var(--accent-indigo-soft)" stroke="var(--accent-indigo)"/>
        <text x="195" y="70" text-anchor="middle" font-size="11" font-weight="700" fill="var(--accent-indigo)">② Khách 2</text>
        <rect x="148" y="106" width="94" height="44" rx="8" fill="var(--matcha-soft)" stroke="var(--color-matcha)" stroke-width="1.6"/>
        <text x="195" y="126" text-anchor="middle" font-size="11.5" font-weight="700" fill="var(--color-matcha)">④ 下座 (Bạn)</text>
        <text x="195" y="141" text-anchor="middle" font-size="10" fill="var(--text-muted)">Sát bảng nút bấm</text>
        <rect x="76" y="166" width="126" height="16" rx="4" fill="var(--border-strong)"/>
        <text x="139" y="178" text-anchor="middle" font-size="10" font-weight="700" fill="var(--text-primary)">CỬA THANG MÁY</text>

        <!-- Taxi -->
        <rect x="280" y="18" width="242" height="170" rx="12" fill="var(--bg-surface)" stroke="var(--border-strong)" stroke-width="1.5"/>
        <text x="401" y="38" text-anchor="middle" font-size="12" font-weight="700" fill="var(--accent-indigo)">XE TAXI (タクシー)</text>
        <rect x="298" y="50" width="94" height="44" rx="8" fill="var(--bg-subtle)" stroke="var(--border-strong)"/>
        <text x="345" y="76" text-anchor="middle" font-size="11" font-weight="700" fill="var(--text-secondary)">Tài xế (Lái)</text>
        <rect x="410" y="50" width="94" height="44" rx="8" fill="var(--matcha-soft)" stroke="var(--color-matcha)" stroke-width="1.6"/>
        <text x="457" y="70" text-anchor="middle" font-size="11.5" font-weight="700" fill="var(--color-matcha)">④ 下座 (Bạn)</text>
        <text x="457" y="85" text-anchor="middle" font-size="10" fill="var(--text-muted)">Ghế phụ trả tiền</text>
        <rect x="298" y="112" width="94" height="54" rx="8" fill="var(--accent-vermilion-soft)" stroke="var(--accent-vermilion)" stroke-width="1.8"/>
        <text x="345" y="136" text-anchor="middle" font-size="11.5" font-weight="700" fill="var(--accent-vermilion)">① 上座 (VIP)</text>
        <text x="345" y="153" text-anchor="middle" font-size="10" fill="var(--text-muted)">Sau ghế lái</text>
        <rect x="410" y="112" width="94" height="54" rx="8" fill="var(--accent-indigo-soft)" stroke="var(--accent-indigo)"/>
        <text x="457" y="136" text-anchor="middle" font-size="11" font-weight="700" fill="var(--accent-indigo)">② Khách 2</text>
        <text x="457" y="153" text-anchor="middle" font-size="10" fill="var(--text-muted)">Sau ghế phụ</text>
      </svg>
    `;
  }
  if (sceneId === 'meishi') {
    return `
      <svg viewBox="0 0 540 205" class="keigo-diagram-svg" role="img" aria-label="Sơ đồ 3 bước trao đổi danh thiếp">
        <rect x="18" y="24" width="154" height="156" rx="12" fill="var(--bg-surface)" stroke="var(--accent-indigo)" stroke-width="1.5"/>
        <text x="95" y="48" text-anchor="middle" font-size="12" font-weight="700" fill="var(--accent-indigo)">BƯỚC 1: TRAO 2 TAY</text>
        <rect x="45" y="64" width="100" height="58" rx="6" fill="var(--accent-indigo-soft)" stroke="var(--accent-indigo)"/>
        <text x="95" y="90" text-anchor="middle" font-size="11" font-weight="700" fill="var(--text-primary)">山田商事 鈴木</text>
        <text x="95" y="108" text-anchor="middle" font-size="9.5" fill="var(--text-muted)">Xoay chữ về khách</text>
        <text x="95" y="148" text-anchor="middle" font-size="10.5" fill="var(--text-secondary)">Không che tên/logo</text>
        <text x="95" y="165" text-anchor="middle" font-size="10.5" fill="var(--text-secondary)">Đứng thẳng, hơi cúi</text>

        <rect x="193" y="24" width="154" height="156" rx="12" fill="var(--bg-surface)" stroke="var(--accent-vermilion)" stroke-width="1.5"/>
        <text x="270" y="48" text-anchor="middle" font-size="12" font-weight="700" fill="var(--accent-vermilion)">BƯỚC 2: THẤP HƠN</text>
        <rect x="220" y="62" width="100" height="32" rx="5" fill="var(--accent-vermilion-soft)" stroke="var(--accent-vermilion)"/>
        <text x="270" y="82" text-anchor="middle" font-size="10.5" font-weight="700" fill="var(--accent-vermilion)">Danh thiếp Khách (Cao)</text>
        <rect x="220" y="102" width="100" height="32" rx="5" fill="var(--matcha-soft)" stroke="var(--color-matcha)"/>
        <text x="270" y="122" text-anchor="middle" font-size="10.5" font-weight="700" fill="var(--color-matcha)">Danh thiếp Bạn (Thấp)</text>
        <text x="270" y="160" text-anchor="middle" font-size="10.5" fill="var(--text-secondary)">Đưa thấp hơn thể hiện kính trọng</text>

        <rect x="368" y="24" width="154" height="156" rx="12" fill="var(--bg-surface)" stroke="var(--color-matcha)" stroke-width="1.5"/>
        <text x="445" y="48" text-anchor="middle" font-size="12" font-weight="700" fill="var(--color-matcha)">BƯỚC 3: ĐẶT LÊN BÀN</text>
        <rect x="392" y="66" width="106" height="58" rx="6" fill="var(--bg-subtle)" stroke="var(--border-strong)"/>
        <rect x="404" y="76" width="82" height="38" rx="4" fill="var(--bg-surface)" stroke="var(--color-matcha)"/>
        <text x="445" y="99" text-anchor="middle" font-size="10.5" font-weight="700" fill="var(--text-primary)">Đặt trên hộp thẻ</text>
        <text x="445" y="148" text-anchor="middle" font-size="10.5" fill="var(--text-secondary)">Xếp theo thứ tự ghế</text>
        <text x="445" y="165" text-anchor="middle" font-size="10.5" fill="var(--text-secondary)">Không cất ngay vào túi</text>
      </svg>
    `;
  }
  // Default: Meeting Room Kamiza/Shimoza
  return `
    <svg viewBox="0 0 540 205" class="keigo-diagram-svg" role="img" aria-label="Sơ đồ vị trí ghế phòng họp Kamiza và Shimoza">
      <rect x="18" y="16" width="504" height="174" rx="12" fill="var(--bg-surface)" stroke="var(--border-strong)" stroke-width="1.5"/>
      <!-- Door on right -->
      <rect x="476" y="128" width="46" height="44" rx="6" fill="var(--bg-subtle)" stroke="var(--border-strong)" stroke-dasharray="3 2"/>
      <text x="499" y="154" text-anchor="middle" font-size="10.5" font-weight="700" fill="var(--text-secondary)">CỬA</text>

      <!-- Table -->
      <rect x="132" y="74" width="236" height="58" rx="8" fill="var(--bg-subtle)" stroke="var(--border-strong)" stroke-width="1.5"/>
      <text x="250" y="107" text-anchor="middle" font-size="12" font-weight="700" fill="var(--text-muted)">BÀN HỌP / TIẾP KHÁCH</text>

      <!-- Top VIP seats (Kamiza) -->
      <rect x="144" y="28" width="102" height="36" rx="8" fill="var(--accent-vermilion-soft)" stroke="var(--accent-vermilion)" stroke-width="1.8"/>
      <text x="195" y="50" text-anchor="middle" font-size="11.5" font-weight="700" fill="var(--accent-vermilion)">① 上座 (Khách VIP)</text>

      <rect x="258" y="28" width="102" height="36" rx="8" fill="var(--accent-indigo-soft)" stroke="var(--accent-indigo)"/>
      <text x="309" y="50" text-anchor="middle" font-size="11" font-weight="700" fill="var(--accent-indigo)">② Khách đi cùng</text>

      <!-- Bottom Host seats (Shimoza) -->
      <rect x="144" y="142" width="102" height="36" rx="8" fill="var(--accent-indigo-soft)" stroke="var(--accent-indigo)"/>
      <text x="195" y="164" text-anchor="middle" font-size="11" font-weight="700" fill="var(--accent-indigo)">③ Sếp công ty mình</text>

      <rect x="258" y="142" width="102" height="36" rx="8" fill="var(--matcha-soft)" stroke="var(--color-matcha)" stroke-width="1.8"/>
      <text x="309" y="164" text-anchor="middle" font-size="11.5" font-weight="700" fill="var(--color-matcha)">④ 下座 (Bạn • Gần cửa)</text>

      <!-- Wall / Window label -->
      <text x="74" y="98" text-anchor="middle" font-size="10.5" font-weight="700" fill="var(--accent-vermilion)">XA CỬA NHẤT</text>
      <text x="74" y="114" text-anchor="middle" font-size="10" fill="var(--text-muted)">(Vị trí trang trọng)</text>
    </svg>
  `;
}

export function renderKeigo(container, data, navigate, opts = {}) {
  const embedded = Boolean(opts.embedded);
  const cards = parseKeigoCards(data.keigoPractical?.questions || []);
  let mode = opts.initialSubTab || 'cards'; // cards | game | cheat
  let diagramTab = 'uchi_soto'; // uchi_soto | five_types | double_keigo | kamiza
  let diagramCollapsed = localStorage.getItem('bjt_keigo_diag_collapsed') === '1';
  let activeVerbIdx = 0; // Cỗ máy Đổi vai Kính ngữ 1 chạm
  let scenarioIdx = 0;
  let fiveTypeId = 'sonkei';
  let doubleCaseIdx = 0;
  let mannerSceneIdx = 0;
  let chapterFilter = 'all';
  let search = '';
  const selectedNgIdx = new Map();
  const openWhySet = new Set();
  const openQaSet = new Set();

  // Mini-game state
  let gameDeck = [];
  let gameIdx = 0;
  let gameScore = 0;
  let gameStreak = 0;
  let gameBestStreak = 0;
  let gameAnswered = null;
  let gameFinished = false;
  let gameTimed = true;
  let timeLeft = 10;
  let timerId = null;

  function stopTimer() {
    if (timerId) { clearInterval(timerId); timerId = null; }
  }

  function buildGameDeck(size = 12) {
    const pool = [];
    cards.forEach(c => {
      pool.push({
        cardId: c.id, scene: c.scene, chapterLabel: c.chapterLabel,
        phrase: c.okText, isOk: true, correctPhrase: c.okText,
        reason: c.okNote || 'Câu kính ngữ chuẩn mực, đúng vai vế trong môi trường công sở Nhật.',
        rawQuestion: c.rawQuestion
      });
      c.ngItems.forEach(ng => {
        pool.push({
          cardId: c.id, scene: c.scene, chapterLabel: c.chapterLabel,
          phrase: ng.text, isOk: false, correctPhrase: c.okText,
          reason: ng.reason, rawQuestion: c.rawQuestion
        });
      });
    });
    const oks = pool.filter(x => x.isOk).sort(() => Math.random() - 0.5).slice(0, Math.ceil(size / 2));
    const ngs = pool.filter(x => !x.isOk).sort(() => Math.random() - 0.5).slice(0, Math.floor(size / 2));
    return [...oks, ...ngs].sort(() => Math.random() - 0.5);
  }

  function startNewGame() {
    stopTimer();
    gameDeck = buildGameDeck(12);
    gameIdx = 0;
    gameScore = 0;
    gameStreak = 0;
    gameBestStreak = 0;
    gameAnswered = null;
    gameFinished = false;
    startCardTimer();
    draw();
  }

  function startCardTimer() {
    stopTimer();
    if (!gameTimed || mode !== 'game' || gameFinished || gameAnswered) return;
    timeLeft = 10;
    timerId = setInterval(() => {
      timeLeft -= 1;
      const bar = container.querySelector('#keigo-timer-fill');
      const lbl = container.querySelector('#keigo-timer-lbl');
      if (bar) bar.style.width = `${Math.max(0, (timeLeft / 10) * 100)}%`;
      if (lbl) lbl.textContent = `${Math.max(0, timeLeft)}s`;
      if (timeLeft <= 0) {
        stopTimer();
        submitGameChoice(null);
      }
    }, 1000);
  }

  function submitGameChoice(userSaysOk) {
    if (gameAnswered || gameFinished) return;
    stopTimer();
    const item = gameDeck[gameIdx];
    if (!item) return;
    const isCorrect = userSaysOk !== null && userSaysOk === item.isOk;
    if (isCorrect) {
      gameScore += 1;
      gameStreak += 1;
      if (gameStreak > gameBestStreak) gameBestStreak = gameStreak;
    } else {
      gameStreak = 0;
      if (item.rawQuestion) {
        store.recordAnswer(item.rawQuestion.id, false, {
          source: 'Game Bắt lỗi Kính ngữ',
          section: item.chapterLabel,
          question: item.rawQuestion.question,
          options: item.rawQuestion.options,
          answer: item.rawQuestion.answer,
          answer_text: item.rawQuestion.answer_text,
          explanation: item.rawQuestion.explanation
        });
      }
    }
    gameAnswered = { userSaysOk, isCorrect };
    draw();
  }

  function nextGameCard() {
    if (gameIdx + 1 >= gameDeck.length) {
      gameFinished = true;
      stopTimer();
    } else {
      gameIdx += 1;
      gameAnswered = null;
      startCardTimer();
    }
    draw();
  }

  function onKeyDown(e) {
    if (mode !== 'game') return;
    if (['INPUT', 'TEXTAREA'].includes(document.activeElement?.tagName)) return;
    if (!gameFinished && !gameAnswered) {
      if (e.key === '1' || e.key === 'ArrowLeft') { e.preventDefault(); submitGameChoice(false); }
      else if (e.key === '2' || e.key === 'ArrowRight') { e.preventDefault(); submitGameChoice(true); }
    } else if (!gameFinished && gameAnswered && (e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault();
      nextGameCard();
    }
  }
  window.addEventListener('keydown', onKeyDown);

  function renderDiagramPanel() {
    const sc = UCHI_SOTO_SCENARIOS[scenarioIdx] || UCHI_SOTO_SCENARIOS[0];
    const ft = FIVE_KEIGO_TYPES.find(x => x.id === fiveTypeId) || FIVE_KEIGO_TYPES[0];
    const dc = DOUBLE_KEIGO_CASES[doubleCaseIdx] || DOUBLE_KEIGO_CASES[0];
    const ms = MANNER_SCENES[mannerSceneIdx] || MANNER_SCENES[0];

    return `
      <div class="card visual-diagram-card">
        <div class="diagram-head-bar">
          <div class="diagram-tab-strip">
            <button class="chip-btn ${diagramTab === 'uchi_soto' ? 'active' : ''}" data-dtab="uchi_soto">1. ウチ・ソト</button>
            <button class="chip-btn ${diagramTab === 'five_types' ? 'active' : ''}" data-dtab="five_types">2. 5 loại Kính ngữ</button>
            <button class="chip-btn ${diagramTab === 'double_keigo' ? 'active' : ''}" data-dtab="double_keigo">3. Bẫy Kính ngữ kép</button>
            <button class="chip-btn ${diagramTab === 'kamiza' ? 'active' : ''}" data-dtab="kamiza">4. 上座・下座 &amp; Danh thiếp</button>
          </div>
          <button class="btn btn-sm btn-ghost" id="keigo-toggle-diag">
            ${diagramCollapsed ? 'Mở sơ đồ' : 'Thu gọn sơ đồ'}
            <span style="display:inline-flex;transform:${diagramCollapsed ? 'none' : 'rotate(180deg)'};transition:transform 0.15s">${ICONS.chevron}</span>
          </button>
        </div>

        ${!diagramCollapsed ? `
          <div class="diagram-grid" style="margin-top:12px">
            <div class="diagram-svg-wrap">
              ${diagramTab === 'uchi_soto' ? renderUchiSotoSvg(sc.activeArrow) : ''}
              ${diagramTab === 'five_types' ? renderFiveTypesSvg(ft.id) : ''}
              ${diagramTab === 'double_keigo' ? renderDoubleKeigoSvg(dc) : ''}
              ${diagramTab === 'kamiza' ? renderMannerSvg(ms.id) : ''}
            </div>

            <div class="diagram-info">
              ${diagramTab === 'uchi_soto' ? `
                <div class="diagram-pills">
                  ${UCHI_SOTO_SCENARIOS.map((item, idx) => `
                    <button class="chip-btn ${idx === scenarioIdx ? 'active' : ''}" data-sc="${idx}">${esc(item.title)}</button>
                  `).join('')}
                </div>
                <div style="margin-top:10px">
                  <span class="pill pill-vermilion">${esc(sc.badge)}</span>
                  <p style="margin:8px 0 10px;font-size:0.88rem;line-height:1.55;color:var(--text-primary)">${esc(sc.ruleVi)}</p>
                  <div class="mini-compare-pair">
                    <div class="mini-ng">${esc(sc.ng)}</div>
                    <div class="mini-ok">
                      <span>${esc(sc.ok)}</span>
                      <button class="btn-tts-inline" data-tts="${esc(sc.ok.replace(/^◎\s*/, ''))}" title="Nghe câu chuẩn">${ICONS.audio}</button>
                    </div>
                  </div>
                </div>
              ` : ''}

              ${diagramTab === 'five_types' ? `
                <div class="diagram-pills">
                  ${FIVE_KEIGO_TYPES.map(item => `
                    <button class="chip-btn ${item.id === ft.id ? 'active' : ''}" data-five="${item.id}">${esc(item.jp)}</button>
                  `).join('')}
                </div>
                <div style="margin-top:10px">
                  <span class="pill pill-indigo">${esc(ft.badge)}</span>
                  <div style="font-weight:700;font-size:0.95rem;margin-top:6px">${esc(ft.vi)}</div>
                  <p style="margin:6px 0 8px;font-size:0.87rem;line-height:1.55;color:var(--text-primary)">${esc(ft.ruleVi)}</p>
                  <div style="font-size:0.82rem;color:var(--accent-indigo);font-family:var(--font-jp);margin-bottom:8px"><strong>Từ điển hình:</strong> ${esc(ft.verbs)}</div>
                  <div class="mini-compare-pair">
                    <div class="mini-ng">${esc(ft.ng)}</div>
                    <div class="mini-ok">
                      <span>${esc(ft.ok)}</span>
                      <button class="btn-tts-inline" data-tts="${esc(ft.ok.replace(/^◎\s*/, '').split('／')[0])}" title="Nghe câu chuẩn">${ICONS.audio}</button>
                    </div>
                  </div>
                </div>
              ` : ''}

              ${diagramTab === 'double_keigo' ? `
                <div class="diagram-pills">
                  ${DOUBLE_KEIGO_CASES.map((item, idx) => `
                    <button class="chip-btn ${idx === doubleCaseIdx ? 'active' : ''}" data-dcase="${idx}">${esc(item.title)}</button>
                  `).join('')}
                </div>
                <div style="margin-top:10px">
                  <span class="pill ${dc.isException ? 'pill-matcha' : 'pill-vermilion'}">${dc.isException ? 'Ngoại lệ hợp lệ BJT' : 'Bẫy 二重敬語 hay gặp'}</span>
                  <p style="margin:8px 0 10px;font-size:0.88rem;line-height:1.55;color:var(--text-primary)">${esc(dc.ruleVi)}</p>
                  <div class="mini-compare-pair">
                    ${!dc.isException ? `<div class="mini-ng">${esc(dc.ng)}</div>` : ''}
                    <div class="mini-ok">
                      <span>${esc(dc.ok)}</span>
                      <button class="btn-tts-inline" data-tts="${esc(dc.ok.replace(/^◎\s*/, '').replace(/（.*）/, ''))}" title="Nghe câu chuẩn">${ICONS.audio}</button>
                    </div>
                  </div>
                </div>
              ` : ''}

              ${diagramTab === 'kamiza' ? `
                <div class="diagram-pills">
                  ${MANNER_SCENES.map((item, idx) => `
                    <button class="chip-btn ${idx === mannerSceneIdx ? 'active' : ''}" data-mscene="${idx}">${esc(item.title)}</button>
                  `).join('')}
                </div>
                <div style="margin-top:10px">
                  <span class="pill pill-indigo">${esc(ms.badge)}</span>
                  <p style="margin:8px 0 10px;font-size:0.88rem;line-height:1.55;color:var(--text-primary)">${esc(ms.ruleVi)}</p>
                  <div class="mini-compare-pair">
                    <div class="mini-ok">
                      <span>${esc(ms.ok)}</span>
                    </div>
                  </div>
                </div>
              ` : ''}
            </div>
          </div>
        ` : ''}
      </div>
    `;
  }

  function draw() {
    const chapters = Object.keys(CHAPTER_LABELS);
    const filteredCards = cards.filter(c => {
      if (chapterFilter !== 'all' && c.chapterKey !== chapterFilter) return false;
      if (!search) return true;
      const hay = `${c.scene} ${c.chapterLabel} ${c.okText} ${c.okNote} ${c.ngItems.map(n => n.text).join(' ')}`.toLowerCase();
      return hay.includes(search.toLowerCase());
    });

    container.innerHTML = `
      ${!embedded ? `
        <div class="page-header">
          <div>
            <h1 class="page-title">Kính ngữ Thực chiến (4 Sơ đồ &amp; 62 Tình huống)</h1>
            <p class="page-desc">Học nhanh bằng 4 sơ đồ trực quan, thẻ đối chiếu Câu sai – Câu chuẩn và trò chơi bắt lỗi phản xạ.</p>
          </div>
        </div>
      ` : ''}

      <!-- Single Compact 1-Row Toolbar: Mode + Topic Dropdown + Search -->
      <div class="compact-control-bar">
        <div class="submode-group">
          <button class="submode-btn ${mode === 'cards' ? 'active' : ''}" data-mode="cards">${ICONS.layers} Thẻ ×/◎ (${cards.length})</button>
          <button class="submode-btn ${mode === 'game' ? 'active' : ''}" data-mode="game">${ICONS.zap} Bắt lỗi nhanh</button>
          <button class="submode-btn ${mode === 'cheat' ? 'active' : ''}" data-mode="cheat">${ICONS.book} Đổi vai & Bảng từ</button>
        </div>
        <div style="display:flex;gap:6px;flex-wrap:wrap">
          <button class="btn btn-sm" id="keigo-launch-blitz">${ICONS.zap} 60s Blitz (496 mẫu)</button>
          <button class="btn btn-sm" id="keigo-launch-manner">${ICONS.compass} Sơ đồ 上座・下座</button>
        </div>
        ${mode === 'cards' ? `
          <select class="search-input compact-select" id="keigo-chap-select" aria-label="Chọn chủ đề Kính ngữ">
            <option value="all" ${chapterFilter === 'all' ? 'selected' : ''}>Tất cả chủ đề (${cards.length})</option>
            ${chapters.map(ch => `<option value="${esc(ch)}" ${chapterFilter === ch ? 'selected' : ''}>${esc(CHAPTER_LABELS[ch])}</option>`).join('')}
          </select>
          <input class="search-input compact-search" id="keigo-card-search" type="search" placeholder="Tìm tình huống, mẫu câu..." value="${esc(search)}">
        ` : ''}
      </div>

      ${mode === 'cards' ? `
        ${renderDiagramPanel()}

        <div class="keigo-cards-grid">
          ${filteredCards.map(c => {
            const ngIdx = selectedNgIdx.get(c.id) || 0;
            const curNg = c.ngItems[ngIdx] || c.ngItems[0] || { text: '', reason: '' };
            const showWhy = openWhySet.has(c.id);
            const bmId = `keigo_card_${c.id}`;
            const isBm = store.isBookmarked(bmId);
            return `
              <div class="keigo-vs-card">
                <div class="keigo-vs-head">
                  <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
                    <span class="pill pill-indigo">#${c.num}</span>
                    <span class="keigo-scene-title">${esc(c.scene)}</span>
                    <span class="pill">${esc(c.chapterLabel)}</span>
                  </div>
                  <button class="btn btn-icon btn-sm" data-bm="${esc(c.id)}" title="Lưu vào Sổ tay">
                    ${isBm ? ICONS.bookmarkFilled : ICONS.bookmark}
                  </button>
                </div>

                <div class="keigo-vs-body">
                  <div class="vs-box vs-ng">
                    <div class="vs-box-top">
                      <span class="vs-badge vs-badge-ng">× Hay nói sai</span>
                      ${c.ngItems.length > 1 ? `
                        <div class="ng-dots">
                          ${c.ngItems.map((_, i) => `
                            <button class="ng-dot ${i === ngIdx ? 'active' : ''}" data-card="${esc(c.id)}" data-ng="${i}" title="Ví dụ sai ${i + 1}">Lỗi ${i + 1}</button>
                          `).join('')}
                        </div>
                      ` : ''}
                    </div>
                    <div class="vs-jp-text">${esc(curNg.text)}</div>
                  </div>

                  <div class="vs-box vs-ok">
                    <div class="vs-box-top">
                      <span class="vs-badge vs-badge-ok">◎ Chuẩn BJT J1+</span>
                      <button class="btn btn-sm btn-tts-pill" data-tts="${esc(c.okText)}" title="Nghe phát âm chuẩn">
                        ${ICONS.audio} Nghe
                      </button>
                    </div>
                    <div class="vs-jp-text vs-jp-ok">${esc(c.okText)}</div>
                  </div>
                </div>

                <div class="keigo-vs-foot">
                  <button class="btn-link-subtle" data-why="${esc(c.id)}">
                    ${showWhy ? 'Ẩn giải thích' : 'Vì sao câu bên trái sai? Xem lưu ý'}
                  </button>
                  ${showWhy ? `
                    <div class="keigo-why-panel">
                      <div class="why-row why-ng"><strong>Điểm sai:</strong> <span style="font-family:var(--font-jp)">${formatExplanationHtml(curNg.reason)}</span></div>
                      ${c.okNote ? `<div class="why-row why-ok"><strong>Ghi nhớ:</strong> <span style="font-family:var(--font-jp)">${formatExplanationHtml(c.okNote)}</span></div>` : ''}
                    </div>
                  ` : ''}
                </div>
              </div>
            `;
          }).join('')}
        </div>
      ` : ''}

      ${mode === 'game' ? renderGameSection() : ''}
      ${mode === 'cheat' ? renderCheatSection() : ''}
    `;

    bindEvents();
  }

  function renderGameSection() {
    if (!gameDeck.length) gameDeck = buildGameDeck(12);
    if (gameFinished) {
      const pct = Math.round((gameScore / gameDeck.length) * 100);
      return `
        <div class="card game-arena-card" style="text-align:center;padding:32px 20px">
          <span class="pill pill-indigo">KẾT QUẢ LƯỢT CHƠI</span>
          <h2 style="font-size:1.8rem;margin:12px 0 6px;font-variant-numeric:tabular-nums">
            Đúng ${gameScore} / ${gameDeck.length} câu (${pct}%)
          </h2>
          <p style="color:var(--text-secondary);margin-bottom:20px">
            Chuỗi Combo cao nhất: <strong>${gameBestStreak} câu liên tiếp</strong>.
            ${pct >= 80 ? 'Phản xạ kính ngữ công sở của bạn rất sắc bén!' : 'Các câu nhầm đã được tự động lưu vào Sổ tay để bạn ôn lại.'}
          </p>
          <div style="display:flex;justify-content:center;gap:10px;flex-wrap:wrap">
            <button class="btn btn-primary" id="game-restart-btn">${ICONS.refresh} Chơi lượt mới (12 câu khác)</button>
            <button class="btn" data-mode="cards">Xem lại Thẻ đối chiếu</button>
          </div>
        </div>
      `;
    }

    const item = gameDeck[gameIdx];
    return `
      <div class="card game-arena-card">
        <div class="game-top-bar">
          <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap">
            <span class="pill pill-indigo">Câu ${gameIdx + 1} / ${gameDeck.length}</span>
            <span class="pill">${esc(item.chapterLabel)}</span>
            <span class="combo-badge ${gameStreak >= 3 ? 'hot' : ''}">${ICONS.zap} Combo: ${gameStreak}</span>
          </div>
          <div style="display:flex;align-items:center;gap:10px">
            <label style="font-size:0.8rem;color:var(--text-secondary);display:flex;align-items:center;gap:5px;cursor:pointer">
              <input type="checkbox" id="game-timed-toggle" ${gameTimed ? 'checked' : ''}> Đếm ngược 10s
            </label>
            <span class="pill" style="font-variant-numeric:tabular-nums">Điểm: ${gameScore}</span>
          </div>
        </div>

        ${gameTimed ? `
          <div class="game-timer-track">
            <div class="game-timer-fill" id="keigo-timer-fill" style="width:${Math.max(0, (timeLeft / 10) * 100)}%"></div>
          </div>
        ` : ''}

        <div class="game-stage">
          <div class="game-context-tag">Bối cảnh: <strong>${esc(item.scene)}</strong> ${gameTimed && !gameAnswered ? `<span id="keigo-timer-lbl" class="timer-pill">${timeLeft}s</span>` : ''}</div>
          <div class="game-speech-bubble">
            <p class="game-phrase-jp">「${esc(item.phrase)}」</p>
            <button class="btn btn-sm btn-tts-pill" data-tts="${esc(item.phrase)}">${ICONS.audio} Nghe câu này</button>
          </div>
          <p class="game-prompt-vi">Trong môi trường công sở Nhật, nói câu trên là <strong>Thất lễ / Sai</strong> hay <strong>Chuẩn mực</strong>?</p>

          ${!gameAnswered ? `
            <div class="game-choice-row">
              <button class="game-choice-btn choice-ng" id="btn-guess-ng">
                <span class="choice-symbol">×</span>
                <span><strong>Thất lễ / Sai</strong><small>Phím ← hoặc 1</small></span>
              </button>
              <button class="game-choice-btn choice-ok" id="btn-guess-ok">
                <span class="choice-symbol">◎</span>
                <span><strong>Chuẩn công sở</strong><small>Phím → hoặc 2</small></span>
              </button>
            </div>
          ` : `
            <div class="game-feedback ${gameAnswered.isCorrect ? 'fb-correct' : 'fb-wrong'}">
              <div class="fb-headline">
                <strong>${gameAnswered.userSaysOk === null ? 'Hết giờ!' : (gameAnswered.isCorrect ? 'Chính xác!' : 'Chưa đúng!')}</strong>
                <span>Câu trên là: <strong>${item.isOk ? '◎ CÂU CHUẨN BJT' : '× CÂU SAI / THẤT LỄ'}</strong></span>
              </div>
              ${!item.isOk ? `
                <div class="fb-fix">
                  <span>Phải sửa thành:</span>
                  <strong style="font-family:var(--font-jp)">◎ ${esc(item.correctPhrase)}</strong>
                  <button class="btn-tts-inline" data-tts="${esc(item.correctPhrase)}" title="Nghe câu chuẩn">${ICONS.audio}</button>
                </div>
              ` : ''}
              <div class="fb-reason" style="font-family:var(--font-jp)">${formatExplanationHtml(item.reason)}</div>
              <div style="margin-top:12px;display:flex;justify-content:flex-end">
                <button class="btn btn-primary" id="btn-game-next">
                  ${gameIdx + 1 >= gameDeck.length ? 'Xem tổng kết' : 'Câu tiếp theo →'} (Enter)
                </button>
              </div>
            </div>
          `}
        </div>
      </div>
    `;
  }

  function renderCheatSection() {
    const qas = data.keigo?.chapter3_qas || [];
    const VERB_TRANSFORMER = [
      { base: '行く・来る', meaning: 'Đi / Đến', sonkei: 'いらっしゃる・お越しになる', sonkeiEx: '社長は明日、東京へいらっしゃいます。', kenjo: '伺う（うかがう）', kenjoEx: '明日、御社へ伺います。', teicho: '参る（まいる）', teichoEx: 'ただいま参ります。' },
      { base: 'いる', meaning: 'Ở / Có mặt', sonkei: 'いらっしゃる', sonkeiEx: '部長はただいま会議室にいらっしゃいます。', kenjo: '（Không dùng trực tiếp）', kenjoEx: '— Dùng 丁重語 おります bên cạnh.', teicho: 'おる（おります）', teichoEx: '田中は席におります。' },
      { base: '見る', meaning: 'Xem / Đọc', sonkei: 'ご覧になる', sonkeiEx: 'こちらの資料をご覧になりましたか。', kenjo: '拝見する', kenjoEx: 'メールを拝見いたしました。', teicho: '見る（見ます）', teichoEx: '後ほど確認いたします。' },
      { base: '言う', meaning: 'Nói', sonkei: 'おっしゃる', sonkeiEx: '課長がおっしゃった通りです。', kenjo: '申し上げる', kenjoEx: '改めてお礼申し上げます。', teicho: '申す（申します）', teichoEx: 'ABC商事の田中と申します。' },
      { base: '食べる・飲む', meaning: 'Ăn / Uống', sonkei: '召し上がる', sonkeiEx: 'どうぞお召し上がりください。', kenjo: 'いただく', kenjoEx: 'コーヒーをいただきます。', teicho: 'いただく', teichoEx: 'おいしくいただきました。' },
      { base: '知る', meaning: 'Biết', sonkei: 'ご存じだ', sonkeiEx: '佐藤様をご存じでしょうか。', kenjo: '存じ上げる', kenjoEx: 'お名前は以前より存じ上げております。', teicho: '存じる（存じます）', teichoEx: '私もその件は存じております。' },
      { base: 'する', meaning: 'Làm', sonkei: 'なさる', sonkeiEx: 'ご出張はいつなさいますか。', kenjo: 'いたす', kenjoEx: '私がご案内いたします。', teicho: 'いたす（いたします）', teichoEx: 'すぐに対応いたします。' },
      { base: '会う', meaning: 'Gặp gỡ', sonkei: 'お会いになる', sonkeiEx: '社長は来客とお会いになっています。', kenjo: 'お目にかかる', kenjoEx: '初めてお目にかかります。', teicho: '会う（お会いします）', teichoEx: '来週またお会いいたします。' }
    ];
    const v = VERB_TRANSFORMER[activeVerbIdx] || VERB_TRANSFORMER[0];
    return `
      <div class="card" style="margin-bottom:16px">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:10px">
          <div>
            <h3 style="font-size:1.05rem;margin:0 0 2px">Cỗ máy "Đổi vai Kính ngữ" 1 chạm</h3>
            <p style="font-size:0.83rem;color:var(--text-secondary);margin:0">Chọn 1 trong 8 động từ hay thi BJT nhất để xem ngay 3 sắc thái kèm câu mẫu có giọng đọc Nhật.</p>
          </div>
          <span class="pill pill-indigo">${esc(v.base)} • ${esc(v.meaning)}</span>
        </div>
        <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:14px">
          ${VERB_TRANSFORMER.map((item, idx) => `
            <button class="btn btn-sm ${idx === activeVerbIdx ? 'btn-primary' : ''}" data-verb-idx="${idx}">${esc(item.base)}</button>
          `).join('')}
        </div>
        <div class="keigo-transformer-grid">
          <div class="kt-box kt-sonkei">
            <div class="kt-head"><span>尊敬語 (Nâng Khách ↑)</span><button class="btn-tts-inline" data-tts="${esc(v.sonkeiEx)}" title="Nghe câu mẫu">${ICONS.audio}</button></div>
            <div class="kt-form jp-text">${esc(v.sonkei)}</div>
            <div class="kt-ex jp-text">${esc(v.sonkeiEx)}</div>
          </div>
          <div class="kt-box kt-kenjo">
            <div class="kt-head"><span>謙譲語Ⅰ (Hạ mình trước Khách ↓)</span><button class="btn-tts-inline" data-tts="${esc(v.kenjoEx)}" title="Nghe câu mẫu">${ICONS.audio}</button></div>
            <div class="kt-form jp-text">${esc(v.kenjo)}</div>
            <div class="kt-ex jp-text">${esc(v.kenjoEx)}</div>
          </div>
          <div class="kt-box kt-teicho">
            <div class="kt-head"><span>丁重語 (Lịch sự về mình)</span><button class="btn-tts-inline" data-tts="${esc(v.teichoEx)}" title="Nghe câu mẫu">${ICONS.audio}</button></div>
            <div class="kt-form jp-text">${esc(v.teicho)}</div>
            <div class="kt-ex jp-text">${esc(v.teichoEx)}</div>
          </div>
        </div>
      </div>

      <div class="card" style="margin-bottom:16px">
        <h3 style="font-size:1.05rem;margin-bottom:4px">Bảng tổng hợp nhanh 8 động từ Kính ngữ</h3>
        <p style="font-size:0.84rem;color:var(--text-secondary);margin-bottom:12px">Nắm chắc 8 cặp biến đổi đặc biệt này sẽ giải quyết được hơn 70% câu ngữ pháp kính ngữ trong BJT.</p>
        <div class="clean-table-wrap">
          <table class="clean-table">
            <thead>
              <tr>
                <th>Động từ gốc</th>
                <th>Tôn kính ngữ (Nâng Khách ↑)</th>
                <th>Khiêm nhường ngữ (Hạ Mình ↓)</th>
              </tr>
            </thead>
            <tbody>
              ${CORE_VERB_TABLE.map(r => `
                <tr>
                  <td><strong>${esc(r.base)}</strong></td>
                  <td style="color:var(--accent-indigo);font-family:var(--font-jp);font-weight:600">${esc(r.sonkei)}</td>
                  <td style="color:var(--color-matcha);font-family:var(--font-jp);font-weight:600">${esc(r.kenjo)}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>

      <div class="card">
        <h3 style="font-size:1.02rem;margin-bottom:4px">36 Tình huống hỏi đáp chuyên sâu (Bộ Văn hóa Nhật Bản)</h3>
        <p style="font-size:0.83rem;color:var(--text-secondary);margin-bottom:12px">Tài liệu tham khảo nâng cao dành cho mục tiêu J1+ khi gặp các ca kính ngữ tranh cãi (như させていただく, ご〜いただく).</p>
        <div>
          ${qas.map(q => {
            const isOpen = openQaSet.has(q.question_no);
            return `
              <div class="accordion-item ${isOpen ? 'open' : ''}" data-qno="${q.question_no}">
                <button class="accordion-header">
                  <span style="display:flex;align-items:flex-start;gap:10px;text-align:left">
                    <span class="pill pill-indigo mono" style="flex-shrink:0">Q${q.question_no}</span>
                    <span style="display:flex;flex-direction:column;gap:2px;min-width:0">
                      ${q.title_vi ? `<strong style="font-size:13.8px;color:var(--ink);line-height:1.4">${esc(q.title_vi)}</strong>` : ''}
                      <span style="font-family:var(--font-jp);font-size:12.5px;color:var(--muted);line-height:1.5">${esc(reflowJapanese(q.question))}</span>
                    </span>
                  </span>
                  <span style="flex-shrink:0;transform:${isOpen ? 'rotate(180deg)' : 'none'};transition:transform 0.15s">${ICONS.chevron}</span>
                </button>
                <div class="accordion-body">
                  ${q.summary_vi ? `
                    <div style="padding:12px 14px;border-radius:10px;background:var(--indigo-soft);border:1px solid var(--indigo-border);margin-bottom:10px;font-size:13.5px;line-height:1.6">
                      <div style="font-weight:700;color:var(--indigo);margin-bottom:4px">Tóm tắt thực chiến BJT</div>
                      <div style="color:var(--ink)">${esc(q.summary_vi)}</div>
                      ${q.do_dont_vi ? `<div style="margin-top:6px;padding-top:6px;border-top:1px dashed var(--indigo-border);font-weight:600;color:var(--matcha)">${esc(q.do_dont_vi)}</div>` : ''}
                    </div>
                  ` : ''}
                  <details>
                    <summary style="cursor:pointer;font-size:12.5px;font-weight:600;color:var(--muted)">Xem giải thích gốc tiếng Nhật</summary>
                    <div class="jp-prose" style="font-size:0.88rem;margin-top:8px">${esc(reflowJapanese(q.explanation))}</div>
                  </details>
                </div>
              </div>
            `;
          }).join('')}
        </div>
      </div>
    `;
  }

  function bindEvents() {
    container.querySelectorAll('[data-mode]').forEach(btn => {
      btn.addEventListener('click', () => {
        mode = btn.dataset.mode;
        if (mode === 'game') {
          if (!gameDeck.length || gameFinished) startNewGame();
          else startCardTimer();
        } else {
          stopTimer();
        }
        draw();
      });
    });

    container.querySelector('#keigo-launch-blitz')?.addEventListener('click', () => {
      navigate?.('quest', { subMode: 'minigames', gameId: 'keigo_blitz' });
    });
    container.querySelector('#keigo-launch-manner')?.addEventListener('click', () => {
      navigate?.('quest', { subMode: 'minigames', gameId: 'manner_svg' });
    });
    container.querySelectorAll('[data-verb-idx]').forEach(btn => {
      btn.addEventListener('click', () => { activeVerbIdx = Number(btn.dataset.verbIdx); draw(); });
    });
    container.querySelector('#keigo-toggle-diag')?.addEventListener('click', () => {
      diagramCollapsed = !diagramCollapsed;
      try { localStorage.setItem('bjt_keigo_diag_collapsed', diagramCollapsed ? '1' : '0'); } catch {}
      draw();
    });

    container.querySelectorAll('[data-dtab]').forEach(btn => {
      btn.addEventListener('click', () => {
        diagramTab = btn.dataset.dtab;
        if (diagramCollapsed) {
          diagramCollapsed = false;
          try { localStorage.setItem('bjt_keigo_diag_collapsed', '0'); } catch {}
        }
        draw();
      });
    });

    container.querySelectorAll('[data-sc]').forEach(btn => {
      btn.addEventListener('click', () => { scenarioIdx = Number(btn.dataset.sc); draw(); });
    });

    container.querySelectorAll('[data-five]').forEach(el => {
      el.addEventListener('click', () => { fiveTypeId = el.dataset.five; draw(); });
    });

    container.querySelectorAll('[data-dcase]').forEach(btn => {
      btn.addEventListener('click', () => { doubleCaseIdx = Number(btn.dataset.dcase); draw(); });
    });

    container.querySelectorAll('[data-mscene]').forEach(btn => {
      btn.addEventListener('click', () => { mannerSceneIdx = Number(btn.dataset.mscene); draw(); });
    });

    container.querySelector('#keigo-chap-select')?.addEventListener('change', e => {
      chapterFilter = e.target.value;
      draw();
    });

    const sInput = container.querySelector('#keigo-card-search');
    if (sInput) {
      sInput.addEventListener('input', e => {
        search = e.target.value;
        const pos = e.target.selectionStart;
        draw();
        const next = container.querySelector('#keigo-card-search');
        if (next) { next.focus(); next.setSelectionRange(pos, pos); }
      });
    }

    container.querySelectorAll('[data-ng]').forEach(btn => {
      btn.addEventListener('click', () => { selectedNgIdx.set(btn.dataset.card, Number(btn.dataset.ng)); draw(); });
    });

    container.querySelectorAll('[data-why]').forEach(btn => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.why;
        if (openWhySet.has(id)) openWhySet.delete(id);
        else openWhySet.add(id);
        draw();
      });
    });

    container.querySelectorAll('[data-tts]').forEach(btn => {
      btn.addEventListener('click', e => { e.stopPropagation(); speakJapanese(btn.dataset.tts); });
    });

    container.querySelectorAll('[data-bm]').forEach(btn => {
      btn.addEventListener('click', () => {
        const c = cards.find(x => x.id === btn.dataset.bm);
        if (!c) return;
        const added = store.toggleBookmark({
          id: `keigo_card_${c.id}`,
          type: 'keigo',
          title: `Kính ngữ #${c.num}: ${c.scene}`,
          jp: `◎ ${c.okText}\n× ${c.ngItems[0]?.text || ''}`,
          note: c.okNote,
          route: 'knowledge',
          params: { tab: 'keigo' }
        });
        showToast(added ? 'Đã lưu thẻ Kính ngữ vào Sổ tay' : 'Đã bỏ lưu thẻ');
        draw();
      });
    });

    container.querySelector('#btn-guess-ng')?.addEventListener('click', () => submitGameChoice(false));
    container.querySelector('#btn-guess-ok')?.addEventListener('click', () => submitGameChoice(true));
    container.querySelector('#btn-game-next')?.addEventListener('click', () => nextGameCard());
    container.querySelector('#game-restart-btn')?.addEventListener('click', () => startNewGame());
    container.querySelector('#game-timed-toggle')?.addEventListener('change', e => {
      gameTimed = e.target.checked;
      if (gameTimed) startCardTimer();
      else stopTimer();
      draw();
    });

    container.querySelectorAll('.accordion-item').forEach(item => {
      const qno = Number(item.dataset.qno);
      item.querySelector('.accordion-header')?.addEventListener('click', () => {
        if (openQaSet.has(qno)) openQaSet.delete(qno);
        else openQaSet.add(qno);
        draw();
      });
    });
  }

  draw();

  return () => {
    stopTimer();
    window.removeEventListener('keydown', onKeyDown);
  };
}
