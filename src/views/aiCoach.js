// VIP AI Coach Studio: Email Politeness Proofreader & Japanese Interview Evaluator
import { ICONS } from '../core/icons.js';
import { store, showToast } from '../core/store.js';
import { speakJapanese } from '../core/audioPlayer.js';
import { requirePro } from '../core/paywall.js';
import { getAccessToken } from '../core/auth.js';

function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

const SAMPLE_EMAILS = [
  {
    label: 'Email gửi báo giá (còn lỗi)',
    context: 'Khách hàng / Đối tác bên ngoài',
    text: '佐藤部長様\n\nいつもお世話様です。ABC商事の田中です。\n先ほど言っていた見積書を送ります。\n了解しましたら返事ください！\n\nよろしくお願いします！'
  },
  {
    label: 'Email xin lỗi trễ tiến độ',
    context: 'Khách hàng VIP đang chờ hàng',
    text: '高橋様\n\n商品の納品が遅れて大変すみませんでした。\n明日の午前中に送りますので、見ましたか確認してください。\nごめんなさい。'
  },
  {
    label: 'Email báo cáo cấp trên',
    context: 'Trưởng phòng nội bộ',
    text: '鈴木部長\n\nご苦労様です。\n昨日おっしゃられた資料の件、わかりました。\n完成したら僕からすぐ送ります！'
  }
];

const INTERVIEW_PROMPTS = [
  'これまでの仕事で最も困難だった課題と、どのように乗り越えたかを教えてください。',
  '前職（現在の職場）でチームワークを発揮したエピソードをお話しください。',
  '急な仕様変更や納期の前倒しを求められた際、どのように対応しますか？',
  '弊社のどのような点に魅力を感じ、応募されましたか？',
  '上司と意見が対立した場合、あなたはどのように行動しますか？',
  '入社後、最初の3か月でどのような目標を達成したいとお考えですか？'
];

