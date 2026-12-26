// Learning Roadmap View — 4 Chặng từ Cơ bản (J2) đến Đỉnh cao (J1+)
import { ICONS } from '../core/icons.js';
import { store } from '../core/store.js';

function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

export function renderRoadmap(container, data, navigate) {
  const st = store.getState();
  const phoneMastered = (st.masteredUnits || []).length;
  const phonePct = Math.min(100, Math.round((phoneMastered / 35) * 100));

  const dokkaiDone = Object.keys(st.dokkaiAnswers || {}).filter(k => k.startsWith('04_') || !k.includes('_')).length;
  const dokkaiTotal = data.dokkai?.allQuestions?.length || 90;
  const dokkaiPct = Math.min(100, Math.round((dokkaiDone / Math.max(1, dokkaiTotal)) * 100));

  const keigoStats = st.pillarStats?.keigo || { correct: 0, total: 0 };
  const keigoPct = Math.min(100, Math.round(((keigoStats.total || 0) / 62) * 100));

  const examCount = (st.examHistory || []).length;
  const bestScore = examCount ? Math.max(...st.examHistory.map(e => e.estimatedScore || 0)) : 0;
  const examPct = Math.min(100, examCount ? Math.max(25, Math.round((bestScore / (st.targetScore || 600)) * 100)) : 0);

  const stages = [
    {
      step: 'Chặng 1',
      level: 'Cơ bản • J2 (350–450đ)',
      title: 'Nền tảng Giao tiếp Công sở & Điện thoại',
      desc: 'Làm chủ phản xạ nghe – đáp điện thoại, chào hỏi, chuyển máy, ghi lời nhắn và tác phong căn bản tại doanh nghiệp Nhật.',
      progress: phonePct,
      progressLabel: `${phoneMastered}/35 Unit điện thoại đã thuộc`,
      books: [
        { label: 'Điện thoại Doanh nghiệp (35 tình huống)', route: 'phone' },
        { label: 'Giao tiếp Thương mại (57 audio)', route: 'listening', params: { bookId: '12_business_jp_30hours' } },
        { label: 'Bài tập Chia & Chọn Kính ngữ (95 câu)', route: 'practice', params: { bankId: '05_keigo_drills_quiz' } }
      ],
      primaryCta: { label: 'Học Unit tiếp theo', route: 'phone' },
      quizCta: { label: 'Luyện 163 câu Điện thoại', route: 'practice', params: { bankId: '01_phone_quiz' } }
    },
    {
      step: 'Chặng 2',
      level: 'Trung cấp • J2 → J1 (450–530đ)',
      title: 'Chuẩn hóa Kính ngữ & Văn bản Thương mại',
      desc: 'Phân biệt chính xác 5 loại kính ngữ theo chuẩn Bộ Văn hóa Nhật, viết Email đối tác đúng chuẩn và tránh lỗi kính ngữ sai thường gặp.',
      progress: keigoPct,
      progressLabel: `${keigoStats.total || 0}/62 câu kính ngữ NG/OK đã luyện`,
      books: [
        { label: 'Chuẩn mực Kính ngữ (36 giải đáp)', route: 'keigo' },
        { label: 'Email Thương mại', route: 'email' },
        { label: 'Phản xạ Kính ngữ Nhanh (496 mẫu)', route: 'knowledge', params: { tab: 'keigo' } },
        { label: 'Biểu mẫu Văn bản Nhật–Việt', route: 'knowledge', params: { tab: 'email' } }
      ],
      primaryCta: { label: 'Vào học Kính ngữ & Email', route: 'keigo' },
      quizCta: { label: 'Luyện 62 câu Kính ngữ NG/OK', route: 'practice', params: { bankId: '07_keigo_1min_quiz' } }
    },
    {
      step: 'Chặng 3',
      level: 'Chuyên sâu • J1 (530–620đ)',
      title: 'Kỹ năng Nghe – Đọc BJT & Biểu đạt Cao cấp',
      desc: 'Tăng tốc đọc hiểu biểu đồ/email/thông báo (Part 3), luyện Nghe-Đọc tổng hợp (Part 1–2) và nạp 500 mẫu câu biểu đạt trình độ N1–J1+.',
      progress: dokkaiPct,
      progressLabel: `${dokkaiDone}/${dokkaiTotal} câu Đọc hiểu Thương mại đã làm`,
      books: [
        { label: 'Đọc hiểu Thương mại (90 câu)', route: 'dokkai' },
        { label: 'Nghe-Đọc Biểu đồ (127 bài)', route: 'practice', params: { bankId: '10_choukai_visual' } },
        { label: '500 Mẫu Biểu đạt J1+', route: 'knowledge', params: { tab: 'expressions' } },
        { label: 'Tác phong & 45 Tình huống Công sở', route: 'knowledge', params: { tab: 'manner' } }
      ],
      primaryCta: { label: 'Luyện Đọc hiểu Thương mại', route: 'dokkai' },
      quizCta: { label: 'Mở Phòng Nghe & Shadowing', route: 'listening' }
    },
    {
      step: 'Chặng 4',
      level: 'Về đích • J1+ (600–800đ)',
      title: 'Tổng ôn Đề thật, Thi thử CBT & Vá lỗ hổng',
      desc: 'Giải trọn bộ đề mô phỏng & tổng hợp kèm audio, thi thử bấm giờ 80 câu / 120 phút và ôn lặp lại câu sai.',
      progress: examPct,
      progressLabel: examCount ? `Đã thi ${examCount} lượt • Cao nhất: ${bestScore}đ` : 'Chưa làm bài thi thử CBT nào',
      books: [
        { label: 'Đề Mô phỏng Chuẩn BJT (99 câu)', route: 'practice', params: { bankId: '09_mock_quiz' } },
        { label: 'Đề Tổng hợp Kèm Audio (83 câu)', route: 'practice', params: { bankId: '11_practice_quiz' } },
        { label: 'Bookmark & Ôn câu sai (SRS)', route: 'bookmarks' }
      ],
      primaryCta: { label: 'Vào Thi thử CBT', route: 'exam' },
      quizCta: { label: 'Giải Đề chính thức (99 câu)', route: 'practice', params: { bankId: '09_mock_quiz' } }
    }
  ];

  container.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:flex-end;flex-wrap:wrap;gap:12px;margin-bottom:18px">
      <div>
        <h1 class="page-title">Lộ trình học BJT: Cơ bản (J2) → Đỉnh cao (J1+)</h1>
        <p class="page-subtitle">Sắp xếp toàn bộ chuyên đề và ngân hàng bài tập theo đúng 4 chặng từ dễ đến khó — học chắc nền tảng rồi luyện ngay bài tập đi kèm.</p>
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap">
        <button class="btn btn-sm" id="rm-go-bookmarks">${ICONS.bookmark} Bookmark (${Object.keys(st.bookmarks || {}).length})</button>
        <button class="btn btn-sm btn-primary" id="rm-go-exam">${ICONS.exam} Thi thử CBT</button>
      </div>
    </div>

    <div class="roadmap-grid">
      ${stages.map((s, idx) => `
        <section class="card roadmap-stage">
          <div class="roadmap-stage-head">
            <div>
              <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:4px">
                <span class="pill pill-indigo">${esc(s.step)}</span>
                <span class="pill">${esc(s.level)}</span>
              </div>
              <h2 class="section-title" style="margin:0">${esc(s.title)}</h2>
            </div>
            <div class="tabular" style="font-size:13px;font-weight:700;color:var(--indigo)">${s.progress}%</div>
          </div>

          <p style="margin:8px 0 12px;font-size:13.5px;color:var(--ink-2);line-height:1.55">${esc(s.desc)}</p>

          <div class="roadmap-progress">
            <div class="roadmap-progress-bar"><span style="width:${s.progress}%"></span></div>
            <div class="muted" style="font-size:12px;margin-top:4px">${esc(s.progressLabel)}</div>
          </div>

          <div class="roadmap-books">
            ${s.books.map((b, bIdx) => `
              <button class="pill roadmap-book-btn" data-stage="${idx}" data-book="${bIdx}">
                ${ICONS.dokkai} ${esc(b.label)}
              </button>
            `).join('')}
          </div>

          <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:14px;padding-top:12px;border-top:1px solid var(--border)">
            <button class="btn btn-sm btn-primary" data-primary="${idx}">${esc(s.primaryCta.label)}</button>
            <button class="btn btn-sm" data-quiz="${idx}">${esc(s.quizCta.label)}</button>
          </div>
        </section>
      `).join('')}
    </div>
  `;

  container.querySelector('#rm-go-bookmarks')?.addEventListener('click', () => navigate('bookmarks'));
  container.querySelector('#rm-go-exam')?.addEventListener('click', () => navigate('exam'));

  container.querySelectorAll('[data-book]').forEach(btn => {
    btn.addEventListener('click', () => {
      const stg = stages[Number(btn.dataset.stage)];
      const bk = stg?.books[Number(btn.dataset.book)];
      if (bk) navigate(bk.route, bk.params || {});
    });
  });

  container.querySelectorAll('[data-primary]').forEach(btn => {
    btn.addEventListener('click', () => {
      const cta = stages[Number(btn.dataset.primary)]?.primaryCta;
      if (cta) navigate(cta.route, cta.params || {});
    });
  });

  container.querySelectorAll('[data-quiz]').forEach(btn => {
    btn.addEventListener('click', () => {
      const cta = stages[Number(btn.dataset.quiz)]?.quizCta;
      if (cta) navigate(cta.route, cta.params || {});
    });
  });
}
