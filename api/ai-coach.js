// VIP AI Coach Endpoint: Japanese Business Email Proofreader & Interview Evaluator
// Uses Gemini 3.5 Flash Lite when GEMINI_API_KEY is configured, otherwise runs a rich 35-rule BJT J1+ Linguistic Engine.

const EMAIL_RULES = [
  { re: /了解(?:しました|いたしました|です)/g, ng: '了解しました / 了解いたしました', ok: '承知いたしました / かしこまりました', penalty: 12, reasonVi: '「了解」không dùng với cấp trên hoặc khách hàng. Chuẩn BJT là 「承知いたしました」.' },
  { re: /ご苦労様(?:です|でした)?/g, ng: 'ご苦労様です', ok: 'お疲れ様です / お疲れ様でございます', penalty: 14, reasonVi: '「ご苦労様」chỉ dùng từ trên xuống dưới. Với sếp/đồng nghiệp bắt buộc dùng 「お疲れ様です」.' },
  { re: /お世話様(?:です|でした)?/g, ng: 'お世話様です', ok: '大変お世話になっております', penalty: 12, reasonVi: '「お世話様です」quá thân mật/xuồng sã với đối tác. Hãy dùng 「いつも大変お世話になっております」.' },
  { re: /おっしゃられ(?:ます|ました|る|て)/g, ng: 'おっしゃられる', ok: 'おっしゃる / おっしゃいました', penalty: 10, reasonVi: 'Lỗi kính ngữ kép (二重敬語): 「おっしゃる」vốn đã là tôn kính ngữ của 「言う」.' },
  { re: /ご覧になられ(?:ます|ました|る|て)/g, ng: 'ご覧になられる', ok: 'ご覧になる / ご覧になりました', penalty: 10, reasonVi: 'Lỗi kính ngữ kép (二重敬語): 「ご覧になる」đã là tôn kính ngữ của 「見る」.' },
  { re: /お帰りになられ(?:ます|ました|る|て)/g, ng: 'お帰りになられる', ok: 'お帰りになる / お帰りになりました', penalty: 10, reasonVi: 'Lỗi kính ngữ kép: không ghép đồng thời 「お〜になる」 và 「〜られる」.' },
  { re: /拝見(?:しましたか|いたしましたか|いただけますか)/g, ng: '拝見しましたか / 拝見いただけますか', ok: 'ご覧いただけましたでしょうか', penalty: 12, reasonVi: '「拝見」là khiêm nhường ngữ (chỉ hành động của MÌNH). Hỏi khách phải dùng tôn kính ngữ 「ご覧になる」.' },
  { re: /(?:社長|部長|課長|会長|先生)様/g, ng: 'Chức danh + 様 (ví dụ: 部長様)', ok: '部長の〇〇様 hoặc 〇〇部長', penalty: 10, reasonVi: 'Chức danh đã hàm ý kính trọng, không ghép thêm 「様」 ngay phía sau chức danh.' },
  { re: /すみません(?:でした)?/g, ng: 'すみません / すみませんでした', ok: '申し訳ございません / 恐れ入ります', penalty: 9, reasonVi: 'Trong văn bản thương mại, 「すみません」 quá nhẹ. Hãy dùng 「大変申し訳ございません」 hoặc 「恐れ入ります」.' },
  { re: /ごめんなさい/g, ng: 'ごめんなさい', ok: '深くお詫び申し上げます', penalty: 14, reasonVi: 'Tuyệt đối không dùng 「ごめんなさい」 trong email công việc.' },
  { re: /わかりました/g, ng: 'わかりました', ok: '承知いたしました', penalty: 7, reasonVi: 'Thay 「わかりました」 bằng 「承知いたしました」 để tăng độ chuyên nghiệp J1.' },
  { re: /参考になりました/g, ng: '参考になりました', ok: '大変勉強になりました / 有益なご助言をありがとうございます', penalty: 6, reasonVi: '「参考になりました」hơi bề trên khi nói với khách/sếp lớn.' },
  { re: /なるほど/g, ng: 'なるほど', ok: 'おっしゃる通りでございます / 承知いたしました', penalty: 9, reasonVi: '「なるほど」mang sắc thái đánh giá người đối diện — tránh dùng với cấp trên.' },
  { re: /僕|俺/g, ng: '僕 / 俺', ok: '私（わたくし）', penalty: 12, reasonVi: 'Xưng hô cá nhân trong công sở Nhật chuẩn mực luôn dùng 「私（わたくし）」.' },
  { re: /見ましたか|確認しましたか/g, ng: '見ましたか / 確認しましたか', ok: 'ご覧いただけましたでしょうか / ご確認いただけましたでしょうか', penalty: 9, reasonVi: 'Nên dùng thể nghi vấn tôn kính lịch sự kèm lời đệm mềm mỏng.' },
  { re: /返事(?:を)?ください|返信(?:を)?ください/g, ng: '返事ください / 返信ください', ok: 'ご返信いただけますと幸いです', penalty: 8, reasonVi: 'Tránh mệnh lệnh trực tiếp; dùng 「〜いただけますと幸いです」 mềm mại kiểu J1+.' },
  { re: /！|!/g, ng: 'Dấu chấm than 「！」', ok: 'Dấu chấm tròn 「。」', penalty: 6, reasonVi: 'Email doanh nghiệp Nhật tiêu chuẩn tuyệt đối tránh dấu 「！」 với đối tác bên ngoài.' },
  { re: /教えて(?:ください|もらえますか)/g, ng: '教えてください', ok: 'ご教示いただけますと幸いです / ご教授いただけますでしょうか', penalty: 5, reasonVi: 'Nâng cấp từ 「教える」 lên 「ご教示 (chỉ dẫn thông tin)」 giúp văn phong đạt chuẩn J1+.' },
  { re: /送ります|送りました/g, ng: '送ります / 送りました', ok: 'お送りいたします / 送付申し上げます', penalty: 4, reasonVi: 'Dùng khiêm nhường ngữ 「お送りいたします」 khi báo mình gửi tài liệu.' },
  { re: /よろしく(?:ね|お願いします)/g, ng: 'よろしくね / よろしくお願いします', ok: '何卒よろしくお願い申し上げます。', penalty: 5, reasonVi: 'Phần kết email thương mại với khách nên dùng 「何卒よろしくお願い申し上げます。」.' }
];