export function renderAiCoach(container) {
  let tab = 'email'; // email | interview
  let inputText = SAMPLE_EMAILS[0].text;
  let contextText = SAMPLE_EMAILS[0].context;
  let promptIdx = 0;
  let loading = false;
  let result = null;
  let listening = false;
  let recog = null;

  function stopMic() {
    listening = false;
    if (recog) { try { recog.stop(); } catch {} recog = null; }
  }

  async function runAnalysis() {
    const clean = inputText.trim();
    if (clean.length < 4) {
      showToast('Vui lòng nhập nội dung tiếng Nhật cần phân tích.');
      return;
    }
    const isPro = store.isPro();
    const trialsUsed = store.getState().aiTrialsUsed || 0;
    if (!isPro && trialsUsed >= 2) {
      requirePro('AI Sửa Email & Phỏng vấn không giới hạn');
      return;
    }

    loading = true;
    result = null;
    draw();
    try {
      const token = await getAccessToken();
      const headers = { 'Content-Type': 'application/json' };
      if (token) headers.Authorization = `Bearer ${token}`;
      const resp = await fetch('/api/ai-coach', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          mode: tab,
          text: clean,
          context: contextText,
          promptQuestion: INTERVIEW_PROMPTS[promptIdx]
        })
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || 'Lỗi máy chủ');
      result = data;
      if (!isPro) store.consumeAiTrial();
      store.addDailyXp(15);
    } catch (err) {
      showToast(`Không thể chấm bài: ${err.message}`);
    } finally {
      loading = false;
      draw();
    }
  }

  function startMic() {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) { showToast('Trình duyệt chưa hỗ trợ thu giọng nói — hãy dùng Chrome hoặc Edge.'); return; }
    stopMic();
    recog = new SR();
    recog.lang = 'ja-JP';
    recog.interimResults = false;
    listening = true;
    draw();
    recog.onresult = (e) => {
      const text = e.results?.[0]?.[0]?.transcript || '';
      if (text) inputText = (inputText ? inputText + ' ' : '') + text;
    };
    recog.onend = () => { listening = false; draw(); };
    recog.onerror = () => { listening = false; showToast('Không nhận được giọng nói — thử nói gần mic hơn.'); draw(); };
    recog.start();
  }

  function draw() {
    const isPro = store.isPro();
    const leftTrials = Math.max(0, 2 - (store.getState().aiTrialsUsed || 0));

    container.innerHTML = `
      <div class="page-header">
        <div>
          <div style="display:flex;align-items:center;gap:8px;margin-bottom:4px;flex-wrap:wrap">
            <span class="pill pill-ocher">${ICONS.sparkle} VIP AI COACH</span>
            ${isPro ? `<span class="pill pill-matcha">Gói PRO • Không giới hạn</span>` : `<span class="pill">Dùng thử còn ${leftTrials}/2 lượt</span>`}
          </div>
          <h1 class="page-title">AI Sửa Email &amp; Phỏng vấn Công sở Nhật</h1>
          <p class="page-desc">Chấm điểm lịch sự chuẩn BJT (0–100), chỉ rõ từng bẫy kính ngữ bằng tiếng Việt và viết lại bản chuẩn J1+ có giọng đọc bản xứ.</p>
        </div>
      </div>

      <div class="parent-switcher-strip" style="margin-bottom:16px">
        <button class="tab-btn ${tab === 'email' ? 'active' : ''}" data-atab="email">${ICONS.mail} AI Sửa Email Thương Mại</button>
        <button class="tab-btn ${tab === 'interview' ? 'active' : ''}" data-atab="interview">${ICONS.mic} AI Phỏng vấn Công sở Nhật</button>
      </div>

      <div class="split-pane" style="grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:18px">
        <!-- Input Side -->
        <div class="card">
          ${tab === 'email' ? `
            <div class="stat-label" style="margin-bottom:8px">Chọn nhanh mẫu Email để thử hoặc tự dán Email của bạn:</div>
            <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:12px">
              ${SAMPLE_EMAILS.map((s, i) => `<button class="btn btn-sm" data-sample="${i}">${esc(s.label)}</button>`).join('')}
            </div>
            <label class="stat-label" for="ai-ctx" style="display:block;margin-bottom:4px">Người nhận / Ngữ cảnh</label>
            <input id="ai-ctx" class="search-input" style="width:100%;margin-bottom:10px" value="${esc(contextText)}" placeholder="Ví dụ: Khách hàng đối tác, Trưởng phòng...">
          ` : `
            <div class="stat-label" style="margin-bottom:6px">Câu hỏi phỏng vấn (${promptIdx + 1}/${INTERVIEW_PROMPTS.length}):</div>
            <div class="phone-caller-bubble" style="margin-bottom:12px">
              <div class="jp-text" style="font-size:16px;font-weight:700;margin-bottom:8px">${esc(INTERVIEW_PROMPTS[promptIdx])}</div>
              <div style="display:flex;gap:6px;flex-wrap:wrap">
                <button class="btn btn-sm" id="ai-listen-q">${ICONS.audio} Nghe câu hỏi</button>
                <button class="btn btn-sm" id="ai-next-q">${ICONS.refresh} Đổi câu hỏi</button>
                <button class="btn btn-sm ${listening ? 'btn-vermilion' : ''}" id="ai-mic-btn">${ICONS.mic} ${listening ? 'Đang nghe...' : 'Nói bằng Mic (JA)'}</button>
              </div>
            </div>
          `}

          <label class="stat-label" for="ai-inp" style="display:block;margin-bottom:4px">${tab === 'email' ? 'Nội dung Email tiếng Nhật' : 'Câu trả lời tiếng Nhật của bạn'}</label>
          <textarea id="ai-inp" class="search-input jp-text" rows="8" style="width:100%;resize:vertical;line-height:1.7;font-size:15px" placeholder="Dán email hoặc gõ câu trả lời tiếng Nhật tại đây...">${esc(inputText)}</textarea>
          <div style="display:flex;justify-content:space-between;align-items:center;margin-top:12px;gap:8px;flex-wrap:wrap">
            <button class="btn btn-ghost btn-sm" id="ai-clear">Xóa chữ</button>
            <button class="btn btn-primary" id="ai-submit" ${loading ? 'disabled' : ''}>
              ${ICONS.sparkle} ${loading ? 'Đang phân tích...' : (tab === 'email' ? 'Chấm điểm &amp; Sửa chuẩn J1+' : 'Đánh giá câu trả lời')}
            </button>
          </div>
        </div>

        <!-- Output Side -->
        <div class="card" style="display:flex;flex-direction:column;gap:14px">
          ${loading ? `<div style="padding:40px 12px;text-align:center;color:var(--muted)">Đang phân tích sắc thái kính ngữ, cấu trúc PREP và bẫy BJT...</div>` : !result ? `
            <div style="padding:36px 16px;text-align:center;color:var(--muted)">
              <div style="color:var(--indigo);margin-bottom:8px">${ICONS.sparkle}</div>
              <strong style="display:block;font-size:16px;color:var(--ink);margin-bottom:4px">Sẵn sàng chấm điểm chuẩn BJT</strong>
              <span>Bấm nút <strong>Chấm điểm &amp; Sửa chuẩn J1+</strong> ở bên trái để xem điểm lịch sự (0–100), lỗi cụ thể và bản viết lại hoàn chỉnh.</span>
            </div>
          ` : `
            <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;padding-bottom:12px;border-bottom:1px solid var(--border);flex-wrap:wrap">
              <div>
                <div class="stat-label">Điểm lịch sự chuẩn BJT</div>
                <div style="font-size:32px;font-weight:800;color:${result.score >= 80 ? 'var(--matcha)' : result.score >= 60 ? 'var(--ocher)' : 'var(--vermilion)'};line-height:1.1" class="tabular">
                  ${result.score}<span style="font-size:16px;color:var(--muted)">/100</span>
                </div>
              </div>
              <div style="text-align:right">
                <span class="pill pill-indigo" style="font-size:14px;padding:5px 12px">Band: ${esc(result.band)}</span>
                <div style="font-size:11.5px;color:var(--muted);margin-top:4px">${result.engine === 'gemini-2.5-flash' ? 'Gemini 2.5 Flash AI' : 'BJT Linguistic Engine'}</div>
              </div>
            </div>

            <div style="font-size:14px;color:var(--ink-2)">${esc(result.summaryVi)}</div>

            ${(result.issues || []).length ? `
              <div>
                <div class="stat-label" style="margin-bottom:8px">Chi tiết ${result.issues.length} lỗi / điểm cần nâng cấp</div>
                <div style="display:flex;flex-direction:column;gap:8px">
                  ${result.issues.map(it => `
                    <div style="padding:10px 12px;border-radius:10px;border:1px solid var(--border);background:var(--bg-subtle);font-size:13.5px">
                      <div style="color:var(--vermilion);font-weight:700">× ${esc(it.ng)}</div>
                      <div style="color:var(--matcha);font-weight:700;margin-top:2px" class="jp-text">◎ ${esc(it.ok)}</div>
                      <div style="color:var(--ink-2);font-size:13px;margin-top:3px">${esc(it.reasonVi)}</div>
                    </div>
                  `).join('')}
                </div>
              </div>
            ` : ''}

            <div>
              <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px">
                <span class="stat-label">${tab === 'email' ? 'Bản Email viết lại chuẩn J1+' : 'Câu trả lời mẫu chuẩn J1+'}</span>
                <div style="display:flex;gap:6px">
                  <button class="btn btn-sm" id="ai-tts-out">${ICONS.audio} Nghe</button>
                  <button class="btn btn-sm" id="ai-copy-out">${ICONS.copy} Chép</button>
                </div>
              </div>
              <div class="jp-text" style="padding:14px;border-radius:10px;background:var(--indigo-soft);border:1px solid var(--indigo-border);white-space:pre-line;line-height:1.75;font-size:15px">${esc(result.rewriteJp)}</div>
            </div>
          `}
        </div>
      </div>
    `;

    container.querySelectorAll('[data-atab]').forEach(btn => {
      btn.addEventListener('click', () => {
        if (tab === btn.dataset.atab) return;
        stopMic();
        tab = btn.dataset.atab;
        result = null;
        inputText = tab === 'email' ? SAMPLE_EMAILS[0].text : '';
        draw();
      });
    });
    container.querySelectorAll('[data-sample]').forEach(btn => {
      btn.addEventListener('click', () => {
        const s = SAMPLE_EMAILS[Number(btn.dataset.sample)];
        inputText = s.text; contextText = s.context; result = null; draw();
      });
    });
    container.querySelector('#ai-ctx')?.addEventListener('input', e => { contextText = e.target.value; });
    container.querySelector('#ai-inp')?.addEventListener('input', e => { inputText = e.target.value; });
    container.querySelector('#ai-clear')?.addEventListener('click', () => { inputText = ''; result = null; draw(); });
    container.querySelector('#ai-submit')?.addEventListener('click', runAnalysis);
    container.querySelector('#ai-listen-q')?.addEventListener('click', () => speakJapanese(INTERVIEW_PROMPTS[promptIdx]));
    container.querySelector('#ai-next-q')?.addEventListener('click', () => { promptIdx = (promptIdx + 1) % INTERVIEW_PROMPTS.length; inputText = ''; result = null; draw(); });
    container.querySelector('#ai-mic-btn')?.addEventListener('click', () => { if (listening) { stopMic(); draw(); } else startMic(); });
    container.querySelector('#ai-tts-out')?.addEventListener('click', () => result?.rewriteJp && speakJapanese(result.rewriteJp));
    container.querySelector('#ai-copy-out')?.addEventListener('click', () => {
      if (result?.rewriteJp) { navigator.clipboard?.writeText(result.rewriteJp); showToast('Đã sao chép bản chuẩn J1+.'); }
    });
  }

  draw();
  return () => stopMic();
}
