# Hướng dẫn Kích hoạt Thương mại hóa (Supabase Gmail + VietQR SePay + Gemini AI)

Toàn bộ mã nguồn Frontend & Backend cho **Đăng nhập Gmail**, **Đồng bộ Cloud**, **Khóa gói Free / Pro**, **Thanh toán VietQR tự động 5 giây**, và **AI Sửa Email & Phỏng vấn J1+** đã được tích hợp sẵn trong hệ thống.

Để chuyển từ chế độ dùng thử (chạy ngay không cần key) sang thu tiền thật trên `https://hoc-bjt.vercel.app/`, anh chỉ cần làm **3 bước cấu hình**:

---

## Bước 1 — Tạo Database & Đăng nhập Gmail (Supabase — Miễn phí)
1. Vào https://supabase.com → Tạo Project mới (region Singapore cho nhanh).
2. Mở **SQL Editor** → Dán toàn bộ nội dung file [`supabase/schema.sql`](./supabase/schema.sql) → Bấm **Run**.
3. Mở **Authentication → Providers → Google**:
   - Bật **Google Enabled**.
   - Dán `Client ID` và `Client Secret` lấy từ https://console.cloud.google.com/apis/credentials (Authorized redirect URI: `https://<YOUR-PROJECT>.supabase.co/auth/v1/callback`).
4. Vào **Authentication → URL Configuration**: thêm `https://hoc-bjt.vercel.app` vào **Site URL** và **Redirect URLs**.
5. Lấy 3 giá trị trong **Project Settings → API**:
   - `SUPABASE_URL`
   - `SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY` *(chỉ dán trên Vercel Env, tuyệt đối không đưa lên GitHub)*

---

## Bước 2 — Kích hoạt Thanh toán VietQR tự động (SePay)
1. Đăng ký tài khoản tại https://sepay.vn → liên kết tài khoản ngân hàng nhận tiền (MB / VCB / ACB / Techcombank...).
2. Tạo **Webhook**:
   - URL: `https://hoc-bjt.vercel.app/api/payment-webhook`
   - Authentication: API Key → tự đặt chuỗi bí mật `SEPAY_WEBHOOK_SECRET`.
3. Khi học viên quét mã VietQR với nội dung `BJTPROxxxxxx` đúng số tiền (`499000` VND mặc định), hệ thống tự mở khóa **Gói Pro 6 tháng** trong ~5 giây.

---

## Bước 3 — Khai báo biến môi trường trên Vercel
Vào **Vercel Dashboard → Project `hocbjt` → Settings → Environment Variables** và thêm:

| Tên biến | Ví dụ / Ý nghĩa |
|---|---|
| `SUPABASE_URL` | `https://xxxx.supabase.co` |
| `SUPABASE_ANON_KEY` | Public anon key của Supabase |
| `SUPABASE_SERVICE_ROLE_KEY` | Service role key (bảo mật cho Webhook) |
| `VIETQR_BANK_ID` | Mã ngân hàng VietQR (`MB`, `VCB`, `TCB`, `ACB`, `BIDV`...) |
| `VIETQR_ACCOUNT_NO` | Số tài khoản nhận tiền |
| `VIETQR_ACCOUNT_NAME` | Tên chủ tài khoản (VIẾT HOA KHÔNG DẤU) |
| `PRO_PRICE_VND` | `499000` |
| `SEPAY_WEBHOOK_SECRET` | Khóa bí mật khớp với SePay Webhook |
| `GEMINI_API_KEY` | *(Tùy chọn)* API Key Google AI Studio để nâng cấp AI Coach lên `gemini-2.5-flash` (không có key web vẫn chạy sẵn bộ phân tích 35 quy tắc BJT). |

Sau khi thêm xong, bấm **Redeploy** 1 lần trên Vercel là chạy full thương mại tự động!