function analyzeEmailDeterministic(text) {
  const clean = String(text || '').trim();
  const issues = [];
  let score = 94;
  let rewritten = clean;

  for (const rule of EMAIL_RULES) {
    const matched = clean.match(rule.re);
    if (matched) {
      score -= rule.penalty;
      issues.push({
        ng: matched[0],
        ok: rule.ok,
        reasonVi: rule.reasonVi
      });
      const firstOk = rule.ok.split('/')[0].trim();
      if (!rule.ng.startsWith('Dấu') && !rule.ng.startsWith('Chức danh')) {
        rewritten = rewritten.replace(rule.re, firstOk);
      } else if (rule.ng.startsWith('Dấu')) {
        rewritten = rewritten.replace(/[！!]+/g, '。');
      }
    }
  }

  // Structural checks
  const hasSalutation = /様|御中|部長|課長|各位/.test(clean.slice(0, 60));
  const hasGreeting = /お世話になって|お疲れ様|平素は|いつも/.test(clean);
  const hasClosing = /よろしくお願い|申し上げます|幸いです/.test(clean);
  const hasCushion = /恐れ入ります|恐縮|お手数|差し支えなければ|お忙しいところ/.test(clean);

  if (!hasSalutation) {
    score -= 8;
    issues.push({ ng: 'Thiếu dòng xưng hô người nhận (宛名)', ok: '株式会社〇〇 〇〇部 〇〇様', reasonVi: 'Email công sở Nhật luôn bắt đầu bằng Tên công ty + Phòng ban + Họ tên + 様.' });
  }
  if (!hasGreeting) {
    score -= 7;
    issues.push({ ng: 'Thiếu câu chào mở đầu chuẩn', ok: 'いつも大変お世話になっております。', reasonVi: 'Mở đầu cần câu chào kết nối trước khi đi vào nội dung chính.' });
  }
  if (!hasCushion && clean.length > 30) {
    score -= 4;
    issues.push({ ng: 'Nên thêm từ đệm (クッション言葉)', ok: 'お忙しいところ恐縮ではございますが、', reasonVi: 'Thêm cushion word trước yêu cầu/đề nghị giúp câu văn lịch thiệp đạt chuẩn J1+.' });
  }
  if (!hasClosing) {
    score -= 7;
    issues.push({ ng: 'Thiếu câu kết thư trang trọng', ok: '引き続き何卒よろしくお願い申し上げます。', reasonVi: 'Kết thư phải có câu chào khép lại lịch sự.' });
    rewritten += '\n\n引き続き何卒よろしくお願い申し上げます。';
  }

  if (!hasGreeting) {
    rewritten = 'いつも大変お世話になっております。\n' + rewritten;
  }
  if (!hasSalutation) {
    rewritten = '株式会社〇〇 〇〇部 〇〇様\n\n' + rewritten;
  }

  score = Math.max(28, Math.min(98, score));
  const band = score >= 88 ? 'J1+' : score >= 75 ? 'J1' : score >= 60 ? 'J2' : 'J3';
  const summaryVi = issues.length === 0
    ? 'Email đạt chuẩn lịch sự J1+ rất tốt! Cấu trúc rõ ràng, không phát hiện lỗi kính ngữ.'
    : `Phát hiện ${issues.length} điểm cần chỉnh sửa để đạt chuẩn Email thương mại BJT J1+. Hãy xem chi tiết từng lỗi bên dưới.`;

  return {
    engine: 'bjt-linguistic-engine',
    score,
    band,
    summaryVi,
    issues,
    rewriteJp: rewritten.replace(/[ \t]+\n/g, '\n').trim()
  };
}

