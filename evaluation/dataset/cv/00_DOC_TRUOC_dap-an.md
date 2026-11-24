# Bộ CV mẫu để kiểm thử và đánh giá

10 CV hư cấu, dùng cho kiểm thử hệ thống và cho phần đánh giá T36–T38.
Mọi tên người, công ty, email và số điện thoại đều do máy sinh ra, không có thật.
Vì vậy dùng được với Gemini gói miễn phí mà không vướng vấn đề dữ liệu cá nhân.

## 1. Danh sách và mục đích từng CV

| # | File | Định dạng | Ngành | Điểm đặc biệt dùng để thử |
|---|---|---|---|---|
| 01 | CV_01_Frontend_Fresher.pdf | PDF, 1 cột | Phần mềm | Tiêu đề mục tiêu chuẩn tiếng Việt. Kỹ năng có ngoặc: `JavaScript (ES6+)`, `Figma (cơ bản)` → thử F1 |
| 02 | CV_02_Backend_3years.pdf | PDF, 1 cột | Phần mềm | Tiêu đề **tiếng Anh** (`Career Objective`, `Work Experience`). Ngày `03/2023 - Present` |
| 03 | CV_03_Tester_QA.docx | DOCX | Kiểm thử | Ngày `T3/2022 – nay`. Khóa ngắn viết hoa `QA` → thử quy tắc khóa ngắn |
| 04 | CV_04_DevOps.pdf | PDF, 1 cột | DevOps | `CI/CD`, `TCP/IP` → thử F5. Ngày `Tháng 5/2021 - nay` |
| 05 | CV_05_Data_Analyst.pdf | PDF, 1 cột | Dữ liệu | Trộn Việt–Anh. `Excel (nâng cao)`. Tiêu đề `Giới thiệu bản thân` |
| 06 | CV_06_BA_khong_tieu_de_muc_tieu.pdf | PDF, 1 cột | Sản phẩm | **Không có tiêu đề mục tiêu**, đoạn văn nằm thẳng dưới phần liên hệ → thử hạn chế đã biết |
| 07 | CV_07_UIUX_hai_cot.pdf | PDF, **2 cột** | Thiết kế | Bố cục hai cột, cột trái nền tối → thử trích chữ từ CV nhiều cột |
| 08 | CV_08_Tuyen_dung_HR.docx | DOCX | Nhân sự | Ngoài CNTT, thuần tiếng Việt |
| 09 | CV_09_Ke_toan.pdf | PDF, 1 cột | Kế toán | Ngoài CNTT. `MISA`, `Excel (nâng cao)`. Ngày `Tháng 4/2021 - Tháng 10/2025` |
| 10 | CV_10_Kinh_doanh_ngan.docx | DOCX | Kinh doanh | CV rất ngắn, 3 kỹ năng, **không có mục tiêu**, 1 kinh nghiệm → thử hồ sơ tối giản |

Phân bố: 7 PDF và 3 DOCX; 7 ngành; 6 kiểu viết ngày tháng khác nhau;
2 CV cố tình thiếu mục tiêu nghề nghiệp; 1 CV hai cột.

## 2. Đáp án: kỹ năng đúng của từng CV

Đây là **nhãn đúng do người đặt**, dùng để chấm hệ thống ở T36.
Tên kỹ năng viết theo đúng tên trong bảng Skill của hệ thống (sau khi chuẩn hóa).

| # | Kỹ năng đúng (tên chuẩn) | Số lượng |
|---|---|---|
| 01 | JavaScript, React, HTML, CSS, Git, REST API, Figma, TOEIC | 8 |
| 02 | Node.js, Express, TypeScript, MySQL, PostgreSQL, Docker, Redis, REST API, Git, Linux, Automation Testing | 11 |
| 03 | Manual Testing, Test Case, Jira, Postman, Selenium, SQL, QA | 7 |
| 04 | Docker, Kubernetes, CI/CD, Jenkins, Linux, Nginx, AWS, Terraform, Git, Networking, System Administration | 11 |
| 05 | SQL, Power BI, Python, Pandas, Excel, Tableau, Data Analysis, ETL, Tiếng Anh giao tiếp, IELTS | 10 |
| 06 | Business Analysis, UML, BPMN, User Story, Agile, Scrum, SQL, Jira | 8 |
| 07 | Figma, Adobe XD, UI Design, UX Research, Wireframe, Prototype, Photoshop, HTML, CSS, UI/UX | 10 |
| 08 | Tuyển dụng, Employer Branding, Đào tạo nội bộ, Luật Lao động, Excel, Đàm phán, Quản lý hồ sơ | 7 |
| 09 | Kế toán tổng hợp, Kế toán thuế, MISA, Báo cáo tài chính, Excel, Phân tích tài chính, Thuế | 7 |
| 10 | B2B Sales, CRM, Đàm phán | 3 |

**Tổng: 82 kỹ năng** (74 trước T36b, 81 sau T36b; xem mục 5 "Lịch sử thay đổi nhãn").

Ghi chú khi chấm:
- CV 01: `JavaScript (ES6+)` phải ra `JavaScript`, `Figma (cơ bản)` phải ra `Figma`. Bắt cả phần trong ngoặc là **sai**.
- CV 04: `TCP/IP` tra ra Skill `Networking`. `CI/CD` phải giữ nguyên một kỹ năng, tách thành `CI` và `CD` là **sai**.
- CV 05 và 09: `Excel (nâng cao)` phải ra `Excel`.
- CV 03: `QA` viết hoa đứng riêng nên được tính. Chữ "qa" thường trong câu thì không. Từ T36b `QA` là alias của Skill
  `Kiểm thử phần mềm` (trước đó thuộc Quản lý chất lượng).
