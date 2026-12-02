<div align="center">

# CVMatch-AI

**Phân tích CV và đối chiếu với mô tả công việc, hỗ trợ tuyển dụng cho doanh nghiệp**

![Node.js](https://img.shields.io/badge/Node.js-20+-339933?logo=nodedotjs&logoColor=white)
![Express](https://img.shields.io/badge/Express-5-000000?logo=express&logoColor=white)
![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)
![Vite](https://img.shields.io/badge/Vite-646CFF?logo=vite&logoColor=white)
![MySQL](https://img.shields.io/badge/MySQL-8-4479A1?logo=mysql&logoColor=white)
![Prisma](https://img.shields.io/badge/Prisma-2D3748?logo=prisma&logoColor=white)
![Gemini](https://img.shields.io/badge/Gemini_API-8E75B2?logo=googlegemini&logoColor=white)

</div>

## Giới thiệu

CVMatch-AI giúp nhà tuyển dụng thấy nhanh **hồ sơ ứng viên đáp ứng những yêu cầu nào** của một vị trí.

- Ứng viên tải CV lên, hệ thống đọc CV thành hồ sơ: kỹ năng, kinh nghiệm, học vấn.
- Nhà tuyển dụng đăng tin, hệ thống tách mô tả công việc thành từng yêu cầu: bắt buộc, ưu tiên, không bắt buộc.
- Hệ thống đối chiếu từng yêu cầu với hồ sơ và chỉ ra bằng chứng, kết quả dạng **"5/8 yêu cầu có bằng chứng"**.

AI chỉ hỗ trợ phân tích và đối chiếu, quyết định tuyển dụng luôn thuộc về nhà tuyển dụng.

## Cách hoạt động

```mermaid
flowchart LR
    CV[CV ứng viên<br/>PDF, DOCX] --> P1[Đọc chữ và<br/>phân tích CV] --> H[Hồ sơ ứng viên]
    JD[Mô tả công việc] --> P2[Tách và<br/>phân loại yêu cầu] --> R[Danh sách yêu cầu]
    H --> M[Đối chiếu<br/>từng yêu cầu]
    R --> M
    M --> K[Bảng đối chiếu<br/>và gợi ý]
```

Hệ thống có hai chế độ phân tích:

| Chế độ | Cách làm |
|---|---|
| `rule` | Bộ quy tắc và từ điển kỹ năng, không gọi AI |
| `hybrid` | Kết hợp bộ quy tắc với Gemini API để đọc thêm kinh nghiệm, học vấn và phân loại yêu cầu |

Ở chế độ `hybrid`, biến `LLM_PROVIDER` chọn cách gọi cùng model Gemini:

| `LLM_PROVIDER` | Cách gọi | Biến cần có |
|---|---|---|
| `google` (mặc định) | Gọi thẳng Gemini API | `GEMINI_API_KEY`, `GEMINI_MODEL` |
| `openrouter` | Gọi qua OpenRouter (trả trước bằng credit), chỉ gói thường, chỉ nhà cung cấp không lưu và không dùng dữ liệu để huấn luyện, suy luận mức `medium` | `OPENROUTER_API_KEY`, `OPENROUTER_MODEL` (mặc định `google/gemini-3.5-flash`) |

Giá trị khác của `NLP_MODE` hoặc `LLM_PROVIDER` thì server không khởi động. Thiếu key của provider đang chọn thì phân tích CV / mô tả công việc ở chế độ `hybrid` trả 503. Khi khởi động, server ghi một dòng chế độ, provider, model và mức suy luận (không ghi key).

## Tính năng

| Ứng viên | Nhà tuyển dụng | Quản trị viên |
|---|---|---|
| Tìm việc theo vị trí, kỹ năng | Đăng, sửa, đóng tin tuyển dụng | Tạo tài khoản nhà tuyển dụng |
| Tải CV, xem kết quả phân tích | Tách mô tả công việc thành yêu cầu | Khóa, mở khóa, xóa tài khoản |
| Việc làm gợi ý theo CV | Xem ứng viên gợi ý cho từng tin | Phân quyền |
| Xem bảng đối chiếu từng yêu cầu | Xử lý đơn ứng tuyển | Quản lý mọi tin tuyển dụng |
| Ứng tuyển, theo dõi đơn | Xem CV ứng viên đã nộp | Thống kê toàn hệ thống |
| Xuất CV theo 3 mẫu | Thống kê tin và đơn | |

## Bắt đầu nhanh

### Yêu cầu

- Node.js 20 trở lên
- MySQL 8
- Gemini API key hoặc OpenRouter API key (chỉ cần cho chế độ `hybrid`, tùy `LLM_PROVIDER`)

### Cài đặt

```bash
git clone <địa chỉ repo>
cd CVMatch-AI
```

Tạo database:

```sql
CREATE DATABASE cvmatch CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
```

Backend:

```bash
cd backend
npm install
cp .env.example .env          # điền DATABASE_URL, JWT_SECRET, COMPANY_NAME, tài khoản admin...
npx prisma migrate deploy
npm run seed                  # tạo vai trò, công ty, quản trị viên, từ điển kỹ năng
```

Frontend:

```bash
cd frontend
npm install
cp .env.example .env          # điền VITE_API_URL, VITE_APP_NAME...
```

Mỗi biến đều có chú thích trong file `.env.example`. Các biến liên quan tới phân tích CV:

| Biến (`backend/.env`) | Ý nghĩa |
|---|---|
| `NLP_MODE` | `rule` hoặc `hybrid` (mặc định `hybrid`) |
| `LLM_PROVIDER` | `google` (mặc định) hoặc `openrouter`, chỉ dùng ở chế độ `hybrid` |
| `GEMINI_API_KEY`, `GEMINI_MODEL` | Gọi thẳng Gemini API (`LLM_PROVIDER=google`); model mặc định `gemini-3.5-flash` |
| `OPENROUTER_API_KEY`, `OPENROUTER_MODEL` | Gọi qua OpenRouter (`LLM_PROVIDER=openrouter`); model mặc định `google/gemini-3.5-flash` |
| `EXTRACT_TIMEOUT_MS` | Thời gian tối đa đọc chữ từ một file CV (mặc định 15000 ms), quá thì CV chuyển trạng thái lỗi. Chỉ áp dụng cho bước đọc chữ; mỗi lần gọi Gemini có thời gian chờ cố định 60 giây trong code |

### Chạy

```bash
cd backend && npm run dev      # API:       http://localhost:5000
cd frontend && npm run dev     # Giao diện: http://localhost:5173
```

Đăng nhập quản trị viên bằng `ADMIN_EMAIL` và `ADMIN_PASSWORD` đã khai báo trong `backend/.env`.

## Kiểm thử

Kiểm thử chạy trên database riêng, cấu hình trong `backend/.env.test` (tạo từ `.env.test.example`):

```bash
cd backend
npm run test:smoke
```

## Công nghệ

| Phần | Công nghệ |
|---|---|
| Backend | Node.js, Express, Prisma, MySQL 8, JWT, Multer, pdf-parse, mammoth, Nodemailer |
| Frontend | React, Vite, React Router, axios, CSS Modules |
| Phân tích | Bộ quy tắc, từ điển kỹ năng, Gemini API |
