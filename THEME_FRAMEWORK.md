# Studio Theme Framework v1.0 — Khung 3 Theme Tái sử dụng cho Mọi Sản phẩm

Thư mục [`theme-kit/`](./theme-kit/) đã tách toàn bộ hệ thống thiết kế đã được kiểm chứng từ **BJT Studio Pro v41** thành một **bộ kit độc lập (zero dependencies)** để anh copy sang bất kỳ dự án mới nào (JLPT, TOEIC, SaaS quản trị, Blog/Ebook, Landing page bán hàng...).

## Thành phần trong `theme-kit/`
- [`studio-tokens.css`](./theme-kit/studio-tokens.css): Đủ 6 biến thể Sáng/Tối của 3 theme (`brilliant`, `linear`, `ginza`) + bộ 3 font chuẩn tiếng Việt & tiếng Nhật (`Plus Jakarta Sans` + `Inter` + `JetBrains Mono` + `Lora` + `IBM Plex Sans JP`).
- [`studio-shell.css`](./theme-kit/studio-shell.css): Khung **Inset Floating Shell** (`.st-topbar`, `.st-sidebar`, `.st-canvas`), Hero dot-grid (`.st-hero`), Bento Grid (`.st-bento-grid`), Card có viền sáng đỉnh 1px (`.st-card`), nút 3D (`.st-btn-primary`) & responsive mobile.
- [`theme-engine.js`](./theme-kit/theme-engine.js): Module JS thuần quản lý lưu `localStorage`, đồng bộ Light/Dark thông minh và hàm `mountPicker(el)` tạo thanh chọn 3 theme trong 1 dòng code.
- [`starter-template.html`](./theme-kit/starter-template.html): Trang mẫu chạy ngay được — mở thẳng bằng trình duyệt để xem trước.

## Cách áp dụng cho sản phẩm mới (30 giây)

### 1. Với HTML / Vanilla JS / PWA
Copy thư mục `theme-kit/` vào dự án mới, nạp Google Fonts + 2 file CSS, rồi gọi:
```js
import { createStudioTheme } from './theme-kit/theme-engine.js';
const theme = createStudioTheme({
  storageKey: 'ten_san_pham_theme_v1',
  defaultPalette: 'brilliant' // 'brilliant' | 'linear' | 'ginza'
});
theme.mountPicker(document.getElementById('theme-mount'));
```

### 2. Với React / Next.js / Vite
- Import `studio-tokens.css` & `studio-shell.css` trong `main.tsx` / `layout.tsx`.
- Gọi `document.documentElement.setAttribute('data-palette', 'brilliant')` và `data-theme="light"` (hoặc map trực tiếp sang Tailwind `@theme inline` dùng `var(--st-bg-canvas)`, `var(--st-accent)`, `var(--st-ink)`).

## Quy ước 3 Theme chuẩn
| ID | Tên | Phù hợp cho sản phẩm |
|---|---|---|
| `brilliant` | **Brilliant × Executive** *(Mặc định)* | EdTech, luyện thi, app học tập & công cụ đi làm (ban ngày sáng rõ, ban đêm chuyển Linear Dark). |
| `linear` | **Linear Midnight** | Dev tools, dashboard AI, SaaS kỹ thuật / B2B (Dark-first công nghệ cao). |
| `ginza` | **Ginza Editorial** | Ebook, tạp chí, đọc sâu, kho tri thức / thương hiệu cao cấp (font có chân `Lora` chuẩn dấu Việt). |