- CV 02: `Node.js` và `Express` là hai kỹ năng (từ T36b Express là Skill riêng).
- Chứng chỉ ngoại ngữ (TOEIC, IELTS), chức danh / công việc ghi trong CV có tên trùng Skill (Quản trị hệ thống, UI/UX,
  Quản lý hồ sơ nhân sự, quyết toán thuế) được tính là kỹ năng có thật (T36b). Cụm chỉ nằm trong câu mục tiêu, mô tả
  mong muốn ("chuyển sang kiểm thử tự động", "teams that practice ... automated testing") **không** tính.

## 3. Đáp án: kinh nghiệm, học vấn, mục tiêu

| # | Số kinh nghiệm | Số học vấn | Mục tiêu nghề nghiệp | Tiêu đề mục tiêu trong CV |
|---|---|---|---|---|
| 01 | 1 | 1 | Có | MỤC TIÊU NGHỀ NGHIỆP |
| 02 | 2 | 1 | Có | Career Objective |
| 03 | 2 | 1 | Có | Mục tiêu |
| 04 | 2 | 1 | Có | ĐỊNH HƯỚNG NGHỀ NGHIỆP |
| 05 | 2 | 1 | Có | Giới thiệu bản thân |
| 06 | 2 | 1 | Có | **không có tiêu đề** |
| 07 | 2 | 1 | Có | VỀ TÔI |
| 08 | 2 | 1 | Có | MỤC TIÊU NGHỀ NGHIỆP |
| 09 | 2 | 1 | Có | MỤC TIÊU CÔNG VIỆC |
| 10 | 1 | 1 | **Không có** | — |

**Tổng: 18 kinh nghiệm, 10 học vấn, 9 CV có mục tiêu.**

Dự đoán trước khi chạy: CV 06 nhiều khả năng **không** lấy được mục tiêu ở chế độ rule
vì không có tiêu đề mục. Đây là trường hợp để so sánh rule với hybrid, không phải lỗi.

## 4. Cách dùng

**Kiểm thử thường ngày:** để `NLP_MODE=rule`, tải vài CV lên, xem hệ thống bắt được gì.

**Đánh giá T36–T38:**
1. Chạy toàn bộ 10 CV ở chế độ `rule`, ghi lại kết quả.
2. Chạy lại ở chế độ `hybrid`, ghi lại kết quả. Lưu kết quả Gemini vào cache để không gọi lại.
3. So kết quả với bảng ở mục 2 và 3, tính độ chính xác (precision), độ bao phủ (recall) và F1.
4. Chỉ ra những trường hợp hybrid làm tốt hơn rule, và ngược lại.

**Lưu ý cho khóa luận:** bộ CV này do máy sinh theo yêu cầu của chủ dự án, không lấy từ người thật.
Khi viết chương đánh giá, ghi rõ điều đó, và nêu hạn chế là dữ liệu tự tạo nên không phản ánh hết
sự lộn xộn của CV ngoài thực tế. Muốn chặt chẽ hơn thì bổ sung thêm vài CV thật đã xóa thông tin cá nhân.

## 5. Lịch sử thay đổi nhãn

**T36b** (chủ dự án duyệt sửa nhãn sau T36; chi tiết và ảnh hưởng tới con số: `evaluation/results/rule/ket-qua.md`):

| CV | Thêm vào nhãn | Câu nguyên văn trong CV | Lý do |
|---|---|---|---|
| 01 | TOEIC | "TOEIC 700 (2025)" (mục chứng chỉ) | Có thật trong CV, là Skill hợp lệ |
| 04 | System Administration | "Quản trị hệ thống Tháng 7/2019 - Tháng 4/2021" (kinh nghiệm) | Có thật, "quản trị hệ thống" là alias của Skill |
| 05 | Tiếng Anh giao tiếp, IELTS | "Tiếng Anh: IELTS 6.5" | Có thật; "tiếng anh" là alias của Tiếng Anh giao tiếp |
| 07 | UI/UX | "Nhân viên Thiết kế UI/UX", "UI/UX Designer 04/2023 - nay" | Có thật |
| 08 | Quản lý hồ sơ | "Quản lý hồ sơ nhân sự và theo dõi hợp đồng lao động" (kinh nghiệm) | Có thật |
| 09 | Thuế | "Kê khai và quyết toán thuế giá trị gia tăng, thuế thu nhập doanh nghiệp đúng hạn" (kinh nghiệm) | Có thật, "quyết toán thuế" là alias của Skill Thuế |

Giữ nguyên (bắt nhầm, ghi nhận là lỗi của hệ thống): Automation Testing ở CV 03 (chỉ có trong câu mục tiêu "... từng
bước chuyển sang kiểm thử tự động."). T36b cũng xếp Automation Testing ở CV 02 là bắt nhầm; T37b sửa lại (xem dưới).
CV 02 giữ nguyên 10 kỹ năng ở T36b (Node.js và Express là hai Skill từ T36b).

**T37b** (chủ dự án duyệt):

| CV | Thêm vào nhãn | Câu nguyên văn trong CV | Lý do |
|---|---|---|---|
| 02 | Automation Testing | "Viết kiểm thử tự động cho các luồng nghiệp vụ chính" (mục kinh nghiệm) | Có thật; T36b xếp nhầm là bắt nhầm vì chỉ tìm chữ tiếng Anh ("automated testing" ở câu mục tiêu) |

Tổng kỹ năng 81 -> 82.
