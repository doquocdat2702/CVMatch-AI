# Thiết kế giao diện — Tuyển dụng DMatch

Chốt ở T27. Từ T28 trở đi mọi màn hình tuân theo tài liệu này và **chỉ dùng biến trong
`src/styles/variables.css`**, không tự đặt màu, cỡ chữ, khoảng cách riêng.

## 1. Hướng tổng thể: "Tờ hồ sơ, mực bút bi xanh"

- Người dùng chính: HR nội bộ (bảng đơn ứng tuyển, ma trận yêu cầu – bằng chứng, form tin tuyển dụng).
  Sau đó là ứng viên và quản trị viên.
- Việc chính của giao diện: đọc bảng và điền form nhanh, không nhầm trạng thái.
- Mỗi trang như một tờ hồ sơ: nền giấy trắng, chữ mực đen, điểm nhấn bằng màu mực bút bi xanh.
  Badge trạng thái giống nhãn đóng trên hồ sơ.
- Công cụ nội bộ: tối giản, không hero trên trang quản trị. Chỉ trang đăng nhập và trang việc làm
  công khai được có khối điểm nhấn.
- Phía ứng viên (T35f): khối mở đầu Xanh mực ở trang chủ là "bìa hồ sơ", bên dưới là các tờ Giấy viền mảnh
  (thẻ tin, khối nội dung) đặt trên nền Nền. Điểm nhấn duy nhất là tên công ty serif cỡ lớn, phần còn lại giữ yên.

## 2. Màu

| Tên | Hex | Biến | Dùng cho |
|---|---|---|---|
| Xanh mực | `#0B63CE` | `--color-primary` | Nút chính, link, viền focus, khối điểm nhấn |
| Xanh mực đậm | `#084C9E` | `--color-primary-hover` | Nút chính khi hover |
| Xanh nhạt | `#E8F1FC` | `--color-primary-soft` | Nền menu đang chọn, trang hiện tại của pagination |
| Chữ trên Xanh nhạt | `#0A4FA0` | `--color-primary-soft-text` | Chữ đặt trên nền Xanh nhạt |
| Mực đen | `#14202E` | `--color-text` | Chữ chính |
| Chì | `#52606F` | `--color-text-muted` | Chữ phụ, chú thích, gợi ý dưới ô nhập |
| Giấy | `#FFFFFF` | `--color-surface` | Header, vùng nội dung, bảng, form |
| Nền | `#F4F7FB` | `--color-bg` | Sidebar, hàng tiêu đề bảng, nền trang công khai |
| Viền | `#DDE4EE` | `--color-border` | Đường kẻ bảng, khung |
| Viền đậm | `#8592A3` | `--color-border-strong` | Viền ô nhập, viền nút phụ |

Màu dẫn xuất (không dùng làm màu nhấn):

| Hex | Biến | Dùng cho |
|---|---|---|
| `#E9EFF6` | `--color-hover` | Nền khi hover: nút phụ, mục sidebar, nút pagination |
| `#EEF2F7` / `#7D8A9A` | `--color-disabled-bg` / `--color-disabled-text` | Trạng thái disabled |
| `#84201A` | `--color-danger-hover` | Nút nguy hiểm khi hover |
| `rgba(20, 32, 46, 0.45)` | `--color-overlay` | Lớp phủ sau modal |

### Badge trạng thái (chữ / nền / viền)

| Nhóm | Chữ | Nền | Viền | Status |
|---|---|---|---|---|
| Xanh lá | `#1F6B3A` | `#E5F3E9` | `#B9DCC4` | SUPPORTED, COMPLETED, ACCEPTED |
| Vàng | `#7A5300` | `#FBF1D6` | `#EBD39A` | UNCERTAIN, REVIEWING, PROCESSING |
| Đỏ | `#A3261E` | `#FBE7E5` | `#F0BDB8` | FAILED, REJECTED, LOCKED |
| Xám xanh | `#435266` | `#EDF1F6` | `#D3DBE6` | NOT_FOUND (T35j, 7.02:1), còn lại (APPLIED, UPLOADED, REQUIRED...) |

T35j: "Không tìm thấy" (NOT_FOUND) đổi từ đỏ sang xám xanh ở mọi bảng đối chiếu, kể cả phía nhà tuyển dụng: thiếu bằng
chứng trong hồ sơ không phải lỗi. "Có bằng chứng" xanh lá, "Chưa chắc chắn" vàng giữ nguyên.

Màu đỏ của badge cũng là màu lỗi form (`--color-danger-*`).

### Kết quả kiểm độ tương phản (WCAG 2.1 AA)

Chữ thường cần ≥ 4.5:1. Viền ô nhập và viền focus (thành phần giao diện) cần ≥ 3:1.

| Cặp màu | Tỉ lệ | Kết quả |
|---|---|---|
| Chữ trắng trên Xanh mực (nút chính, khối đăng nhập) | 5.69:1 | Đạt |
| Chữ trắng trên Xanh mực đậm (nút chính hover) | 8.27:1 | Đạt |
| Link Xanh mực trên Giấy | 5.69:1 | Đạt |
| Link Xanh mực trên Nền | 5.30:1 | Đạt |
| `#0A4FA0` trên Xanh nhạt (menu đang chọn) | 6.98:1 | Đạt |
| Mực đen trên Giấy | 16.46:1 | Đạt |
| Mực đen trên Nền | 15.32:1 | Đạt |
| Mực đen trên nền hover | 14.22:1 | Đạt |
| Chì trên Giấy | 6.44:1 | Đạt |
| Chì trên Nền | 5.99:1 | Đạt |
| Viền đậm (ô nhập) trên Giấy | 3.16:1 | Đạt (≥ 3) |
| Viền focus Xanh mực trên Giấy / Nền / Xanh nhạt | 5.69 / 5.30 / 4.99:1 | Đạt (≥ 3) |
| Badge xanh lá | 5.69:1 | Đạt |
| Badge vàng | 6.09:1 | Đạt |
| Badge đỏ | 6.19:1 | Đạt |
| Badge xám xanh | 7.02:1 | Đạt |
| Chữ lỗi và viền ô lỗi Đỏ trên Giấy | 7.36:1 | Đạt |
| Chữ trắng trên nút danger / khi hover | 7.36 / 9.53:1 | Đạt |
| Chữ phụ Xanh nhạt trên Xanh mực (khối đăng nhập; câu dẫn + số vị trí ở khối mở đầu trang chủ, T35f) | 4.99:1 | Đạt |
| Tên công ty trắng trên Xanh mực (khối mở đầu, T35f) | 5.69:1 | Đạt |
| Dải tìm kiếm Giấy trên Xanh mực (khung của ô nhập, T35f) | 5.69:1 | Đạt (≥ 3) |
| Gợi ý trong ô tìm, tóm tắt và ngày đăng trên thẻ (Chì trên Giấy, T35f) | 6.44:1 | Đạt |
| Vạch ngăn 2 ô tìm, viền trên thanh ứng tuyển dính đáy (Viền đậm trên Giấy, T35f) | 3.16:1 | Đạt (≥ 3) |
| Dòng nhắc tải CV, nhãn "CV hiện tại" (`#0A4FA0` trên Xanh nhạt, T35f) | 6.98:1 | Đạt |
| Mô tả trang, dấu "/" của breadcrumb (Chì trên Nền, T35f) | 5.99:1 | Đạt |
| Breadcrumb "Việc làm", viền thẻ khi rê chuột (Xanh mực trên Nền, T35f) | 5.30:1 | Đạt |
| Nhãn "Dùng để phân tích hồ sơ" (`#0A4FA0` trên Giấy, viền cùng màu, T35g) | 7.96:1 | Đạt |
| Tên CV trên dòng CV đang chọn của hộp ứng tuyển (Mực đen trên Xanh nhạt, T35g) | 14.44:1 | Đạt |
| Ngày tải trên dòng CV đang chọn (Chì trên Xanh nhạt, T35g) | 5.65:1 | Đạt |
| Ô chữ viết tắt khu Tài khoản (`#0A4FA0` trên Xanh nhạt, T35g) | 6.98:1 | Đạt |
| Thẻ tin khi rê chuột (W4): tiêu đề Mực đen / tóm tắt, địa điểm, ngày đăng Chì trên Xanh nhạt; viền Xanh mực | 14.44 / 5.65 / viền 5.30:1 với Nền | Đạt |
| Dòng giá trị ở khối mở đầu (Xanh nhạt trên Xanh mực, chữ thường 16px, W4) | 4.99:1 | Đạt |
| Chữ disabled trên nền disabled | 3.13:1 | WCAG miễn cho thành phần bị vô hiệu |

## 3. Font

2 font tự host trong `public/fonts/` (file `.woff2`, bộ ký tự latin + vietnamese), khai báo `@font-face`
trong `src/styles/fonts.css` với `font-display: swap`. Giấy phép SIL OFL 1.1 của 2 font nằm cùng thư mục.

| Font | Độ đậm | Biến | Dùng cho |
|---|---|---|---|
| Be Vietnam Pro | 400, 500, 600 | `--font-sans` | Toàn bộ giao diện: menu, bảng, form, nút, đoạn văn |
| Source Serif 4 | 600 | `--font-serif` | Chỉ Logo, tiêu đề trang (h1 / `PageHeader`), khối mở đầu trang chủ, nửa Xanh mực của trang đăng nhập / đăng ký / quên / đặt lại mật khẩu (T35j) |

Be Vietnam Pro do người Việt thiết kế cho tiếng Việt, dấu chồng (ẩ, ỗ, ừ) rõ ở cỡ 12–14px trong bảng.
Source Serif 4 tạo cảm giác "tiêu đề hồ sơ", không dùng cho đoạn văn hay bảng.
T35j: tiêu đề thẻ tin (trang chủ, tab Gợi ý, Đơn ứng tuyển), tiêu đề Panel, tiêu đề nhóm và ô chữ viết tắt khu Tài
khoản dùng Be Vietnam Pro đậm 600, không còn serif.

Vì sao tự host thay vì nạp từ Google Fonts:
- App và bản in CV chạy được khi không có mạng (máy demo, mạng nội bộ công ty chặn Google): font nằm cùng
  server với app, không phụ thuộc dịch vụ ngoài.
- Tránh vỡ dấu tiếng Việt: khi font không tải được, trình duyệt dùng font dự phòng. Georgia thiếu ký tự có dấu
  nên "Học vấn" hiện thành "Học vâ´n". Vì vậy font dự phòng chỉ giữ loại đủ dấu tiếng Việt:
  `--font-sans: 'Be Vietnam Pro', Arial, sans-serif` và `--font-serif: 'Source Serif 4', 'Times New Roman', serif`.

## 4. Thang cỡ chữ

Theo thang cổ điển 12 – 14 – 16 – 18 – 21 – 24 – 36.

| Biến cỡ / dòng | Cỡ / dòng | Dùng cho |
|---|---|---|
| `--text-xs` / `--leading-xs` | 12 / 18 | Badge, chú thích, lỗi dưới ô nhập |
| `--text-sm` / `--leading-sm` | 14 / 21 | Bảng, nhãn form, menu, nút |
| `--text-md` / `--leading-md` | 16 / 26 | Đoạn văn, ô nhập (16px để điện thoại không tự zoom) |
| `--text-lg` / `--leading-lg` | 18 / 27 | Tiêu đề mục (h2), tiêu đề modal |
| `--text-xl` / `--leading-xl` | 21 / 30 | Số liệu ở trang Tổng quan; W4: tiêu đề mục của trang chủ ("Vị trí đang tuyển", "Về <tên công ty>", "Quy trình ứng tuyển") và tiêu đề thẻ tin |
| `--text-2xl` / `--leading-2xl` | 24 / 32 | Tiêu đề trang h1 (serif) |
| `--text-3xl` / `--leading-3xl` | 36 / 44 | Chỉ khối điểm nhấn: trang đăng nhập, việc làm công khai; tên tin ở trang chi tiết tin (T35f) |
| `--text-4xl` / `--leading-4xl` | 48 / 64 | Chỉ tên công ty ở khối mở đầu trang chủ trên máy tính (T35f); dưới 900px dùng 36 / 44 |

- Độ dài dòng của đoạn văn dài (nội dung JD, T35f): `--text-measure` 36rem, khoảng 70 ký tự tiếng Việt ở 16px.
  Không dùng đơn vị `ch`: chữ số "0" của Be Vietnam Pro rộng 10,8px nên 70ch thành khoảng 90 ký tự một dòng.

