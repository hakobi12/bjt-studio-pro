// Dashboard View — BJT J1–J1+ (530–800) Command Center (15 Books + 334 Audio)
import { ICONS } from '../core/icons.js';
import { store } from '../core/store.js';
import { exportMistakesToAnki, exportPhoneKeySentencesToAnki } from '../core/ankiExport.js';

function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

export function renderDashboard(container, data, navigate, openSearch) {
  const st = store.getState();
  const totalDokkai = data.dokkai.allQuestions.length;
  const answeredDokkai = Object.keys(st.dokkaiAnswers).length;
  const correctDokkai = Object.values(st.dokkaiAnswers).filter(a => a.correct).length;
  const accuracy = answeredDokkai ? Math.round((correctDokkai / answeredDokkai) * 100) : 0;
  const mistakeCount = Object.keys(st.mistakeBank).length;
  const phoneMastered = st.masteredUnits.length;
  const phoneTotal = data.phone.units.length || 35;
  const totalBooks = data.manifest?.datasets?.length || 15;
  const totalAudio = (data.manifest?.datasets || []).reduce((s, b) => s + (b.audio_tracks || 0), 0);
  const lastExam = st.examHistory[0];

  container.innerHTML = `
    <div class="page-header">
      <div>
        <h1 class="page-title">BJT Studio Pro — Lộ trình J1–J1+</h1>
        <p class="page-desc">Tổng hợp ${totalBooks} đầu sách chuẩn BJT & ${totalAudio} track audio luyện thi mục tiêu 530–800 điểm.</p>
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap">
        <button class="btn" id="dash-omni-btn">Tra cứu 15 sách (Ctrl+K)</button>
        <button class="btn btn-primary" id="dash-start-exam">${ICONS.exam} Thi thử BJT</button>
        <button class="btn" id="dash-export-mistakes">${ICONS.download} Anki (${mistakeCount})</button>
      </div>
    </div>

    <div class="grid-4" style="margin-bottom:20px">
      <div class="stat-card">
        <div class="stat-label">Kho học liệu số hóa</div>
        <div class="stat-value">${totalBooks} sách</div>
        <div class="stat-sub">${totalAudio} track audio Part 1–2</div>
      </div>
      <div class="stat-card">
        <div class="stat-label">Đọc hiểu Quyển Vàng</div>
        <div class="stat-value">${answeredDokkai}/${totalDokkai}</div>
        <div class="stat-sub">Chính xác ${accuracy}% (S1–S3)</div>
      </div>
      <div class="stat-card">
        <div class="stat-label">Mistake Bank</div>
        <div class="stat-value" style="color:var(--vermilion)">${mistakeCount}</div>
        <div class="stat-sub">Tự động lưu câu sai</div>
      </div>
      <div class="stat-card">
        <div class="stat-label">Điểm thi thử gần nhất</div>
        <div class="stat-value">${lastExam ? lastExam.estimatedScore : '—'}</div>
        <div class="stat-sub">${lastExam ? `Xếp loại ${lastExam.level} / 800` : 'Mục tiêu J1 (530+)'}</div>
      </div>
    </div>

    <div style="display:flex;justify-content:space-between;align-items:center;margin:0 0 12px">
      <h2 style="font-family:var(--font-serif);font-size:18px;margin:0">Các Module Luyện Thi Chính</h2>
      <button class="btn btn-sm btn-ghost" data-nav="references">Xem đủ 15 đầu sách tham khảo →</button>
    </div>

    <div class="grid-3" style="margin-bottom:22px">
      <div class="card card-hover" data-nav="dokkai">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">
          <span class="pill pill-matcha">Full 90 câu S1–S3</span>
          <span style="color:var(--indigo)">${ICONS.dokkai}</span>
        </div>
        <div style="font-family:var(--font-serif);font-weight:700;font-size:16px">Đọc hiểu Quyển Vàng</div>
        <p style="margin:6px 0 12px;font-size:13px;color:var(--muted)">Ngữ pháp–Từ vựng, Biểu đạt & Đoạn văn thương mại + Giải thích.</p>
        <div class="progress-bar"><div class="progress-fill" style="width:${totalDokkai ? Math.round((answeredDokkai / totalDokkai) * 100) : 0}%"></div></div>
      </div>

      <div class="card card-hover" data-nav="listening">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">
          <span class="pill pill-indigo">${totalAudio} Audio</span>
          <span style="color:var(--indigo)">${ICONS.audio}</span>
        </div>
        <div style="font-family:var(--font-serif);font-weight:700;font-size:16px">Listening & Shadowing</div>
        <p style="margin:6px 0 0;font-size:13px;color:var(--muted)">A-B Loop, tốc độ 0.75x–1.5x & đọc Script song song cho 4 bộ đĩa BJT.</p>
      </div>

      <div class="card card-hover" data-nav="references">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">
          <span class="pill pill-gold">参考文献</span>
          <span style="color:var(--indigo)">${ICONS.keigo}</span>
        </div>
        <div style="font-family:var(--font-serif);font-weight:700;font-size:16px">Thư mục 15 Đầu sách</div>
        <p style="margin:6px 0 0;font-size:13px;color:var(--muted)">Danh mục chuẩn học thuật toàn bộ 15 sách nguồn (Culture Agency, JETRO, 3A, ALC...).</p>
      </div>

      <div class="card card-hover" data-nav="phone">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">
          <span class="pill pill-matcha">${phoneMastered}/${phoneTotal} Units</span>
          <span style="color:var(--indigo)">${ICONS.phone}</span>
        </div>
        <div style="font-family:var(--font-serif);font-weight:700;font-size:16px">Điện thoại 35 Units</div>
        <p style="margin:6px 0 0;font-size:13px;color:var(--muted)">Đối ứng điện thoại doanh nghiệp, Roleplay & Từ vựng 4 ngôn ngữ.</p>
      </div>

      <div class="card card-hover" data-nav="email">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">
          <span class="pill pill-matcha">5 Chương + 11 Nhóm</span>
          <span style="color:var(--indigo)">${ICONS.mail}</span>
        </div>
        <div style="font-family:var(--font-serif);font-weight:700;font-size:16px">Business Email</div>
        <p style="margin:6px 0 0;font-size:13px;color:var(--muted)">Cấu trúc email thương mại & 11 nhóm mẫu câu copy 1 chạm.</p>
      </div>

      <div class="card card-hover" data-nav="library">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">
          <span class="pill pill-indigo">11 Sách mở rộng</span>
          <span style="color:var(--indigo)">${ICONS.dokkai}</span>
        </div>
        <div style="font-family:var(--font-serif);font-weight:700;font-size:16px">Smart Book Reader</div>
        <p style="margin:6px 0 0;font-size:13px;color:var(--muted)">Đọc & tra cứu Keigo Training, 500 Mẫu câu, Sổ tay thương mại, ビジネスマナー...</p>
      </div>
    </div>

    <div class="card">
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;margin-bottom:12px">
        <h3 style="margin:0;font-family:var(--font-serif);font-size:16px">Lịch sử thi thử & Công cụ nhanh</h3>
        <button class="btn btn-sm" id="dash-export-phone">${ICONS.download} Xuất 35 Key Sentences Anki</button>
      </div>
      ${st.examHistory.length === 0
        ? `<p style="margin:0;font-size:13.5px;color:var(--muted)">Chưa có bài thi thử nào. Bấm <b>Thi thử BJT</b> để làm đề bấm giờ chuẩn BJT (80 câu / 120 phút hoặc Sprint 30 câu).</p>`
        : `<div style="display:flex;flex-direction:column;gap:8px">
            ${st.examHistory.slice(0, 5).map(h => `
              <div style="display:flex;justify-content:space-between;align-items:center;padding:10px 12px;border-radius:8px;background:var(--bg-subtle);font-size:13.5px">
                <div>
                  <b>${esc(h.mode)}</b>
                  <span style="color:var(--muted);margin-left:8px">${new Date(h.date).toLocaleString('vi-VN')}</span>
                </div>
                <div style="display:flex;gap:8px;align-items:center">
                  <span class="pill pill-indigo">${h.correct}/${h.total} câu</span>
                  <span class="pill pill-matcha">${h.estimatedScore}đ (${h.level})</span>
                </div>
              </div>
            `).join('')}
          </div>`
      }
    </div>
  `;

  container.querySelector('#dash-omni-btn').addEventListener('click', () => openSearch?.());
  container.querySelector('#dash-start-exam').addEventListener('click', () => navigate('exam'));
  container.querySelector('#dash-export-mistakes').addEventListener('click', () => exportMistakesToAnki(store.getState().mistakeBank));
  container.querySelector('#dash-export-phone').addEventListener('click', () => exportPhoneKeySentencesToAnki(data.phone.units));
  container.querySelectorAll('[data-nav]').forEach(el => {
    el.addEventListener('click', () => navigate(el.dataset.nav));
  });
}
