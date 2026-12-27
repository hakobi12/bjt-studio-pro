# Hướng dẫn Kích hoạt Thương mại hóa v42 (Supabase Gmail + VietQR SePay + Admin + Coupon + Gemini AI)

Toàn bộ mã nguồn Frontend & Backend cho **Đăng nhập Gmail**, **Đồng bộ Cloud**, **3 Gói giá (`199k` / `499k` / `799k` + `B2B`)**, **Mã giảm giá / Affiliate (`KHAITRUONG`, `SENPAI15`, `BJT50K`)**, **Khóa Paywall an toàn (bắt buộc Gmail trước khi sinh QR)**, **Bảng Quản trị Admin (`hanguyen1088@gmail.com`)**, và **AI Sửa Email & Phỏng vấn J1+** đã sẵn sàng trên `https://hoc-bjt.vercel.app/`.

---

## Bước 1 — Tạo Database & Đăng nhập Gmail (Supabase — Miễn phí)
1. Vào https://supabase.com → Tạo Project mới (region Singapore cho nhanh tại VN).
2. Mở **SQL Editor** → Dán toàn bộ nội dung file [`supabase/schema.sql`](./supabase/schema.sql) → Bấm **Run** (an toàn để chạy lại nhiều lần; tự tạo bảng `coupons` + seed 3 mã ra mắt).
3. Mở **Authentication → Providers → Google**:
   - Bật **Google Enabled**.
   - Dán `Client ID` và `Client Secret` từ https://console.cloud.google.com/apis/credentials (Authorized redirect URI: `https://<YOUR-PROJECT>.supabase.co/auth/v1/callback`).
4. Vào **Authentication → URL Configuration**: thêm `https://hoc-bjt.vercel.app` (và tên miền riêng sau khi mua) vào **Site URL** và **Redirect URLs**.
5. Lấy 3 key trong **Project Settings → API**: `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`.

---

## Bước 2 — Kích hoạt Thanh toán VietQR tự động (SePay)
1. Đăng ký tài khoản tại https://sepay.vn → liên kết tài khoản ngân hàng nhận tiền (MB / VCB / ACB / Techcombank...).
2. Tạo **Webhook**:
   - URL: `https://hoc-bjt.vercel.app/api/payment-webhook`
   - Authentication: API Key → tự đặt chuỗi bí mật `SEPAY_WEBHOOK_SECRET`.
3. Khi học viên đăng nhập Gmail → chọn gói (`1 Tháng` / `6 Tháng` / `1 Năm`) → nhập mã giảm giá (nếu có) → quét QR với nội dung `BJTPROxxxxxx`, hệ thống tự mở khóa & cộng dồn hạn sử dụng trong ~5 giây.

---

## Bước 3 — Khai báo biến môi trường trên Vercel
Vào **Vercel Dashboard → Project `hocbjt` → Settings → Environment Variables**:

| Tên biến | Giá trị / Ý nghĩa |
|---|---|
| `SUPABASE_URL` | `https://xxxx.supabase.co` |
| `SUPABASE_ANON_KEY` | Public anon key của Supabase |
| `SUPABASE_SERVICE_ROLE_KEY` | Service role key (bảo mật cho Webhook & Admin API) |
| `ADMIN_EMAILS` | `hanguyen1088@gmail.com` |
| `SUPPORT_ZALO` | `0916080070` |
| `SUPPORT_EMAIL` | `hanguyen1088@gmail.com` |
| `VIETQR_BANK_ID` | Mã ngân hàng VietQR (`MB`, `VCB`, `TCB`, `ACB`, `BIDV`...) |
| `VIETQR_ACCOUNT_NO` | Số tài khoản nhận tiền |
| `VIETQR_ACCOUNT_NAME` | Tên chủ tài khoản (VIẾT HOA KHÔNG DẤU) |
| `PRO_PRICE_1M_VND` | `199000` *(mặc định)* |
| `PRO_PRICE_VND` | `499000` *(gói 6 tháng chủ lực)* |
| `PRO_PRICE_12M_VND` | `799000` *(gói 1 năm VIP)* |
| `SEPAY_WEBHOOK_SECRET` | Khóa bí mật khớp với SePay Webhook |
| `GEMINI_API_KEY` | *(Tùy chọn)* API Key Google AI Studio (đã có rate-limit chống spam IP) |
| `GA_MEASUREMENT_ID` | *(Tùy chọn)* Mã Google Analytics 4 (`G-XXXXXXX`) |
| `FB_PIXEL_ID` | *(Tùy chọn)* Mã Meta Pixel (`1234567890`) |

Sau khi thêm xong, bấm **Redeploy** 1 lần trên Vercel → Đăng nhập bằng **`hanguyen1088@gmail.com`** → mở nút **Gmail → Mở Bảng Quản trị Admin** (hoặc gõ `Ctrl+K` → `> admin`) để xem doanh thu, duyệt đơn và tạo mã giảm giá!