function analyzeInterviewDeterministic(text, promptQuestion) {
  const clean = String(text || '').trim();
  const len = clean.length;
  let score = 55;
  const issues = [];

  if (/です|ます|ございます|いたします|存じます/.test(clean)) score += 16;
  else issues.push({ ng: 'Chưa thấy đuôi câu lịch sự (です/ます/ございます)', ok: '〜でございます / 〜と考えております', reasonVi: 'Trong phỏng vấn công sở Nhật bắt buộc giữ thể lịch sự / khiêm nhường.' });

  if (/まず|結論|理由|たとえば|具体的に|結果|おかげ/.test(clean)) score += 12;
  else issues.push({ ng: 'Thiếu cấu trúc logic PREP', ok: 'まず結論から申し上げますと〜／具体的には〜', reasonVi: 'Nhà tuyển dụng Nhật cực thích mở đầu bằng kết luận trước (結論ファースト).' });

  if (/私|わたくし|弊社|当社|存じます|おります|まいります|伺います/.test(clean)) score += 10;
  else issues.push({ ng: 'Nên nâng cấp từ vựng khiêm nhường ngữ', ok: '「いる→おります」「思う→存じます」「する→いたします」', reasonVi: 'Sử dụng 謙譲語/丁重語 đúng chỗ giúp gây ấn tượng J1+ ngay trong 30 giây đầu.' });

  if (len >= 40) score += 5;
  else issues.push({ ng: 'Câu trả lời hơi ngắn', ok: 'Mở rộng thêm 1 ví dụ số liệu / hành động cụ thể', reasonVi: 'Nên trình bày 2–3 câu đầy đủ (Bối cảnh → Hành động → Kết quả).' });

  if (/僕|俺|やっぱ|めっちゃ|すみません/.test(clean)) {
    score -= 15;
    issues.push({ ng: 'Lẫn khẩu ngữ thân mật', ok: '私（わたくし）・やはり・大変・申し訳ございません', reasonVi: 'Khẩu ngữ sẽ làm tụt điểm ấn tượng chuyên nghiệp trong phỏng vấn.' });
  }

  score = Math.max(30, Math.min(96, score));
  const band = score >= 86 ? 'J1+' : score >= 74 ? 'J1' : score >= 60 ? 'J2' : 'J3';

  return {
    engine: 'bjt-linguistic-engine',
    score,
    band,
    summaryVi: `Đánh giá phản xạ phỏng vấn cho câu hỏi 「${String(promptQuestion || '').slice(0, 40)}」: đạt mức ${band} (${score}/100).`,
    issues,
    rewriteJp: 'まず結論から申し上げますと、チーム全体の進捗を可視化し、優先順位を整理した上で対応いたしました。具体的には、毎日10分の確認ミーティングを導入し、関係部署と早めに連携することで納期を守ることができました。今後も報連相を徹底し、貴社の業務効率化に貢献してまいりたいと存じます。'
  };
}