- Dòng của tiêu đề không thấp hơn 1.3 để dấu tiếng Việt không bị cắt.
- Độ đậm: `--weight-regular` 400 chữ thường, `--weight-medium` 500 menu và nút,
  `--weight-semibold` 600 tiêu đề, nhãn, tiêu đề cột.
- Không viết hoa toàn bộ cho nhãn hay tiêu đề cột. Ngoại lệ đã duyệt (T35e): tên công ty và thanh dưới của footer.
- `h1` và `h2` đã có style chung trong `index.css`: trang chỉ cần dùng thẻ, không tự đặt cỡ chữ.

## 5. Khoảng cách, bo góc, bóng

| Biến | Giá trị | Biến | Giá trị |
|---|---|---|---|
| `--space-1` | 4px | `--space-5` | 24px |
| `--space-2` | 8px | `--space-6` | 32px |
| `--space-3` | 12px | `--space-7` | 48px |
| `--space-4` | 16px | `--space-8` | 64px |

- Nhãn → ô nhập: `--space-2`. Giữa các ô: `--space-4`. Giữa các mục: `--space-6`.
- Ô trong bảng: `--space-3` dọc, `--space-4` ngang.
- Lề vùng nội dung: `--space-6` trên máy tính, `--space-4` trên điện thoại.
- Bo góc: `--radius-sm` 4px cho nút, ô nhập, badge, pagination; `--radius-md` 8px cho khung bảng và modal.
  Không dùng kiểu bo tròn viên thuốc.
- Bóng: chỉ modal có bóng (`--shadow-modal`). Không bọc nội dung trong card đổ bóng
  (dropdown thông báo, menu tài khoản, footer cũng chỉ có viền).
- Biến thêm ở T35g: `--account-mark-size` 56px (ô chữ viết tắt họ tên ở khung tóm tắt khu Tài khoản).
- Biến thêm ở T35k: `--radius-full` 50% (ảnh đại diện tròn), `--avatar-size` 96px (ảnh đại diện trang Hồ sơ),
  `--color-on-ink` #FFFFFF (16.46:1 trên Mực đen), `--color-on-ink-muted` #C3CDD9 (10.23:1 trên Mực đen),
  `--color-on-ink-line` #3A4A5D (đường kẻ trang trí trên Mực đen, không mang thông tin), và nhóm mẫu CV Chuyên nghiệp:
  `--cv-side-width`, `--cv-page-space` (khoảng trống trên / dưới mỗi trang in), `--cv-gutter`, `--cv-avatar-size` 32mm.
  T35l đổi giá trị cho hồ sơ nhiều dữ liệu không quá 2 trang: `--cv-side-width` 35% -> 32%, `--cv-page-space` 14mm ->
  10mm, `--cv-gutter` 10mm -> 8mm, và thêm `--cv-leading` 1.25rem (20px, giãn dòng chữ 14px của mẫu này; trước 21px).
- Biến thêm ở T35f: `--control-height-lg` 48px (ô tìm kiếm và nút Tìm ở khối mở đầu), `--touch-target` 44px
  (vùng bấm tối thiểu dưới 900px ở bố cục khách và ứng viên), `--aside-width` 320px (khung ứng tuyển dính),
  `--duration-pulse` 1200ms (nhịp mờ - rõ của khung xương khi đang tải).

## 6. Bố cục

```
┌────────────────────────────────────────────────────────────────┐
│ Tuyển dụng DMatch                   hr@congty.vn   [Đăng xuất] │  Header 56px, nền Giấy
├────────────────┬───────────────────────────────────────────────┤
│  Hồ sơ         │  Tin tuyển dụng (serif 24)        [Tạo tin]   │
│  Công ty       │                                               │
│ ▌Tin tuyển dụng│  ┌──────────────────────────────────────────┐ │
│  Đơn ứng tuyển │  │ Vị trí          Trạng thái    Ngày tạo   │ │
│                │  ├──────────────────────────────────────────┤ │
│ Sidebar 232px  │  │ Kế toán tổng hợp [Đang mở]   10/10/2026  │ │
│ nền Nền        │  └──────────────────────────────────────────┘ │
│                │                         Trước  1 [2] 3  Sau   │
└────────────────┴───────────────────────────────────────────────┘
```

- `MainLayout` = `Header` + `Sidebar` + vùng nội dung, **chỉ cho nhà tuyển dụng và quản trị viên** (từ T35d).
  Header bắt đầu bằng Logo (T35e) thay cho tên hệ thống dạng chữ; nút Đăng xuất về `/` (bố cục khách).
  Nội dung rộng tối đa `--content-max` 1200px, căn giữa trong phần bên phải Sidebar (W4, `margin-inline: auto`;
  trước căn trái, để trống hơn 400px bên phải ở 1920px); form rộng tối đa `--form-max` 640px.
- Phân tách các phần bằng tiêu đề và khoảng trắng, không bằng card.
- Menu đang chọn: nền Xanh nhạt, chữ `#0A4FA0` đậm 600, vạch trái 3px Xanh mực
  (vạch giúp nhận ra mục đang chọn mà không cần phân biệt màu).
- Dưới 900px: sidebar thành hàng menu nằm dưới header, tự xuống dòng; không cuộn ngang trang.
- Media query không dùng được biến CSS, nên 2 mốc cố định là **900px** (bố cục) và **768px** (form 2 cột).
  Lưới thẻ tin (`JobCardList`, trang chủ; T35f thay cho lưới 3 cột của T31): 1 cột đến 900px, 2 cột từ 901px,
  **3 cột từ 1400px** (W4, mốc thứ ba chỉ dùng cho lưới này). Thẻ của tab Gợi ý là danh sách riêng, không theo mốc này.
  Mục "Vị trí khác đang tuyển" ở trang chi tiết tin: 3 cột từ 901px.
- Tương tự, `@page` (bản in CV, T29b) ghi số trực tiếp: khổ A4, lề 15mm, khớp `--print-page-width` và
  `--print-page-margin` trong variables.css.

### SiteLayout: khách và ứng viên (T35d, T35e)

```
┌────────────────────────────────────────────────────────────────────┐
│ [T] Tuyển dụng DMatch  Việc làm  Giới thiệu  Liên hệ  [chuông] (Á) Ánh ▾ │  khách: Đăng nhập [Đăng ký]
│                        ━━━━━━━━                                    │  gạch chân 2px đè viền header
├────────────────────────────────────────────────────────────────────┤
│            Việc làm (serif 24)                                      │
│            Tất cả (24)    Gợi ý theo CV của bạn (6)                 │  tab chỉ ứng viên thấy
│            ━━━━━━━━━━                                               │
│            nội dung căn giữa, rộng tối đa --content-max  (flex: 1)  │
├────────────────────────────────────────────────────────────────────┤
│ [T] Tuyển dụng DMatch                                     Việc làm  │  SiteFooter (T35e)
│ CÔNG TY CỔ PHẦN ...                                     Giới thiệu  │
│ (vị trí) địa chỉ  (đt) số điện thoại  (thư) email          Liên hệ  │
│ website · Theo dõi chúng tôi Facebook YouTube    Đăng ký ứng tuyển  │
│ ──────────────────────────────────────────────────────────────────  │
│ © 2026 CÔNG TY ... | CHÍNH SÁCH BẢO MẬT | ĐIỀU KHOẢN SỬ DỤNG        │
└────────────────────────────────────────────────────────────────────┘
```

- `SiteLayout` thay `PublicLayout` (đã xóa ở T35e) cho khách và thay `MainLayout` cho ứng viên: menu ngang,
  không Sidebar. Thanh header rộng bằng vùng nội dung cộng lề hai bên (`--content-max` + 2 × `--space-6`) nên Logo
  thẳng mép trái nội dung. Không thêm biến độ rộng mới (dùng `--content-max` có sẵn).
- Khung cột `min-height: 100vh`, vùng nội dung `flex: 1`: trang ít nội dung thì footer vẫn sát đáy màn hình.
- Từ T35f vùng nội dung có nền Nền (header, footer vẫn Giấy) để tờ Giấy viền mảnh nổi lên. Khung có
  `overflow-x: clip` (không phải hidden, để `position: sticky` bên trong vẫn chạy) cho khối mở đầu tràn hết bề ngang.
- Viền focus mặc định cho mọi phần tử bấm được chưa tự đặt (T35f), viết trong `:where()` để độ ưu tiên thấp nhất:
  viền focus riêng của component vẫn thắng.
- Dưới 900px (T35f): nút, ô nhập, ô chọn trong nội dung, chuông và nút tài khoản, Đăng nhập / Đăng ký, hàng menu,
  link chân trang cao tối thiểu `--touch-target` 44px. Chuông và nút tài khoản dùng chung với Header của HR nên
  chỉ phóng to trong SiteLayout. Modal gắn vào body (ngoài SiteLayout) nên hộp ứng tuyển tự đặt 44px cho nút của nó.
