# O1-thử: CV_01_Frontend_Fresher.pdf, Gemini gọi thẳng (cache 23/11) và qua OpenRouter, so với nhãn

Chạy lúc 2026-12-02T08:24:33.868Z. provider=openrouter, model=google/gemini-3.5-flash, suy luận=medium. Gọi mạng thật 1 lần (chặn cứng 2), HTTP 200, 8973 ms.
Model trả về google/gemini-3.5-flash, nhà cung cấp thực tế Google, gói default, finish_reason stop.

## Token và chi phí

| | Trung bình 10 CV 23/11 | CV này 23/11 (gọi thẳng) | CV này qua OpenRouter |
|---|---|---|---|
| Suy luận | mặc định của Google | mặc định của Google | medium |
| Token vào | 1079 | 1096 | 1629 |
| Token ra (không gồm suy luận) | 478 | 454 | 411 |
| Token suy luận | ~1760 | 2040 | 1521 |
| Chi phí (USD) | không báo (gói miễn phí) | không báo | 0.0198315 (theo usage) |

## Từng trường

| Trường | Nhãn | Cache 23/11 | OpenRouter | Hai bên giống nhau |
|---|---|---|---|---|
| Họ tên | (không gán nhãn) | Nguyễn Hoàng Minh | Nguyễn Hoàng Minh | có |
| Tiêu đề | (không gán nhãn) | Lập trình viên Frontend | Lập trình viên Frontend | có |
| Mục tiêu | có | 276 ký tự | 276 ký tự | có (trùng từng chữ) |
| Số kỹ năng (sau chuẩn hóa) | 8 | 7 | 7 | có |
| Số kinh nghiệm | 1 | 1 | 1 | có |
| Số học vấn | 1 | 1 | 1 | có |

### Kỹ năng theo nhãn (tên sau chuẩn hóa expandSkillName của hệ thống)

| Nhãn | Cache 23/11 | OpenRouter |
|---|---|---|
| JavaScript | có | có |
| React | có | có |
| HTML | có | có |
| CSS | có | có |
| Git | có | có |
| REST API | có | có |
| Figma | có | có |
| TOEIC | không | không |

Ngoài nhãn: cache 23/11 không có; OpenRouter không có.

### Kinh nghiệm theo nhãn (ghép theo chức danh + công ty)

| Nhãn | Cache 23/11 (bắt đầu – kết thúc) | OpenRouter (bắt đầu – kết thúc) |
|---|---|---|
| Thực tập sinh Frontend, Công ty TNHH Giải pháp Số Minh Khôi | có (— – —) | có (2025-06 – 2025-12) |

### Học vấn theo nhãn (ghép theo tên trường)

| Nhãn | Cache 23/11 (bằng / ngành / năm) | OpenRouter (bằng / ngành / năm) |
|---|---|---|
| Trường Đại học Khoa học Tự nhiên | có (— / — / — – —) | có (Tốt nghiệp loại Khá / Công nghệ thông tin / 2021-01 – 2025-01) |

Lớp kiểm đầu ra AI can thiệp: cache 23/11 NGAY_RAC; OpenRouter NAM_UOC_LUONG, NAM_UOC_LUONG.

Ghi chú: nhãn không có họ tên / tiêu đề; mục tiêu chỉ gán nhãn có / không. Email, số điện thoại không thuộc phần Gemini trả.