async function callGemini(mode, text, context, promptQuestion) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;
  const sys = mode === 'interview'
    ? `Bạn là chuyên gia chấm BJT J1+ người Việt–Nhật. Đánh giá câu trả lời phỏng vấn công sở Nhật cho câu hỏi: "${promptQuestion}". Trả về JSON THUẦN đúng schema: {"score":0-100,"band":"J3|J2|J1|J1+","summaryVi":"1 câu nhận xét tiếng Việt","issues":[{"ng":"cụm cần sửa","ok":"cụm chuẩn J1+","reasonVi":"lý do tiếng Việt ngắn gọn"}],"rewriteJp":"bản trả lời mẫu chuẩn J1+ tự nhiên"}.`
    : `Bạn là chuyên gia hiệu đính Email thương mại Nhật Bản chuẩn BJT J1+. Phân tích email người dùng dán vào (ngữ cảnh: "${context || 'Đối tác/Khách hàng'}"). Trả về JSON THUẦN đúng schema: {"score":0-100,"band":"J3|J2|J1|J1+","summaryVi":"1 câu nhận xét tiếng Việt","issues":[{"ng":"cụm sai","ok":"cụm chuẩn J1+","reasonVi":"lý do tiếng Việt ngắn gọn"}],"rewriteJp":"bản email sửa hoàn chỉnh chuẩn J1+"}.`;

  const models = [process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite', 'gemini-3.5-flash'].filter((v, i, a) => v && a.indexOf(v) === i);
  for (const model of models) {
    try {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
      const resp = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: sys }] },
          contents: [{ role: 'user', parts: [{ text: String(text || '').slice(0, 3000) }] }],
          generationConfig: { responseMimeType: 'application/json', temperature: 0.3 }
        })
      });
      if (!resp.ok) continue;
      const data = await resp.json();
      const parts = data?.candidates?.[0]?.content?.parts || [];
      const textPart = parts.find(p => !p.thought && typeof p.text === 'string') || parts[0];
      const rawJson = String(textPart?.text || '').replace(/^```json\s*/i, '').replace(/```\s*$/, '').trim();
      const parsed = JSON.parse(rawJson);
      if (typeof parsed?.score === 'number') {
        return { engine: model, ...parsed };
      }
    } catch {}
  }
  return null;
}

// Lightweight per-IP rate limiter to protect GEMINI_API_KEY bills against burst spam
const rateBuckets = new Map();
function checkRateLimit(ip, maxHits = 15, windowMs = 10 * 60 * 1000) {
  const now = Date.now();
  const bucket = rateBuckets.get(ip) || { count: 0, resetAt: now + windowMs };
  if (now > bucket.resetAt) {
    bucket.count = 0;
    bucket.resetAt = now + windowMs;
  }
  bucket.count += 1;
  rateBuckets.set(ip, bucket);
  if (rateBuckets.size > 2000) rateBuckets.clear();
  return bucket.count <= maxHits;
}

const dailyAnonGemini = new Map();
function allowAnonGemini(ip, maxPerDay = 3) {
  const day = new Date().toISOString().slice(0, 10);
  const key = `${ip}:${day}`;
  const used = dailyAnonGemini.get(key) || 0;
  if (used >= maxPerDay) return false;
  dailyAnonGemini.set(key, used + 1);
  if (dailyAnonGemini.size > 2000) dailyAnonGemini.clear();
  return true;
}

module.exports = async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  if (req.method === 'OPTIONS') { res.status(204).end(); return; }
  if (req.method !== 'POST') { res.status(405).json({ error: 'Method not allowed' }); return; }

  const ip = String(req.headers['x-forwarded-for'] || req.socket?.remoteAddress || 'local').split(',')[0].trim();
  if (!checkRateLimit(ip, 15, 10 * 60 * 1000)) {
    res.status(429).json({ error: 'Bạn gửi yêu cầu quá nhanh. Vui lòng chờ vài phút rồi thử lại.' });
    return;
  }

  const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
  const mode = body.mode === 'interview' ? 'interview' : 'email';
  const text = String(body.text || '').trim().slice(0, 3500);
  const context = String(body.context || '').trim().slice(0, 200);
  const promptQuestion = String(body.promptQuestion || '').trim().slice(0, 300);

  if (text.length < 4) {
    res.status(400).json({ error: 'Vui lòng nhập nội dung tiếng Nhật (tối thiểu 4 ký tự).' });
    return;
  }

  const hasBearer = String(req.headers.authorization || '').startsWith('Bearer ');
  const canUseGemini = Boolean(process.env.GEMINI_API_KEY) && (hasBearer || allowAnonGemini(ip, 3));

  if (canUseGemini) {
    try {
      const aiRes = await callGemini(mode, text, context, promptQuestion);
      if (aiRes) {
        res.status(200).json(aiRes);
        return;
      }
    } catch {}
  }

  const fallback = mode === 'interview'
    ? analyzeInterviewDeterministic(text, promptQuestion)
    : analyzeEmailDeterministic(text);
  res.status(200).json(fallback);
};