- Lưới 3 cột `1fr auto 1fr`: Logo | menu chính đúng giữa | bên phải.
- **Menu viên nang (thay gạch chân bên dưới, chủ dự án duyệt 01/12/2026)**: `.navList` là viên nang nền Subtle
  (`--color-bg-subtle`, #F3F1EC ở bảng màu ấm), viền mảnh, cao `--nav-capsule-height` 40px. Mục đang mở nằm trên
  một con trượt trắng (`.navThumb`, `--shadow-1` + viền 1px) có vạch nhấn 2px ở đáy tô
  `--nav-accent-gradient` (Xanh mực #1E3A8A -> Accent #0F766E). **Đây là ngoại lệ thứ hai của quy tắc "không
  gradient" (sau Logo / favicon), chỉ dùng cho vạch nhấn này**, không dùng biến cho phần tử khác. Đổi trang thì con
  trượt trượt sang mục mới (transform + width, `--duration-slide` 320ms, `--ease-slide`); lần đo đầu đặt thẳng
  vào chỗ; `prefers-reduced-motion` thì không trượt; trang không thuộc menu chính thì con trượt ẩn. Con trượt
  `aria-hidden`; mục đang mở nhận ra không cần màu (chữ Mực đen đậm 600 trên nền trắng nổi). Dưới 900px viên nang
  ở hàng 2, mục cao `--touch-target`. Cụm bên phải cùng kiểu: chuông tròn 40px viền mảnh, nút tài khoản viên nang
  (ô chữ cái nền Xanh mực chữ trắng, ▾ xoay khi mở); dropdown bo `--radius-lg`, `--shadow-2`, mở bằng một nhịp
  mờ + trượt ngắn. Chuông dùng chung với Header HR nên kiểu mới viết dưới `:global([data-layout='site'])`.
- (Trước 01/12/2026) Menu chính: chữ 14px đậm 500, mục khác màu Chì, mục đang ở chữ Mực đen + gạch chân 2px Xanh mực
  (`calc(var(--border-width) * 2)`, không thêm biến) đè lên viền dưới của header. Dùng `NavLink` (tự gắn `aria-current="page"`).
  "Việc làm" vẫn gạch chân ở `/jobs/:id` và `/candidate/recommended-jobs/:jobId` (thuộc mục này), nhưng
  `aria-current` chỉ gắn ở đúng `/`.
- Bên phải: khách có "Đăng nhập" (link chữ Xanh mực) + "Đăng ký" (link dạng nút chính cỡ nhỏ), cả hai gửi kèm
  trang đang xem để đăng nhập xong quay lại. Ứng viên có `NotificationBell` + `AccountMenu`.
- Dưới 900px (T35e, thay nút "Menu" và panel dọc của T35d): header 2 hàng.
  Hàng 1 cao `--header-height`: Logo bên trái; bên phải chuông + AccountMenu (ứng viên) hoặc "Đăng nhập" + "Đăng ký"
  (khách). Hàng 2 cao `--control-height`: Việc làm / Giới thiệu / Liên hệ nằm ngang, căn trái theo Logo, giữ gạch
  chân 2px đè viền dưới header. Nút tài khoản chỉ còn ô chữ cái + dấu ▾; dưới 768px Logo chỉ còn ô chữ.
- Đăng xuất (AccountMenu, Header của MainLayout) về trang chủ `/` ở bố cục khách, không mang theo trang cũ.
- Trang đăng nhập, đăng ký, quên / đặt lại mật khẩu giữ bố cục riêng, không dùng SiteLayout.
  Trang đăng nhập có Logo ở đầu cột form (T35e), khối Xanh mực giữ tên hệ thống cỡ lớn.

### Trang chủ `/` (T35f)

```
┌──────────────────────────────── header ────────────────────────────────┐
│████████████████████ nền Xanh mực đặc, tràn hết bề ngang █████████████████│
│ Cơ hội nghề nghiệp tại                          (18px đậm 500, Xanh nhạt) │
│ Công ty TNHH ABC                                  (serif 48px, chữ trắng) │
│ 29 vị trí đang tuyển                                         (Xanh nhạt) │
│ Các vị trí đang tuyển thuộc nhiều phòng ban...   (W4: 16px, Xanh nhạt)   │
│ ┌ dải Giấy ─────────────────────────────────────────────────────────────┐ │
│ │ Tên vị trí, ví dụ: Kế toán                                    [ Tìm ] │ │
│ └───────────────────────────────────────────────────────────────────────┘ │
│███████████████████████████████████████████████████████████████████████████│
│ Tất cả (29)   Gợi ý theo CV của bạn (17)          (khách: h2 "Vị trí đang tuyển") │
│ Tải CV để ứng tuyển nhanh và xem gợi ý việc làm theo hồ sơ. Tải CV lên   │ chỉ ứng viên chưa có CV phân tích
│ ┌ thẻ Giấy ──────────────┐ ┌────────────────────┐ ┌────────────────────┐  │
│ │ Kế toán tổng hợp (21)  │ │ ...                │ │ ...                │  │ 2 cột từ 901px,
│ │ [Excel] [MISA]         │ │                    │ │                    │  │ 3 cột từ 1400px (W4)
│ │ Tóm tắt JD 2 dòng...   │ │                    │ │                    │  │
│ │ Hà Nội  Đăng 3 ngày trước  [Đã ứng tuyển]   │ │                    │  │
│ └────────────────────────┘ └────────────────────┘ └────────────────────┘  │
│ ─── dải Giấy tràn bề ngang (W4) ──────────────────────────────────────── │
│ Về Công ty TNHH ABC (h2 21px)                                            │
│ Giới thiệu công ty, tối đa 4 dòng...                    Tìm hiểu thêm    │
│ ──────────────────────────────────────────────────────────────────────── │
│ ┌ Quy trình ứng tuyển (tờ Giấy trên nền Nền) ───────────────────────────┐ │
```

- Khối mở đầu dùng chung cho khách và ứng viên, chữ căn trái thẳng mép nội dung. Tràn hết bề ngang bằng margin âm
  `calc(50% - 50vw)` và padding bù lại; sát header bằng margin âm đúng bằng lề vùng nội dung của SiteLayout.
  HR / Admin vào "/" (MainLayout có Sidebar) thì khối nằm gọn trong vùng nội dung, bo 8px.
- h1 gồm câu dẫn + tên công ty (`GET /company/public`, lỗi thì tên hệ thống); đang tải thì giữ chỗ để chữ không nhảy.
  "N vị trí đang tuyển": tổng số tin đang mở, không theo bộ lọc.
- "N vị trí đang tuyển" 21px đậm 600 (T35j, dưới 900px 18px), Xanh nhạt trên Xanh mực (4.99:1).
- W4: dưới số vị trí có một dòng giá trị 16px chữ thường, Xanh nhạt (4.99:1, đạt AA chữ thường), rộng tối đa
  `--text-measure`: "Các vị trí đang tuyển thuộc nhiều phòng ban khác nhau. Mỗi tin nêu rõ yêu cầu để bạn biết cần chuẩn
  bị gì trước khi nộp hồ sơ." (không "chúng tôi", quy ước T35h).
- W4: đệm trên dưới của khối mở đầu 36px (`--space-6` + `--space-1`, trước 48px); dưới 900px 24px (trước 32px).
- Tìm kiếm (T35g bỏ ô địa điểm): một ô + nút Tìm trong một dải Giấy, dải là khung của ô (ô không viền riêng, viền
  focus vẽ vào trong). Placeholder (T35j) "Vị trí hoặc kỹ năng, ví dụ: React, Kiểm thử". Dùng tham số `keyword` của
  `GET /jobs` (T35j: khớp tiêu đề HOẶC tên / alias Skill trong yêu cầu của tin), nằm trên URL
  (`?keyword=`); `?location=` của link cũ bị bỏ qua và xóa khi tìm. Địa điểm vẫn hiện trên thẻ tin và trang chi tiết.
  Tìm thì về tab Tất cả, trang 1; sang tab Gợi ý thì bỏ bộ lọc. Dưới 900px ô và nút xếp dọc.
- Hàng "Tìm nhanh:" (T35j) dưới ô tìm: `topSkills` của `GET /jobs` (6 Skill có ở nhiều tin đang mở nhất). Mỗi kỹ năng
  là nút viền Xanh nhạt, chữ trắng (5.69:1), cao 32px (44px dưới 900px); bấm là tìm theo kỹ năng đó, đang chọn
  (`aria-pressed`, nền Giấy chữ Xanh mực) thì bấm lại để bỏ.
- Đang lọc: dòng "3 vị trí khớp với “kế toán”" + nút ghost "Xóa bộ lọc". Không có kết quả: khối rỗng
  "Không có vị trí nào khớp với “...”." + "Thử tên vị trí hoặc kỹ năng khác." + nút "Xóa bộ lọc".
- Thẻ tin (`JobCard`, W4): tiêu đề font giao diện **21px** đậm 600 (`--text-xl`; T35j 18px, trước nữa là serif),
  hàng nhãn kỹ năng (`SkillTags`, T35j: tối đa 4 nhãn + "+n", nhãn 12px đậm 500 Mực đen trên Nền, viền Viền, bo 4px),
  đoạn đầu JD **2 dòng** (`line-clamp`, Chì; T35j 1 dòng), hàng cuối gồm địa điểm 14px đậm 500 + "Đăng hôm nay / hôm
  qua / X ngày trước / ngày dd/mm/yyyy" 14px Chì cùng một hàng, Badge "Đã ứng tuyển" dồn sang phải.
  Một link duy nhất ở tiêu đề phủ kín thẻ bằng `::after`; viền focus vẽ trên lớp phủ (bao cả thẻ).
  Rê chuột (W4): viền Xanh mực (5.69:1) + nền Xanh nhạt (chữ Mực đen 14.44:1, Chì 5.65:1), không bóng, không nhấc
  thẻ, chuyển 150ms (`--duration-base`). Công ty không lặp lại trên thẻ (một công ty). Model Job không có hình thức
  làm việc nên thẻ không có dòng này.
- Đang tải: khung xương (`JobCardSkeleton`) cùng lưới và cỡ với thẻ thật, thanh `--color-hover` mờ - rõ chậm;
  `prefers-reduced-motion` thì đứng yên. Trình đọc màn hình đọc câu ẩn "Đang tải việc làm...".
- Mỗi trang 12 thẻ (`CARD_PAGE_SIZE`, W4 đổi từ 10: 6 hàng của lưới 2 cột, 4 hàng của lưới 3 cột, hàng cuối không
  lẻ thẻ; tab Gợi ý chia trang phía client cùng số này); bảng của HR giữ 9 dòng (`PAGE_SIZE`).
  Đổi trang thì cuộn tới đầu danh sách, không cuộn lên tận khối mở đầu.
- Tiêu đề mục của trang chủ (W4): "Vị trí đang tuyển", "Về <tên công ty>", "Quy trình ứng tuyển" 21px (`--text-xl`,
  một bậc trên h2 chung 18px) để đứng trên chữ của thẻ tin.
- Nhịp nền (W4), chỉ ở SiteLayout: khối mở đầu Xanh mực -> danh sách trên Nền -> dải Giấy "Về <tên công ty>" tràn
  bề ngang (viền Viền trên dưới) -> Quy trình ứng tuyển (tờ Giấy) trên Nền -> footer Giấy. Không thêm màu mới.
- Khối "Về <tên công ty>" (W4, khách và ứng viên): ngay sau danh sách, trước Quy trình ứng tuyển. `description` của
  `GET /company/public`, giữ xuống dòng, tối đa 4 dòng (`line-clamp`), rộng tối đa `--text-measure`, link "Tìm hiểu
  thêm" sang `/about`. `description` rỗng (hoặc không tải được) thì không render khối, không để khung trống.
  Dải tràn bề ngang cùng cách với khối mở đầu (margin âm `calc(50% - 50vw)` + padding bù), đệm 48px (32px dưới 900px).
- Khối "Quy trình ứng tuyển" (T35j, chỉ khách và ứng viên) dưới danh sách: tờ Giấy, h2, 4 bước đánh số, mỗi bước
  một câu 16px đậm 500. Số thứ tự chỉ do `<ol>` sinh ra (CSS counter vẽ ô vuông 40px nền Xanh nhạt chữ `#0A4FA0` ở
  `::before`), không in số bằng tay. 4 cột trên máy tính (ô số trên, câu dưới); dưới 900px xếp dọc, ô số bên trái.
  Chân khối chỉ có nút "Đăng ký tài khoản" (khách) hoặc "Tải CV lên" (ứng viên chưa có CV), không có thì bỏ chân khối.
  Không có câu nhắc về quyết định tuyển dụng, không hứa thời gian phản hồi.

### Chi tiết tin `/jobs/:id` (T35f)

```
Việc làm / Kế toán tổng hợp                                   (breadcrumb, tên tin dài thì cắt "...")
┌ tờ Giấy ─────────────────────────────────────┐  ┌ khung dính (sticky) ──────┐
│ Kế toán tổng hợp (serif 36)                  │  │ [     Ứng tuyển ngay     ] │  hoặc Đã ứng tuyển / Tin đã đóng
│ Công ty                                      │  └───────────────────────────┘
├──────────────────────────────────────────────┤  ┌───────────────────────────┐
│ Mô tả công việc (h2)                         │  │ Đối chiếu với hồ sơ của bạn│  chỉ ứng viên có CV phân tích
│ • ...       (vùng chữ rộng --form-max, T35j) │  │ 4/7 yêu cầu có bằng chứng  │
│ Yêu cầu ứng viên / Ưu tiên / Quyền lợi       │  │ [=====-----]               │
└──────────────────────────────────────────────┘  │ Xem chi tiết đối chiếu     │
Vị trí khác đang tuyển: 3 thẻ                       └───────────────────────────┘
                                                   ┌ Thông tin chung (T35j) ───┐
                                                   │ Địa điểm / Ngày đăng /     │
                                                   │ Kỹ năng chính [React] ...  │
                                                   └───────────────────────────┘
```

- Máy tính: lưới `minmax(0, 1fr) var(--aside-width)`; đầu tin + JD ghép thành một tờ Giấy (đường kẻ ngăn giữa),
  khung bên phải `position: sticky; top: var(--space-6)`. Từ T35j cột phải có thêm khung "Thông tin chung" (Địa điểm,
  Ngày đăng "dd/mm/yyyy (3 ngày trước)", Kỹ năng chính dạng `SkillTags` từ `job.skills`) dưới khung ứng tuyển và khung
  đối chiếu; HR / Admin không có khung ứng tuyển nhưng vẫn có Thông tin chung. Đầu tin chỉ còn tên công ty.
  Vùng chữ JD rộng `--form-max` (`JobDescription wide`) để thẻ không còn nửa trống bên phải.
- JD (`components/job/JobDescription`, T35j tách để trang chi tiết đối chiếu dùng chung; `utils/jobText.js`): dòng ngắn (≤ 60 ký tự) bắt đầu bằng "Mô tả", "Yêu cầu", "Ưu tiên", "Quyền lợi"...
  hoặc kết thúc bằng ":" là tiêu đề phần (h2); dòng kết thúc bằng dấu câu là câu văn. Tiêu đề viết hoa toàn bộ
  đổi về viết thường. Dòng "- ", "• ", "+ " thành danh sách; JD không có tiêu đề nào thì nằm dưới "Mô tả công việc".
- Coverage (chỉ ứng viên đã có CV phân tích xong, API đối chiếu chỉ đọc DB, không gọi Gemini): `CoverageBar`
  "x/y yêu cầu có bằng chứng (z%)" + thanh trung tính (T35j: không note); tin chưa có yêu cầu thì "Tin chưa có yêu cầu để đối chiếu."
- "Vị trí khác đang tuyển": 4 tin mới nhất của `GET /jobs`, bỏ tin đang xem, lấy 3. Bấm thẻ là mount lại trang
  (route có key theo mã tin) và cuộn về đầu.
- Dưới 900px 1 cột theo thứ tự: đầu tin, Thông tin chung (T35j), khung đối chiếu, JD, khung ứng tuyển. Khung ứng tuyển là thanh dính đáy
  (`position: sticky; bottom: 0`, nền Giấy, viền trên Viền đậm, tràn hết bề ngang, nút rộng hết thanh): dính ở đáy
  khi đang đọc, cuộn hết tin thì về đúng chỗ dưới JD nên không che phần cuối trang. Dòng thông tin mỗi mục một dòng.
- Khách: "Ứng tuyển ngay" + câu "Đăng nhập để gửi CV và theo dõi đơn ứng tuyển." (ẩn trên thanh dính đáy).
  Ứng viên: `ApplyAction variant="panel"` (nút rộng hết khung; trạng thái đơn và "Xem đơn ứng tuyển" chung một dòng).

### Hộp ứng tuyển: chọn CV gửi kèm đơn (T35g)

```
Ứng tuyển: Chuyên viên Phân tích dữ liệu                              Đóng
Chọn CV gửi kèm đơn
( ) CV bản 3.pdf   Tải lên 06/11/2026 [Đã phân tích] [Dùng cho hồ sơ]   Xem
( ) CV bản 2.pdf   Tải lên 06/11/2026 [Đã phân tích]                              Xem
▌(•) CV bản 1.pdf  Tải lên 06/11/2026 [Đã phân tích]                              Xem   dòng đang chọn
CV được chọn sẽ gửi kèm đơn ứng tuyển. Kết quả đối chiếu ... Lưu ý: hồ sơ của bạn chưa ...
[Tải CV mới]  PDF hoặc DOCX, tối đa 5 MB. CV mới sẽ được phân tích để cập nhật hồ sơ.
                                                        [Hủy] [Gửi đơn ứng tuyển]
```

- Nhóm radio trong `fieldset` (legend "Chọn CV gửi kèm đơn"), chọn sẵn CV mới nhất (API trả mới nhất trước); mỗi lần
  mở hộp chọn lại CV mới nhất. Cả nhãn bấm được; nút "Xem" nằm ngoài nhãn nên bấm Xem không đổi lựa chọn.
- Dòng đang chọn: nền Xanh nhạt + vạch trái 3px Xanh mực (`--border-accent-width`, như menu đang chọn).
- Nhãn "Dùng cho hồ sơ" gắn cho CV đã phân tích có `parsedAt` mới nhất: nền Giấy, viền + chữ `#0A4FA0`
  (nổi được trên dòng đang chọn).
- Dưới danh sách: dòng chữ 12px màu Chì "CV được chọn sẽ gửi kèm đơn ứng tuyển. Kết quả đối chiếu dựa trên hồ sơ hiện
  tại của bạn."; CV đang chọn khác CV dùng để phân tích thì thêm câu "Lưu ý: hồ sơ của bạn chưa được cập nhật từ CV
  này." (`aria-live="polite"`).
- "Tải CV mới" luôn có trong hộp: tải + phân tích (cùng API trang CV của tôi) rồi tự chọn CV đó; phân tích lỗi thì CV đã
  tải vẫn được chọn (file gửi kèm được). Chưa có CV đã phân tích: khối Nền hướng dẫn tải CV, nút Gửi đơn bị khóa.
- Gửi đúng `cvId` đang chọn. Nút trong hộp cao 44px dưới 900px (kể cả nút "Đóng", qua prop `closeButtonClassName`).

### Khu "Tài khoản của tôi" (T35g): Hồ sơ, CV của tôi, Đơn ứng tuyển, Đổi mật khẩu

```
┌ tóm tắt (Giấy) ──────┐  Hồ sơ (serif 24)
│ [NÁ] 56px            │  Nhà tuyển dụng xem các thông tin này khi bạn ứng tuyển.
│ Nguyễn Thị Ánh       │  ┌ Thông tin cá nhân ─────────────────────────────┐
│ anh@example.com      │  │ Email (chỉ đọc)      Họ và tên                 │
│ ──────────────────── │  │ Số điện thoại        Địa chỉ        [Sửa thông tin] │
│ Hồ sơ đã có 5/7 mục  │  └────────────────────────────────────────────────┘
│ [=======-----]       │  ┌ Kỹ năng: chip "Excel  Từ điển" ...  ┐
└──────────────────────┘  ┌ Kinh nghiệm: dòng thời gian ───────┐
▌Hồ sơ                    ┌ Học vấn: dòng thời gian ───────────┐
 CV của tôi
 Đơn ứng tuyển
 Đổi mật khẩu
```

- `AccountLayout` (components/layout) bọc 4 route `/candidate/profile`, `/candidate/cvs`, `/candidate/applications`,
  `/candidate/change-password`; Kết quả phân tích (`/candidate/cvs/parsed`) và Chi tiết đối chiếu giữ bố cục riêng.
- Máy tính: lưới `var(--sidebar-width) minmax(0, 1fr)`. Cột trái: khung tóm tắt (tờ Giấy) gồm ô chữ viết tắt
  (`--account-mark-size` 56px, vuông bo 4px như Logo, nền Xanh nhạt, chữ `#0A4FA0` font tiêu đề; chữ đầu của từ đầu
  và từ cuối họ tên), họ tên, email, "Hồ sơ đã có x/7 mục" + thanh trung tính (nền Viền, phần đã có màu Chì, như
  coverage); 7 mục = họ tên, số điện thoại, địa chỉ, tiêu đề hồ sơ, có kỹ năng, có kinh nghiệm, có học vấn.
  API không trả ngày tạo tài khoản cho ứng viên nên không có dòng "Tham gia".
  T35k: ứng viên có ảnh đại diện thì khung tóm tắt hiện ảnh tròn (cùng 56px, `object-fit: cover`, alt rỗng vì họ tên
  nằm ngay bên cạnh) thay ô chữ viết tắt; nhà tuyển dụng / quản trị viên giữ ô chữ.
  Dưới là menu `NavLink` (aria-current) kiểu Sidebar: mục đang mở nền Xanh nhạt, chữ `#0A4FA0` đậm 600, vạch trái 3px.
- Dưới 900px: khung tóm tắt thu gọn một dòng (ô chữ 40px, họ tên cắt "...", "Hồ sơ đã có x/7 mục" bên phải; ẩn email
  và thanh), menu thành hàng tab cuộn ngang ngay dưới (chữ không xuống dòng, cao 44px, gạch chân 2px Xanh mực ở mục
  đang mở, thanh cuộn mảnh); đổi trang thì hàng tab tự cuộn tới mục đang mở.
- Trang con báo đổi dữ liệu hồ sơ qua `useOutletContext().refreshProfile` (lưu Hồ sơ, phân tích / xóa CV); đổi trang
  trong khu cũng tải lại khung tóm tắt.
- Hồ sơ: khối "Thông tin cá nhân" (form cũ, email chỉ đọc: hiện ở chế độ xem và có dòng "Email dùng để đăng nhập,
  không đổi được ở đây" trong form), "Kỹ năng" (chip viền mảnh nền Nền bo 4px, tên như trong CV + nhãn nguồn màu Chì
  Từ điển / AI / Tự nhập), "Kinh nghiệm", "Học vấn" (dòng thời gian: vạch trái 2px Viền, ô vuông 8px Xanh mực mỗi mục,
  "03/2020 – hiện tại"). Ba khối sau chỉ đọc, có link "Chỉnh sửa ở Kết quả phân tích CV"; rỗng thì một câu hướng dẫn
  + link dạng nút "Tải CV và phân tích".
- CV của tôi: như T35f, nhãn "CV hiện tại" đổi thành "Dùng cho hồ sơ" (T35h) (cùng cách tính với hộp ứng tuyển), thêm
  nhãn xám xanh "Đã gửi kèm N đơn". Bấm Xóa CV đã gửi kèm đơn: không mở hộp xác nhận, hiện ngay trong thẻ câu đỏ
  "CV này đã được gửi kèm đơn ứng tuyển nên không thể xóa."
- Đơn ứng tuyển: bỏ khối "CV nhà tuyển dụng xem được" chung; mỗi thẻ đơn có dòng "CV gửi kèm: <tên file> [Xem CV]",
  đơn cũ chưa lưu CV kèm ghi chú "Đang hiển thị CV hiện tại của bạn" (HR: "... của ứng viên"). Thanh trên chỉ còn ô lọc trạng thái.
  Trang Đơn của HR (cột CV) hiện cùng thông tin, ghi chú 12px Chì dưới nút.
- Đổi mật khẩu (`ChangePasswordForm enhanced`): mỗi ô có nút chữ "Hiện" / "Ẩn" (`aria-pressed`) chung khung viền với
  ô nhập (viền focus bao cả khung); danh sách 3 điều kiện cập nhật khi gõ, chỉ gồm quy tắc đã có: ít nhất 6 ký tự
  (`MIN_PASSWORD_LENGTH`), khác mật khẩu hiện tại (backend), ô xác nhận trùng mật khẩu mới. Mỗi điều kiện có ô vuông
  12px: rỗng viền Viền đậm (chưa đạt) / đặc Xanh lá (đạt), kèm chữ ẩn "đã đạt / chưa đạt" cho trình đọc màn hình;
  danh sách nối với ô bằng `aria-describedby`, không `aria-live`. Thành công: khối xanh lá "Đã đổi mật khẩu" + câu
  hướng dẫn. Từ T35i đây là kiểu duy nhất cho cả 3 role (đã bỏ prop `enhanced` và form cũ).

### Khu "Tài khoản" của nhà tuyển dụng và quản trị viên (T35i)

```
Sidebar chính   ┌ tóm tắt (Giấy) ──────┐  Hồ sơ (serif 24)
 Tổng quan      │ [TH] 56px            │  Thông tin cá nhân của tài khoản nhà tuyển dụng.
 Tin tuyển dụng │ Trần Thu Hằng        │  ┌ Thông tin cá nhân ───────────────────────┐
 Ứng viên gợi ý │ hang@congty.vn       │  │ Email               Họ và tên            │
 Đơn ứng tuyển  │ [Nhà tuyển dụng]     │  │ Số điện thoại       Chức vụ              │
▌Tài khoản      │ Công Ty TNHH ...     │  │ Công ty                                  │
                │ ──────────────────── │  │ [Sửa thông tin]                          │
                │ Hồ sơ đã có 3/3 mục  │  └──────────────────────────────────────────┘
                │ [============]       │
                └──────────────────────┘
                ▌Hồ sơ
                 Thông tin công ty
                 Đổi mật khẩu
```

- Cùng khung `AccountLayout` với ứng viên, đặt trong vùng nội dung của `MainLayout` (Sidebar chính vẫn ở bên trái).
  `AccountLayout` chỉ trình bày, nhận prop `items` (menu con), `navLabel`, `summary` ({ fullName, email, badge, meta,
  progress }) và `outletContext`; dữ liệu do khung theo role trong `components/layout/AccountAreas.jsx` tải:
  `CandidateAccountLayout`, `RecruiterAccountLayout`, `AdminAccountLayout`.
- Thẻ tóm tắt nhà tuyển dụng: ô chữ viết tắt họ tên, họ tên, email, Badge xám xanh "Nhà tuyển dụng", tên công ty
  (14px), đường kẻ Viền, "Hồ sơ đã có x/3 mục" + thanh trung tính (3 mục = họ tên, số điện thoại, chức vụ: đúng các
  trường `PUT /recruiters/me`; công ty do hệ thống gán nên không tính). Quản trị viên: ô chữ lấy chữ đầu email, email
  (một dòng, không lặp), Badge "Quản trị viên", không có dòng x/y mục.
- Menu con: nhà tuyển dụng Hồ sơ / Thông tin công ty / Đổi mật khẩu; quản trị viên Hồ sơ / Đổi mật khẩu.
- Sidebar chính chỉ còn một mục "Tài khoản" (trỏ tới trang Hồ sơ của role), sáng ở mọi trang trong khu.
- Hồ sơ nhà tuyển dụng: `PageHeader` + `Panel` "Thông tin cá nhân", xem chỉ đọc lưới 2 cột nhãn / giá trị (Email, Họ và
  tên, Số điện thoại, Chức vụ, Công ty; trống thì "Chưa cập nhật" màu Chì, công ty chưa có thì "Chưa được gán").
  "Sửa thông tin" đổi Panel sang form (email, công ty chỉ đọc), "Lưu thay đổi" / "Hủy"; lưu xong về chế độ xem, báo
  "Đã lưu thay đổi.", thẻ tóm tắt đọc lại ngay (`refreshProfile`).
- Thông tin công ty: `Panel` "Thông tin chung", lưới 2 cột (tên công ty và giới thiệu chiếm cả hàng, địa chỉ / website
  mỗi ô một cột); tên công ty luôn chỉ đọc kèm "Tên công ty được thiết lập sẵn, không sửa tại đây" (cả trong form).
- Hồ sơ quản trị viên: `Panel` "Thông tin tài khoản" chỉ đọc (Email, Vai trò; `GET /auth/me` không trả trạng thái nên
  không có dòng Trạng thái), không có nút Sửa, dòng 12px Chì "Nếu quên mật khẩu, liên hệ bộ phận kỹ thuật để đặt lại."
- Dưới 900px: như ứng viên (tóm tắt một dòng: ô chữ, họ tên, "Hồ sơ đã có x/y mục"; ẩn email, Badge, công ty, thanh;
  menu con thành hàng tab cuộn ngang). Sidebar chính đã thành hàng menu trên nên không bị chồng hai cột.

### Ảnh đại diện và Mục tiêu nghề nghiệp ở trang Hồ sơ (T35k)

- Đầu khối "Thông tin cá nhân" (cả chế độ xem lẫn sửa): ảnh tròn `--avatar-size` 96px viền 1px Viền; chưa có ảnh thì
  vòng tròn nền Xanh nhạt, chữ `#0A4FA0` (chữ đầu từ đầu + từ cuối họ tên, `utils/initials.js`). Bên phải: nút phụ
  "Tải ảnh lên" + "Xóa ảnh" (chỉ khi có ảnh), dưới nút là lỗi (chữ đỏ 14px, `role="alert"`, không khung, không alert),
  rồi gợi ý "JPEG hoặc PNG, tối đa 1 MB." 12px Chì. Hẹp thì xuống hàng. Dưới 900px nút cao 44px.
- Ô chọn file thật bị ẩn, nút "Tải ảnh lên" mở nó; chọn xong tải lên ngay. `accept` chỉ lọc sẵn, định dạng thật do
  backend kiểm theo byte đầu file. "Xóa ảnh" mở Modal "Xóa ảnh đại diện?" (nút Hủy + nút danger "Xóa ảnh").
- "Mục tiêu nghề nghiệp": chế độ xem chiếm cả hàng của lưới 2 cột, giữ xuống dòng (`white-space: pre-line`), rộng tối
  đa `--text-measure`, trống thì "Chưa cập nhật". Chế độ sửa: `Textarea` 5 dòng, `maxLength` 1000, gợi ý là bộ đếm
  "Còn N ký tự." (nối với ô qua `aria-describedby`); ô đang có nội dung thì gợi ý có thêm dòng thứ hai (12px Chì,
  cùng khối gợi ý): "Xóa trống ô này rồi phân tích lại CV nếu muốn lấy mục tiêu từ CV mới.", ô trống thì không hiện.

### Liên kết GitHub / LinkedIn ở trang Hồ sơ (T35m)

- Khối "Thông tin cá nhân", sau Tiêu đề hồ sơ, trước Mục tiêu nghề nghiệp: hai ô "GitHub", "LinkedIn" (`Input`
  `type="url"`, `inputMode="url"`, `maxLength` 255), gợi ý 12px Chì "Ví dụ: https://github.com/tentaikhoan" /
  "Ví dụ: https://www.linkedin.com/in/tentaikhoan".
- Kiểm theo `utils/webLink.js` (cùng quy tắc với backend): chỉ http:// hoặc https://, tối đa 255 ký tự, để trống là
  không có liên kết. Lỗi hiện ngay dưới ô (kiểu lỗi chung của `Input`, ô viền đỏ, `aria-invalid`, `aria-describedby`)
  khi rời ô hoặc bấm Lưu; đang gõ lần đầu không báo, ô đang báo lỗi thì kiểm lại khi gõ để lỗi mất ngay khi đúng.
  Bấm Lưu khi còn lỗi thì không gửi API. Lỗi liên kết từ API cũng hiện dưới đúng ô.
- Chế độ xem: hai dòng trong lưới 2 cột như các trường khác. Giá trị là liên kết dạng gọn (bỏ `http(s)://`, `www.`
  và `/` cuối: github.com/tentaikhoan), chữ Xanh mực gạch chân, hover Xanh mực đậm, `target="_blank"`
  `rel="noopener noreferrer"`. Trống thì "Chưa cập nhật". Giá trị không phải http(s) (dữ liệu lạ) chỉ hiện chữ, không
  bao giờ thành href.

### Xuất CV: 3 mẫu (T29b, T35k, T35l, T35m)

- Hộp "Xuất CV" (T35l, Modal `wide`): trên cùng nhóm radio "Mẫu CV" 3 thẻ ngang (tên đậm + mô tả 12px Chì, không còn
  hình thu nhỏ), thứ tự Cổ điển, Hiện đại, Chuyên nghiệp. Dưới đó hai cột bằng nhau: trái "Nội dung bản in" (chỉnh
  sửa), phải xem trước (sticky, khung cuộn cao tối đa 60vh, nền Nền viền Viền; CV dựng ở trang A4 thật, cập nhật ngay
  khi gõ). Trên khung, căn phải, hai nút liền nhau "Vừa khung" (mặc định: thu nhỏ vừa bề ngang, không phóng quá 100%)
  / "Cỡ thật" (chữ 14px như bản in, khung cuộn cả ngang lẫn dọc), nút đang chọn nền Xanh nhạt viền Xanh mực,
  `aria-pressed`. Lý do: vừa khung thì chữ chỉ còn ~7px ở 1280px và ~5px ở 375px, không đọc được. Dưới khung xem
  trước: dòng hướng dẫn in 12px Chì.
- Phần chỉnh sửa (chỉ cho lần xuất này: state của hộp, KHÔNG gọi API lưu, KHÔNG localStorage; đóng hộp là mất):
  đầu phần là tiêu đề 16px đậm + nút phụ nhỏ "Khôi phục dữ liệu gốc" (khóa khi chưa có thay đổi, bấm mở hộp xác nhận
  "Khôi phục dữ liệu gốc?"). Các nhóm ngăn bằng đường kẻ mảnh, tiêu đề nhóm 14px đậm: "Thông tin cá nhân" (Họ và tên,
  Tiêu đề hồ sơ, Email, Số điện thoại, GitHub, LinkedIn (T35m: gợi ý ví dụ, kiểm như trang Hồ sơ, lỗi hiện dưới ô khi
  rời ô hoặc bấm In; liên kết sai thì bấm In không in và không lên bản xem trước), Địa chỉ; Mục tiêu nghề nghiệp `Textarea` 4 dòng, tối đa 1000 ký tự, bộ đếm
  "Còn N ký tự."; họ tên trống thì báo lỗi dưới ô và khóa nút In), "Kỹ năng (x/y được in)" (thẻ có ô tích, đang in thì
  nền Xanh nhạt viền Xanh mực; nút phụ "Thêm kỹ năng" mở ô "Tên kỹ năng mới" + "Thêm" / "Xong", Enter cũng thêm, trùng
  tên (không phân biệt hoa thường) báo "Kỹ năng này đã có trong danh sách."; kỹ năng vừa thêm có nút chữ đỏ "Xóa"),
  một dòng 12px Chì "Kinh nghiệm và học vấn chỉ chọn in hay không; muốn sửa nội dung, vào trang Kết quả phân tích CV.",
  rồi "Kinh nghiệm làm việc" và "Học vấn" (mỗi mục một ô tích: tên đậm 500 + dòng phụ 12px Chì "công ty · thời gian";
  không sửa nội dung). Mặc định mọi ô lấy đúng hồ sơ, mọi mục được tích. Đổi mẫu giữ nguyên chỉnh sửa, 3 mẫu dùng
  chung một bộ dữ liệu (hồ sơ gốc + chỉnh sửa, đưa qua `buildCVData` như cũ).
- Chân hộp: bên trái một dòng 12px Chì "Thay đổi chỉ dùng cho lần xuất này. Vào Hồ sơ hoặc Kết quả phân tích CV để
  sửa lâu dài." (hai link Xanh mực; thay dòng "Nội dung CV lấy từ..." của T35k), bên phải "Đóng" + "In / Lưu PDF".
- Đóng hộp (nút Đóng, Esc, bấm ra ngoài, hoặc bấm link ở chân hộp) khi đang có thay đổi: hộp xác nhận "Bỏ các thay
  đổi cho bản in?" (nút "Tiếp tục chỉnh sửa" + nút danger "Bỏ thay đổi"; link thì bỏ xong mới chuyển trang). Không có
  thay đổi (kể cả sửa rồi gõ lại như cũ) thì đóng luôn. Esc khi hộp xác nhận đang mở chỉ đóng hộp xác nhận.
- Dưới 900px: xếp dọc (mẫu, chỉnh sửa, xem trước); thẻ mẫu một cột cao tối thiểu 44px; xem trước thu gọn, nút viền
  Xanh mực cao 44px "Mở xem trước" / "Thu gọn xem trước" (`aria-expanded`, `aria-controls`). Khung xem trước nhận
  focus bằng Tab (`role="region"`) để cuộn bằng phím; nội dung bên trong `aria-hidden` (đã đọc qua các ô bên trái).
- Cả 3 mẫu (T35l): kỹ năng không còn mỗi kỹ năng một dòng (Cổ điển một dòng ngăn dấu phẩy; Hiện đại thẻ viền Viền
  đậm không nền, 12px; Chuyên nghiệp thẻ nền Xanh nhạt chữ `--color-primary-soft-text` 12px đậm 500). Khoảng cách gọn
  lại: giữa các mục 16px (trước 24px), tiêu đề mục cách nội dung 8px, giữa hai mục kinh nghiệm / học vấn 8px. Tiêu đề
  mục `break-after: avoid`, mỗi mục kinh nghiệm / học vấn `break-inside: avoid`. Hồ sơ cỡ trung bình (12-18 kỹ năng,
  2-3 kinh nghiệm, 1-2 học vấn) gọn một trang A4; nhiều hơn thì sang trang 2 có nội dung thật. Đã kiểm bằng PDF thật
  (T35l phần B): hồ sơ nhiều dữ liệu 30 kỹ năng, 5 kinh nghiệm x 5 gạch đầu dòng, 3 học vấn, mục tiêu 1000 ký tự ra
  đúng 2 trang ở cả 3 mẫu.
- Liên kết GitHub / LinkedIn trên cả 3 mẫu (T35m): trong khối liên hệ, thứ tự Email, Số điện thoại, GitHub, LinkedIn,
  Địa chỉ (Chuyên nghiệp: Số điện thoại, Email, GitHub, LinkedIn, Địa chỉ). In ra giấy là chữ dạng gọn
  (github.com/tentaikhoan), cùng màu / không gạch chân như các dòng liên hệ khác; vẫn là thẻ `<a>` với địa chỉ đầy đủ
  nên bản PDF bấm được. Trống hoặc không phải http(s) thì ẩn cả dòng. Hồ sơ cỡ trung bình có đủ hai dòng vẫn một trang
  ở cả 3 mẫu (đã kiểm bằng PDF thật). Cột trái mẫu Chuyên nghiệp hẹp nên liên kết dài tự xuống dòng.
- Cổ điển, Hiện đại: mục "Mục tiêu nghề nghiệp" ngay dưới phần họ tên / tiêu đề hồ sơ (Cổ điển: mục đầu tiên sau
  phần đầu; Hiện đại: khối ngang cả trang trên hai cột), giữ xuống dòng, trống thì ẩn cả mục. Hiện đại từ T35l: hai
  cột tỉ lệ 1:2 (trước 2:3), cách nhau 16px; học vấn "bằng cấp, ngành, thời gian" chung một dòng.
- Chuyên nghiệp (`CVTemplateProfessional`): A4 dọc, hai cột, giãn dòng `--cv-leading` 20px. Cột trái `--cv-side-width`
  32% nền Mực đen, chữ
  `--color-on-ink`, CHỈ có (T35l): ảnh tròn `--cv-avatar-size` 32mm viền trắng 2px (chưa có ảnh: vòng tròn Xanh mực
  chữ trắng 36px), họ tên 24px đậm 600 căn giữa, tiêu đề hồ sơ chữ `--color-on-ink-muted`, mục "Liên hệ" (Số điện
  thoại, Email, GitHub, LinkedIn, Địa chỉ, mỗi dòng một icon SVG của `FooterIcons` nét `--color-on-ink-muted`;
  GitHub là dấu mã nguồn `</>` (`CodeIcon`), LinkedIn là thẻ hồ sơ (`ProfileCardIcon`), KHÔNG logo thương hiệu;
  trường trống thì ẩn dòng). Tiêu đề mục cột trái 16px đậm 600, gạch dưới 1px `--color-on-ink-line`. Cột phải nền Giấy theo thứ tự "Mục
  tiêu nghề nghiệp" (đoạn văn 14px, giãn dòng 21px, giữ xuống dòng) -> "Kỹ năng" (thẻ nằm ngang tự xuống dòng, KHÔNG
  thanh mức độ / phần trăm / sao) -> "Kinh nghiệm làm việc" -> "Học vấn"; tiêu đề 18px Xanh mực gạch dưới 3px; mỗi
  mục: tên (đậm) bên trái, khoảng thời gian 12px Chì căn phải, dòng phụ Chì, mô tả kinh nghiệm thành gạch đầu dòng
  (mỗi dòng của mô tả một ý). Mục rỗng ẩn cả tiêu đề.
- In mẫu Chuyên nghiệp:
  - Trang in tên riêng `@page cv-pro { size: A4; margin: 0 }` (`.cv { page: cv-pro }`) để nền tối chạm mép giấy; hai
    mẫu cũ giữ `@page` lề 15mm. Rule `cv-pro` đặt trong CVExportModal.module.css NGAY SAU `@page` chung: Chromium bỏ
    qua `@page` có tên nếu rule đó đứng trước `@page` chung trong thứ tự tài liệu (đã kiểm bằng PDF thật).
  - Nền cột trái là lớp riêng `sideBg`: trên màn hình `position: absolute` phủ hết chiều cao CV; khi in
    `position: fixed` nên Chrome vẽ lại trên mọi trang (CV sang trang 2 vẫn có cột tối từ mép trên tới mép dưới).
  - `print-color-adjust: exact` (kèm `-webkit-`) trên CV và lớp nền: hộp thoại in không tick "Hình nền" vẫn in nền tối.
  - Khoảng trống trên / dưới mỗi trang (`--cv-page-space` 10mm từ T35l) là `thead` / `tfoot` của bảng khung
    (`role="presentation"`), Chrome lặp lại ở mỗi trang. Độ rộng cột khai báo ở `colgroup` (bảng `table-layout:
    fixed` lấy độ rộng từ hàng đầu, mà hàng đầu là ô gộp 2 cột).
  - `break-inside: avoid` cho từng mục học vấn / kinh nghiệm; tiêu đề mục `break-after: avoid`.
  - Ảnh nhúng dạng data URI (`GET /candidates/me` trả sẵn), font tự host nên tiếng Việt đủ dấu.
  - Khung xem trước của mẫu này không thêm lề 15mm (`bleed`).
  - Không sinh trang cuối chỉ có nền: `min-height` một trang A4 chỉ áp trên màn hình, khi in `min-height: 0`; đã kiểm
    bằng PDF khi bật dần 0 -> 8 mục kinh nghiệm ở cả 3 mẫu (mọi trang đều có chữ).

### Trang công khai và trang ứng viên: nới quy tắc trang trí (W6)

**Trang công khai được dùng bo góc 12px, 2 cấp đổ bóng và icon chức năng; khu HR/Admin giữ nguyên quy tắc T27 không
bóng, không icon.**

- Phạm vi: chỉ trong `SiteLayout` (khách, ứng viên). Phần tử gốc của SiteLayout có `data-layout="site"`; mọi quy
  tắc dưới đây viết dạng `:global([data-layout='site']) .x` nên Panel, thẻ tin, ô tìm dùng chung ở MainLayout (khu
  Tài khoản HR / Admin, HR / Admin xem "/") không đổi.
- Vẫn giữ: không gradient nhiều màu (ngoại lệ đã duyệt: Logo / favicon, vạch nhấn con trượt menu viên nang), không emoji, không mascot, không băng chuyền ảnh, mọi màu lấy từ variables.css,
  mọi cặp màu đạt WCAG AA.
- Bo góc: thẻ tin và `Panel` 12px (`--radius-lg`).
- Đổ bóng, 2 biến duy nhất (không đặt bóng rời trong từng file): `--shadow-1` (bóng nghỉ, `0 1px 2px` + `0 1px 3px`
  Mực đen 6% / 4%) cho thẻ tin và Panel; `--shadow-2` (rê chuột) cho thẻ tin, kèm viền Xanh mực và nền Xanh nhạt
  (W4). Không dịch chuyển thẻ.
- Icon chức năng: SVG viết tay ngay trong component, 16px, `stroke="currentColor"`, `aria-hidden`. Chỉ 4 chỗ: địa
  điểm, mức lương, thời gian đăng ở hàng cuối thẻ tin, kính lúp trong ô tìm của khối mở đầu. Không thêm icon ở chỗ
  nào khác. Ngoài SiteLayout các icon này ẩn (`display: none`).
- Khối mở đầu trang chủ: "N vị trí đang tuyển" thành huy hiệu dạng viên thuốc phía trên tên công ty (`--radius-pill`,
  nền `--color-on-primary-fill` trắng 10%, viền `--color-on-primary-line` trắng 35%, chữ trắng 14px đậm 600:
  **4.72:1**; nền trắng 15% chỉ 4.29:1 nên không dùng); bỏ dòng 21px dưới tên công ty. Họa tiết nền: 3 hình tròn
  `--color-hero-pattern` (Xanh mực đậm 7%) dồn bên phải, không chồng nhau, chỉ ở khối tràn bề ngang của SiteLayout.
  Họa tiết chỉ làm nền tối hơn: chữ trắng 5.69:1 (5.84:1 trên hình tròn), chữ Xanh nhạt 4.99:1 (5.12:1).
- Tiêu đề "Vị trí đang tuyển (N)": số trong ngoặc chữ Chì, không đậm, là tổng tin đang mở.
- Dải số liệu dưới khối mở đầu (số vị trí, số địa điểm, tin trong 7 ngày): KHÔNG làm. `GET /jobs` chỉ trả tổng số
  tin và danh sách phân trang (tối đa 50 tin / lần), không có số địa điểm hay số tin 7 ngày; tính phía client phải
  tải toàn bộ tin bằng thêm truy vấn, trái điều kiện của task.

### Trang của ứng viên: quy tắc chung (T35f)

- Đầu trang `PageHeader`: h1 serif + một câu mô tả màu Chì, nút phụ (nếu có) bên phải.
- Nội dung trong tờ Giấy viền mảnh (`Panel`; Hồ sơ, Đổi mật khẩu rộng bằng form), mỗi mục một khối, cách `--space-5`.
- Trạng thái rỗng: một câu + một hành động chính ("Bạn chưa ứng tuyển vị trí nào." + "Xem việc làm";
  "Bạn chưa có CV nào." + "Tải CV lên"; lọc ra rỗng: "Không có đơn nào ở trạng thái này." + "Xem tất cả đơn").

### Kết quả phân tích CV và Chi tiết đối chiếu: phần giải thích (T35g)

- Kết quả phân tích: khung `details` "Cách hệ thống đọc CV của bạn" (tờ Giấy, tiêu đề đậm 600, cao tối
  thiểu 40px / 44px dưới 900px), mở sẵn ở lần đầu vào trang (đánh dấu đã xem bằng localStorage, lỗi thì coi như lần
  đầu), các lần sau thu gọn. 4 bước đánh số (là trình tự thật): Lấy chữ từ file / Nhận diện kỹ năng (từ điển, thêm AI
  ở chế độ Hybrid) / Chuẩn hóa / Bạn kiểm tra và xác nhận; một dòng chế độ (vừa phân tích xong thì theo `mode` trang CV
  của tôi chuyển sang qua state của router, mở lại trang về sau thì suy ra từ nguồn dữ liệu đang có và nói rõ là suy ra).
  T35j bỏ câu "Kết quả chỉ hỗ trợ đối chiếu..." và khối nhắc 2 câu + chú thích nguồn; chỉ còn một dòng nhắc nền Xanh
  nhạt "Dữ liệu được đọc tự động từ CV. Kiểm tra từng mục rồi bấm "Xác nhận" hoặc "Sửa"."
- Kỹ năng (T35j): bảng gọn Kỹ năng | Nguồn | Trạng thái | Thao tác, dòng thấp (đệm dọc 8px), nhóm "Chưa xác nhận (n)"
  trước "Đã xác nhận (n)" (tiêu đề nhóm 14px đậm 600 Chì). Bằng chứng trong CV thu gọn mặc định (`details`), ẩn hẳn khi
  trùng nguyên văn tên mục. Nút "Xác nhận tất cả" cạnh "Thêm thủ công" (chỉ khi còn kỹ năng chưa xác nhận): hộp xác nhận,
  gọi lần lượt API cập nhật đã có, báo "Đã xác nhận n kỹ năng." hoặc "Đã xác nhận x/n kỹ năng. ... chưa xác nhận được".
  Dưới 900px bảng thành thẻ xếp dọc: tên + bằng chứng, dòng "Nguồn [Badge]  Trạng thái [Badge]" có nhãn nhỏ, thao tác cuối.
- Mỗi mục có Badge nguồn bằng chữ tiếng Việt (`PROFILE_SOURCE_LABEL`: Từ điển / AI / Tự nhập, xám xanh) và Badge
  trạng thái "Đã xác nhận" (xanh lá) / "Chưa xác nhận" (vàng).
- Chi tiết đối chiếu (T35j): đầu trang là khối "Kết quả đối chiếu" (tờ Giấy; W4: rộng bằng hai bảng đối chiếu bên
  dưới để mép thẳng hàng, trước giới hạn `--form-max`): `CoverageBar` + đếm
  theo trạng thái "n có bằng chứng · n chưa chắc chắn · n không tìm thấy" (ô vuông 8px cùng tông chữ của Badge).
  Không có khối chú thích riêng: Badge trạng thái trong bảng là `MatchStatusBadge` (một câu chú thích mỗi trạng thái;
  quy tắc đầy đủ ở `docs/cach-phan-tich-va-doi-chieu.md` mục 8.4). Rê chuột: thuộc tính `title`. Bấm (cảm ứng / bàn
  phím, Badge nằm trong nút trong suốt, con trỏ `help`, viền focus 2px): câu hiện ngay dưới Badge trong ô, 12px chữ
  trắng nền Mực đen, bo 4px, rộng tối đa ~200px; bấm ra ngoài hoặc Esc thì ẩn. Hiện trong ô chứ không nổi vì khung bảng
  có `overflow-x: auto`. Nút trỏ `aria-describedby` tới câu (luôn có trong DOM, ẩn kiểu srOnly khi đóng). Dưới 900px
  nút cao tối thiểu 44px. Hộp đối chiếu phía HR (`CandidateMatrixModal`) dùng cùng bảng nên có cùng chú thích. Dòng "Không tìm thấy" có link nhỏ "Cập nhật hồ sơ" tới `/candidate/cvs/parsed`. Mô tả công
  việc thu gọn, mở ra trình bày bằng `JobDescription` (tách phần, gạch đầu dòng). Không có note của API.
- Tiêu đề tab trình duyệt (`useDocumentTitle`): "<tên trang> | <VITE_APP_NAME>" ở trang chủ, chi tiết tin (tên tin),
  chi tiết đối chiếu, các trang ứng viên, trang công khai và trang đăng nhập / đăng ký. Rời trang thì về tên hệ thống,
  nên trang HR / Admin (chưa đặt tiêu đề riêng) chỉ hiện tên hệ thống; từ T35i các trang trong khu Tài khoản của
  HR / Admin (Hồ sơ, Thông tin công ty, Đổi mật khẩu) có tiêu đề riêng.

### Footer của SiteLayout (`SiteFooter`, T35e)

- Chỉ có ở SiteLayout (khách, ứng viên); HR / Admin dùng MainLayout nên không có footer.
- Nền Giấy, viền trên Viền, không đổ bóng. Rộng và lề bằng thanh header.
- Máy tính 2 cột. Trái: Logo; tên công ty viết hoa (`text-transform`, 14px đậm 600, Mực đen); địa chỉ, điện thoại
  (`tel:` bỏ khoảng trắng), email (`mailto:`) mỗi dòng có icon 16px; website công ty (tab mới); "Theo dõi chúng tôi"
  + link chữ Facebook / YouTube (tab mới, `rel="noopener noreferrer"`). Phải: `<nav aria-label="Liên kết chân trang">`
  căn phải, chữ 14px đậm 600, mỗi link một dòng: Việc làm, Giới thiệu, Liên hệ + "Đăng ký ứng tuyển" (khách)
  hoặc "CV của tôi" (ứng viên).
- Thanh dưới, ngăn bằng đường kẻ Viền: "© năm TÊN CÔNG TY | CHÍNH SÁCH BẢO MẬT | ĐIỀU KHOẢN SỬ DỤNG",
  chữ 12px viết hoa màu Chì, dấu "|" màu Viền đậm (chỉ trang trí, `aria-hidden`). Link cao tối thiểu 24px.
- Chữ Mực đen / Chì; link hover Xanh mực + gạch chân.
- Dữ liệu: `GET /company/public` (dùng chung kết quả với trang Giới thiệu, giữ trong bộ nhớ phiên ở company.api.js)
  và biến `VITE_CONTACT_*`, `VITE_FACEBOOK_URL`, `VITE_YOUTUBE_URL`. API lỗi thì dùng `VITE_APP_NAME` thay tên công ty,
  vẫn hiện Logo, link, thanh dưới. Trường / biến trống thì ẩn dòng đó; Facebook và YouTube cùng trống thì ẩn cả dòng.
- Dưới 900px: 2 cột xếp dọc, cột link căn trái; thanh dưới mỗi mục một dòng, bỏ dấu "|".
- Không bản đồ, không iframe, không logo mạng xã hội.

### Trang văn bản: Chính sách bảo mật `/privacy`, Điều khoản sử dụng `/terms` (T35e)

- Công khai, theo quy tắc layout như `/about`. Rộng tối đa `--form-max`, phân mục bằng h2 + đoạn văn / danh sách,
  không card. Cuối trang "Cập nhật lần cuối: dd/mm/yyyy" (hằng số trong code, đường kẻ Viền phía trên).

### Trang Đổi mật khẩu (T35e)

- `/candidate/change-password`, `/recruiter/change-password`, `/admin/change-password`, mỗi route chỉ cho đúng role,
  trong khu Tài khoản của role. Từ T35i cả 3 role cùng một kiểu: `PageHeader` "Đổi mật khẩu" + câu mô tả, `Panel` rộng
  bằng form chứa `ChangePasswordForm` (Hiện / Ẩn, danh sách điều kiện). Trang Hồ sơ của cả 3 role không có form mật khẩu.

### Menu theo role

| Role | Mục menu → đường dẫn |
|---|---|
| Khách, ứng viên (menu ngang, T35d) | Việc làm `/`, Giới thiệu `/about`, Liên hệ `/contact`. Ứng viên thêm AccountMenu: Hồ sơ `/candidate/profile`, CV của tôi `/candidate/cvs`, Đơn ứng tuyển `/candidate/applications`, Đổi mật khẩu `/candidate/change-password` (T35e), Đăng xuất |
| Nhà tuyển dụng (T35i) | Tổng quan `/recruiter/dashboard` (T35c), Tin tuyển dụng `/recruiter/jobs`, Ứng viên gợi ý `/recruiter/recommended-candidates` (T34), Đơn ứng tuyển `/recruiter/applications`, Tài khoản `/recruiter/profile` (sáng cả ở `/recruiter/company`, `/recruiter/change-password`) |
| Quản trị viên (T35i) | Tổng quan `/admin/dashboard` (T35c), Tài khoản người dùng `/admin/users` (sáng cả ở `/admin/recruiters/new`), Phân quyền `/admin/roles`, Tài khoản `/admin/profile` (sáng cả ở `/admin/change-password`) |

- Mục "Việc làm" trỏ về `/`. Không có `/candidate/jobs`.
  `/`, `/jobs/:id`, `/about`, `/contact`, `/privacy`, `/terms` dùng `SiteLayout` cho khách và ứng viên, `MainLayout`
  cho nhà tuyển dụng và quản trị viên (giao diện HR / Admin giữ nguyên như trước T35d, chỉ thêm Logo và mục Đổi mật khẩu).
- Từ T35d "Việc làm gợi ý" không còn là mục menu mà là tab "Gợi ý theo CV của bạn" trong trang Việc làm
  (`/?view=recommended`). `/candidate/recommended-jobs` chuyển thẳng tới tab này; chi tiết đối chiếu giữ
  `/candidate/recommended-jobs/:jobId`, nút quay lại về `/?view=recommended`.
- Trang chỉnh yêu cầu của tin `/recruiter/jobs/:id/requirements` (T34) mở từ trang sửa tin, không có mục menu riêng;
  nằm dưới `/recruiter/jobs` nên mục "Tin tuyển dụng" vẫn sáng.
- Trang chính của role (đăng nhập xong vào đây): `/candidate` → `/`, `/recruiter` → `/recruiter/dashboard`,
  `/admin` → `/admin/dashboard` (T35c). Không còn trang tạm "Chức năng đang được xây dựng".
- Trạng thái tài khoản (T35) dùng Badge: Đang hoạt động (`ACTIVE`, xanh lá), Đã khóa (`LOCKED`, đỏ).
- Sidebar (T35i) tự tính mục đang sáng (đúng đường dẫn hoặc trang con, cộng danh sách `matches` của mục) và gắn
  `aria-current="page"` như NavLink, để một mục sáng ở nhiều đường dẫn. Trang "Tạo tài khoản nhà tuyển dụng" không
  còn mục riêng: mở bằng nút trên trang "Tài khoản người dùng" (h1 đổi theo tên mục), có link "Quay lại danh sách tài
  khoản" (14px đậm 500 Xanh mực, cao 44px dưới 900px) trên tiêu đề.
- Đơn ứng tuyển của nhà tuyển dụng (T35i): ô chọn tin có lựa chọn đầu "Tất cả tin của tôi", là mặc định khi URL không
  có `?jobId` (chọn lại thì bỏ `?jobId`; `jobId` không phải tin của mình cũng về lựa chọn này). Chế độ này gộp đơn của
  mọi tin mình đăng (cả tin đã đóng, `GET /applications/mine`, mới nộp trước, phân trang phía server 9 dòng) và có thêm
  cột "Tin tuyển dụng" sau cột Ứng viên: tên tin là link tới trang sửa tin, tin đã đóng có dòng 12px Chì "Đã đóng".
  Chọn một tin thì ẩn cột này, như trước (coverage giảm dần, phân trang phía client).

### Trang đăng nhập, đăng ký (làm lại theo bản mẫu của chủ dự án)

Dùng chung `pages/auth/AuthLayout.jsx` cho Đăng nhập, Đăng ký, Quên mật khẩu, Đặt lại mật khẩu. Trang 403 / 404 vẫn là
thẻ ở giữa.

```
nền Nền + quầng xanh rất nhạt (--color-hero-glow-*, như khối mở đầu trang chủ)
┌──────────────────────────────────────┬──────────────────────────────┐
│ [D] DMatch  [DTSOFTWARE]             │ ┌──────────────────────────┐ │
│                                      │ │ Đăng nhập │ Đăng ký ứng viên│
│ Cổng tuyển dụng DTSOFTWARE           │ │ ───────── (gạch 2px)     │ │
│ serif 48px, Mực đen                  │ │ Email                    │ │
│ một đoạn giới thiệu 18px, Chì        │ │ [Nhập email của bạn    ] │ │
│ [icon] Tải CV một lần, ...           │ │ Mật khẩu   Quên mật khẩu?│ │
│ [icon] Xem yêu cầu nào ...           │ │ [                  Hiện] │ │
│ [icon] Theo dõi trạng thái đơn ...   │ │ [      Đăng nhập       ] │ │
│                                      │ │   Chưa có tài khoản? ... │ │
│                                      │ └──────────────────────────┘ │
└──────────────────────────────────────┴──────────────────────────────┘
```

- Cột trái: Logo + ô tên công ty (`companyDisplayName` của `GET /company/public`, viền Viền đậm), dòng chữ lớn
  "Cổng tuyển dụng <tên công ty>" (Source Serif 48px, là `<p>`, không phải h1), một đoạn giới thiệu, 3 điều ứng viên
  làm được, mỗi dòng một icon.
- **3 icon ở cột trái (ngoại lệ đã duyệt)**: hồ sơ, danh sách có dấu tích, cặp tài liệu. SVG viết tay 20px, nét
  `currentColor` Xanh mực trong ô 36px nền Xanh nhạt (4.99:1), `aria-hidden` vì chữ đi kèm đã đủ nghĩa. Không thư
  viện icon, không thêm icon ở chỗ khác của trang.
- Khung form bên phải: Giấy, viền Viền, bo `--radius-lg`, bóng `--shadow-2`, rộng tối đa `--auth-panel-max` (480px).
- Tab "Đăng nhập | Đăng ký ứng viên" chỉ ở 2 trang này: là 2 link (2 trang riêng), `aria-current="page"` ở trang đang
  mở; tab đang mở chữ Mực đen đậm + gạch dưới 2px Xanh mực, tab còn lại chữ Chì (6.44:1). Đổi tab chuyển tiếp trang
  cần quay lại (`state.from`). h1 của 2 trang chỉ cho trình đọc màn hình vì tab đã nói tên trang; Quên / Đặt lại mật
  khẩu không có tab, giữ h1 hiện.
- Ô mật khẩu (`pages/auth/PasswordInput.jsx`) có nút chữ "Hiện" / "Ẩn" bên phải trong ô (Xanh mực, `aria-pressed`),
  cùng cách với `ChangePasswordForm`, không dùng icon con mắt.
- Nút chính rộng hết khung. Dòng "Đã có tài khoản? Đăng nhập" / "Chưa có tài khoản? Đăng ký ứng viên" canh phải.
- Nội dung canh từ trên xuống (đệm trên `max(48px, 12vh)`), không canh giữa theo chiều dọc: khung Đăng ký cao hơn
  Đăng nhập, canh giữa thì đổi tab cả trang nhảy lên xuống.
- Dưới 1100px chữ lớn về 36px. Dưới 900px xếp dọc, cột trái chỉ giữ Logo + dòng chữ lớn (24px), ẩn đoạn giới thiệu và
  3 dòng icon để form hiện ngay.
- Câu chữ: không "nội bộ" (ứng viên là người ngoài công ty), không hứa "chính xác / bảo mật tuyệt đối", không câu "tài
  khoản nhà tuyển dụng do quản trị viên cấp" (đã bỏ ở W2).

## 7. Bảng (`Table`)

- Khung viền `--color-border`, bo `--radius-md`; bảng rộng thì cuộn ngang trong khung, không cuộn cả trang.
- Hàng tiêu đề: nền `--color-bg`, chữ 14px đậm 600, viết thường.
- Hàng dữ liệu: 14px, cao tối thiểu 44px, chỉ kẻ ngang, không tô sọc.
- Cột số căn phải, dùng chữ số đều (`tabular-nums`); cột thao tác căn phải, nút cỡ nhỏ.
- Rỗng: một hàng gộp mọi cột, chữ Chì căn giữa "Chưa có dữ liệu".
- Cột chữ chính (tên vị trí, tiêu đề tin, email, tên file, yêu cầu; họ tên ứng viên ở trang Đơn của HR từ T35g, khi cột CV
  có thêm ghi chú đơn cũ) đặt độ rộng tối thiểu
  `calc(var(--sidebar-width) * 0.85)` trên khung nội dung của ô (thẻ khối, không đặt lên thẻ `<a>`):
  nội dung có `overflow-wrap: anywhere` làm bảng tự thu cột còn vài chữ cái, màn hình 375px sẽ bẻ chữ thành
  từng mẩu. Có độ rộng tối thiểu thì bảng cuộn ngang trong khung thay vì bẻ chữ (T35, sửa đủ ở T35c).

## 8. Form (`Input`, `Select`, `Textarea`)

- Nhãn trên ô, 14px đậm 600; ô cao 40px, chữ 16px, viền `--color-border-strong`, bo 4px.
- Gợi ý dưới ô: 12px Chì. Lỗi: 12px Đỏ, viền đỏ, `aria-invalid`, gắn bằng `aria-describedby`.
- Bắt buộc: dấu `*` màu Đỏ sau nhãn.
- Một cột; hai cột chỉ cho cặp trường ngắn (ngày bắt đầu / kết thúc) từ 768px.
- Nút hành động ở cuối form, căn trái theo cột ô nhập, nút chính đứng trước.

## 9. Nút và trạng thái (`Button`)

| Kiểu | Thường | Hover |
|---|---|---|
| `primary` | Nền Xanh mực, chữ trắng | Xanh mực đậm |
| `secondary` | Nền Giấy, viền Viền đậm, chữ Mực đen | Nền `--color-hover` |
| `danger` | Nền Đỏ, chữ trắng (xóa, khóa) | `--color-danger-hover` |
| `ghost` | Chỉ chữ Xanh mực, không viền (thao tác phụ trong bảng) | Gạch chân |

- Cỡ: `md` cao 40px, `sm` cao 32px (dùng trong bảng).
- Focus (chỉ khi dùng bàn phím, `:focus-visible`): viền ngoài 2px Xanh mực, cách 2px —
  giống nhau cho mọi thành phần bấm được.
- Disabled: nền `--color-disabled-bg`, chữ `--color-disabled-text`, con trỏ not-allowed;
  không dùng opacity.
- Đang xử lý: nút bị khóa và đổi chữ ("Đang lưu...").
- Chuyển màu khi hover 120ms; thành phần thêm từ T35f (thẻ tin, tab, nút Tìm, link dạng nút) dùng 150ms
  (`--duration-base`). Có `prefers-reduced-motion` thì tắt chuyển động (vòng xoay Loading, hiệu ứng mở modal,
  nhịp của khung xương).

## 10. Các component khác

- `Modal`: rộng tối đa 520px, bo 8px, có bóng. Đóng bằng Esc, nút "Đóng" hoặc bấm ra lớp phủ.
  Nút hành động ở chân modal căn phải (khác form trên trang, vốn căn trái).
- `Loading`: vòng xoay CSS kèm chữ "Đang tải...". Danh sách thẻ tin dùng khung xương thay cho Loading (T35f).
- `Modal` (T35f): thêm prop tùy chọn `closeButtonClassName` cho nút "Đóng" ở đầu modal (hộp ứng tuyển dùng để nút
  cao 44px trên điện thoại); không truyền thì như cũ.
- `CvViewButton` (T35f): thêm prop `variant` (mặc định ghost như trong bảng; thẻ CV dùng secondary).
- `ChangePasswordForm` (T35g; T35i bỏ prop `enhanced`): một kiểu duy nhất cho 3 role (Hiện / Ẩn, danh sách điều kiện,
  khối thành công).
- `AccountLayout` (T35g, components/layout): khung khu Tài khoản; từ T35i nhận menu và thẻ tóm tắt qua prop, dùng cho
  cả 3 role qua `AccountAreas.jsx` (xem mục 6).
- `PageHeader`, `Panel` (T35f): từ T35i dùng thêm trong khu Tài khoản của nhà tuyển dụng và quản trị viên.
- `Pagination`: "Trước", số trang, "Sau"; trang hiện tại nền Xanh nhạt; ẩn khi chỉ có 1 trang.
- `Badge`: 12px đậm 600, bo 4px, có viền; màu theo prop `status` (mục 2).
- `StatCard` (T35c, `components/dashboard/`): ô chỉ có viền, nhãn 14px Chì, con số `--text-xl` đậm 600 chữ số đều,
  dòng phụ 12px. Chưa có dữ liệu để tính thì hiện "Chưa có dữ liệu" thay cho con số.
- `BarChart` (T35c): cột dọc vẽ bằng div + CSS module, không thư viện biểu đồ. Một chuỗi số liệu nên một màu
  (Xanh mực, hover Xanh mực đậm), không thang đỏ - xanh. Thanh rộng tối đa 24px, bo 4px đầu trên, vuông ở đáy,
  khe 2px giữa các thanh. Trục dọc 3 vạch (0, giữa, đỉnh), đường đáy Viền đậm, đường kẻ Viền; có nhãn trục.
  Rê chuột lên cả cột hiện chú thích nền Mực đen chữ trắng. Từ 12 cột trở xuống ghi số trên đỉnh cột.
  Có bảng số liệu ẩn cho trình đọc màn hình. Tổng bằng 0 thì hiện "Chưa có dữ liệu". Vùng vẽ cao `--space-8` × 3.
- `NotificationBell` (T35b, chỉ ứng viên và nhà tuyển dụng): nút chuông 32px trên Header, cạnh email.
  Chuông vẽ bằng SVG nét `currentColor` ngay trong code (không thư viện icon). Ngoài chuông, icon chức năng chỉ có
  3 icon của footer (T35e, xem dưới).
  Số chưa đọc: ô Đỏ (`--color-danger-text`) chữ trắng 12px, bo 4px, trên 9 hiện "9+", bằng 0 thì ẩn.
  Dropdown rộng `--popover-width` 360px, lớp `--z-dropdown`, chỉ có viền Viền đậm, không đổ bóng (bóng chỉ dành cho modal);
  dưới 900px bám theo màn hình ngay dưới Header. Thông báo chưa đọc: nền Xanh nhạt + chữ đậm.
  Đóng bằng bấm ra ngoài hoặc Esc. Từ T35d chuông của ứng viên nằm trên SiteLayout, logic giữ nguyên.
- `AccountMenu` (T35d, `components/layout/`, chỉ ứng viên): nút cao 32px gồm ô tròn 24px chữ cái đầu của tên
  (nền Xanh nhạt, chữ `#0A4FA0`, 12px đậm 600; ô tròn là ngoại lệ duy nhất của quy tắc "không bo tròn"),
  tên rút gọn (chữ cuối của họ tên, vd "Nguyễn Thị Ánh" → "Ánh"; chưa có họ tên thì lấy phần trước @ của email;
  dài thì cắt "...") và dấu ▾ vẽ bằng tam giác viền CSS. Không ảnh đại diện, không thư viện icon.
  Họ tên lấy từ `GET /candidates/me` (phiên đăng nhập chỉ có id, email, role) và giữ ở AuthContext (`profileName`):
  trang Hồ sơ lưu xong cập nhật ngay, nút đổi tên không cần tải lại.
  Panel rộng `--sidebar-width`, nền Giấy, viền Viền (`#DDE4EE`), bo 8px, không đổ bóng; phần đầu họ tên (14px đậm)
  + email (12px Chì), dưới là Hồ sơ, CV của tôi, Đơn ứng tuyển, Đổi mật khẩu, đường kẻ, Đăng xuất. Trang đang mở có nền Xanh nhạt
  như Sidebar. `aria-haspopup="menu"`, `aria-expanded`; danh sách `role="menu"`, mục `role="menuitem"`.
  Đi bằng Tab hoặc mũi tên lên / xuống (Home / End); mũi tên xuống trên nút thì mở và vào mục đầu.
  Đóng khi bấm ra ngoài, Esc (trả focus về nút), Tab ra khỏi menu hoặc đổi route.
- Tab trong trang (T35d, trang Việc làm của ứng viên): chữ 14px đậm 500 trên một đường kẻ Viền, không dạng nút,
  không khung. Tab khác màu Chì; tab đang chọn chữ Mực đen + gạch chân 2px Xanh mực đè lên đường kẻ (giống menu chính).
  `role="tablist"` / `"tab"` / `"tabpanel"`, `aria-selected`; chỉ tab đang chọn nằm trong thứ tự Tab, mũi tên trái / phải,
  Home / End để chuyển. Tab đang chọn lưu trên URL. Số trong ngoặc chỉ hiện khi đã có dữ liệu thật
  (không "(0)" giả, không vòng xoay trong tab). Màn hình hẹp thì cả cụm tab xuống dòng, chữ trong tab không bẻ.
- Card gợi ý việc làm (tab Gợi ý): cả card bấm được (link "Xem chi tiết đối chiếu" phủ kín card bằng `::after`,
  tên tin nằm ẩn trong link cho trình đọc màn hình). Từ T35f cùng kiểu với thẻ tin của tab Tất cả (T35j: tiêu đề font
  giao diện đậm), rê chuột viền Xanh mực, Badge "Đã ứng tuyển" ở chân thẻ, coverage qua `CoverageBar` (không note).
  T35j: một câu phụ "Tin đang tuyển, xếp theo tỉ lệ yêu cầu có bằng chứng trong hồ sơ của bạn." trên danh sách; tin có
  0 yêu cầu có bằng chứng tách xuống nhóm cuối `details` "Chưa có bằng chứng trong hồ sơ (n)" (thu gọn, chỉ ở trang cuối
  của danh sách chính); số trên tab chỉ đếm tin có ít nhất 1 yêu cầu có bằng chứng.
- `RequirementEvidenceMatrix` (T35j, dùng chung ứng viên / HR): chia nhóm theo loại Bắt buộc / Ưu tiên / Không bắt
  buộc (h3 16px đậm 600 + số dòng), mỗi nhóm một `Table`; bỏ Badge loại ở từng dòng và dòng tổng dưới bảng. Tiêu đề dòng
  là tên tiêu chí (`normalizedName`, đậm 600), câu gốc trong mô tả công việc là chữ 12px Chì bên dưới (ẩn nếu trùng).
  Prop `notFoundLink` (chỉ trang ứng viên); prop `note` chỉ phía HR truyền vào.
- `SkillTags` (T35j, components/job): hàng nhãn kỹ năng của tin, prop `max` gộp phần còn lại thành "+n".
- `JobDescription` (T35j, components/job): nội dung JD tách phần; prop `headingLevel`, `wide`.
- `Logo` (T35e, `components/layout/`): ô vuông `--logo-mark-size` 28px nền Xanh mực, chữ cái đầu của `VITE_APP_NAME`
  màu trắng (5.69:1), font tiêu đề, bo `--radius-sm`; bên cạnh là tên hệ thống font tiêu đề 18px đậm 600, Mực đen.
  Cả khối là link: khách / ứng viên về `/`, HR về `/recruiter/dashboard`, Admin về `/admin/dashboard`;
  `aria-label="<tên> - Trang chủ"`, ô chữ `aria-hidden`. Không nền, không viền; hover chỉ đổi tên sang Xanh mực.
  Dưới 768px chỉ còn ô chữ (tên vẫn trong `aria-label`); tên dài thì cắt "...". Dùng ở SiteLayout, Header của
  MainLayout, footer và trang đăng nhập.
  `public/favicon.svg`: SVG viết tay cùng kiểu (ô Xanh mực + chữ "D" trắng theo `VITE_APP_NAME=DMatch`, font hệ thống dự phòng); đổi
  `VITE_APP_NAME` thì sửa tay chữ trong file.
- Icon footer (`FooterIcons.jsx`, T35e, **icon chức năng ở footer — ngoại lệ đã duyệt**): vị trí, điện thoại, phong bì;
  T35m thêm `CodeIcon` (dấu `</>`) và `ProfileCardIcon` (thẻ hồ sơ) chỉ cho dòng GitHub / LinkedIn ở cột Liên hệ của
  mẫu CV Chuyên nghiệp (ngoại lệ đã duyệt, cùng cách vẽ, không logo thương hiệu);
  SVG viết tay, 16px, chỉ nét 2px màu Chì (6.44:1), `aria-hidden="true"`; nhãn cho trình đọc màn hình nằm ở dòng chữ.
  Không thư viện icon, không logo Facebook / YouTube (chỉ link chữ).

## 11. Nguyên tắc riêng của hệ thống

- Coverage hiển thị dạng "7/10 yêu cầu có bằng chứng". Không dùng vòng tròn điểm hay thang màu
  kiểu chấm điểm: coverage chỉ là chỉ số đối chiếu, không phải điểm năng lực.
- (T35j) Note của API và câu nhắc "không phải điểm năng lực" chỉ hiện phía nhà tuyển dụng (dưới bảng trong
  CandidateMatrixModal, trang Ứng viên gợi ý), /privacy và /terms; KHÔNG hiện ở các màn hình ứng viên, kể cả khối
  Quy trình ứng tuyển trên trang chủ. Một màn hình ứng viên tối đa một câu phụ.
- AI chỉ hỗ trợ: kết quả phân tích luôn đi kèm bằng chứng, không trình bày như quyết định.
- Không dùng: gradient (trừ Logo / favicon và vạch nhấn con trượt menu viên nang của SiteLayout), emoji, icon (trừ chuông thông báo, 3 icon footer, 2 icon liên kết của mẫu CV Chuyên
  nghiệp, 4 icon trang công khai của W6 và 3 icon cột trái trang đăng nhập / đăng ký), mũi tên "→" trong nút,
  nhãn viết hoa phía trên tiêu đề, card đổ bóng cho từng phần.
