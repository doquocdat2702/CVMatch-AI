# Kết quả đánh giá: chế độ hybrid (T37; số liệu cập nhật T37b)

Cùng bộ dữ liệu và cùng nhãn với chế độ rule (`../rule/ket-qua.md`): 10 CV, 8 JD hư cấu, nhãn
`evaluation/ground-truth.json` (T37 không sửa; T37b thêm Automation Testing vào CV 02, 82 nhãn kỹ năng). So sánh hai chế
độ: `../so-sanh.md`.

Chạy:
```
node evaluation/run-eval.js --mode=hybrid --allow-gemini --out=evaluation/results/hybrid
node evaluation/run-eval.js --mode=hybrid --allow-gemini --cache-only --out=evaluation/results/hybrid
```
- Lần một (23/11/2026) gọi Gemini thật **10 lần** (10 CV, mỗi CV một lần), cả 10 lần HTTP 200, không gặp 429. Phản hồi
  thô lưu ở `evaluation/cache/` (10 file).
- Lần hai (thêm `--cache-only`) đọc **10/10 từ cache, 0 lần gọi mạng**; 7 file kết quả giống hệt lần một từng byte.
- **Lần T37b (24/11/2026, `--cache-only`)**: đọc 10/10 từ cache, **0 lần gọi mạng**, ghi cache 0. Chạy với nhãn 82 và lớp
  kiểm đầu ra LLM (`backend/src/modules/ai/cv-parser/llm-output.check.js`). Số liệu trong thư mục này là của lần T37b;
  `run-info.json` là của lần T37b (mục `llmOutputChecks`, mục 11).
- Thông tin lần gọi thật: `run-info-goi-that.json` (dựng từ cache, vì `run-info.json` là của lần chạy lại).

## 0. Cách đo

- Dùng đúng code hybrid của hệ thống: `hybrid.parser.parseCV(rawText, { mode: 'hybrid' })` (rule + Gemini, gộp bằng
  `mergeSkills`, ngày kinh nghiệm qua `resolveExperienceDates`). JD dùng cùng bộ tách và bộ phân loại. Không qua HTTP,
  không ghi DB (số dòng 11 bảng của DB test trước và sau giống hệt), chỉ đọc bảng Skill.
- **Cache**: chỉ trong tiến trình bộ đo (bọc `fetch`), không đụng luồng chạy thật.
  - Khóa = SHA-256 của (body gửi đi + tên model + phiên bản prompt). Body chứa nguyên system prompt, văn bản CV, schema,
    nên đổi prompt / CV / model thì khóa đổi.
  - Mỗi file cache có khóa, CV, thời điểm gọi, model, phiên bản prompt, mã HTTP, thời gian gọi và phản hồi thô.
    **Không có API key.**
  - Giới hạn cứng 12 lần gọi mạng mỗi lượt; gặp 429 thì dừng ngay, lưu `partial.json`.
- JD: rule phân loại được hết 60 yêu cầu nên **không gọi Gemini cho JD**.
- **Kinh nghiệm / học vấn (C1, C2)**: nhãn chính thức chỉ có số lượng (18, 10). Để chấm chức danh, công ty, ngày, trường,
  ngành, bộ đo dùng `evaluation/reference-details.json`. Đây là **bảng tham chiếu chép nguyên văn từ 10 CV**, chưa phải nhãn
  của chủ dự án, cần chủ dự án duyệt.
  - Ghép theo công ty rồi theo chức danh, so tên sau khi chuẩn hóa.
  - Ngày so theo năm-tháng; CV chỉ ghi năm thì so năm; "nay" là ngày kết thúc rỗng.
- Kinh nghiệm đang làm (kết thúc rỗng) được tính tới **ngày chạy bộ đo** khi cộng số năm, nên kết quả yêu cầu có số năm
  phụ thuộc ngày chạy. Kết quả T37 chạy ngày 23/11/2026, kết quả T37b chạy ngày 24/11/2026 (C4 giống nhau: 2/7).

## 1. Tóm tắt

| Hạng mục | Kết quả hybrid |
|---|---|
| B1 Kỹ năng (micro) | Precision 98,8%, Recall 100%, F1 99,4% (82 đúng, 1 thừa, 0 thiếu): **giống hệt rule** |
| B2 / C1 Kinh nghiệm | Bóc 17 mục (nhãn 18); khớp 17/18 mục trong CV, 0 mục thừa (T37: 18 mục, 1 thừa do trùng lặp); đúng cả chức danh, công ty, ngày bắt đầu, ngày kết thúc: **15/18** |
| C1 Ngày tháng | Bắt đầu đúng 15/18, kết thúc đúng 16/18; "nay" hiểu đúng 5/5 |
| B2 / C2 Học vấn | Bóc 9/10; tên trường đúng 9/10, ngành đúng 8/10 |
| B3 / C3 Mục tiêu | Đúng **10/10**: CV 06 (không có tiêu đề) **lấy được** |
| B4 Tách yêu cầu JD | 60/60, phân loại 60/60, gắn Skill 59/60: giống rule (JD không gọi Gemini) |
| B5 Đối chiếu | Đúng **69/75 (92,0%)**; sai 6: 5 Có bằng chứng → Chưa chắc chắn, 1 Có bằng chứng → Không tìm thấy |
| C4 Yêu cầu có số năm | Đúng **2/7** (rule 0/7). **React JD 01 × CV 01 vẫn Chưa chắc chắn: đúng** (không nâng nhầm) |
| C5 Kỹ năng thừa | 1 kỹ năng rule bắt nhầm (Automation Testing ở CV 03) **vẫn còn** (T37 tính 2, gồm CV 02); Gemini không thêm kỹ năng thừa mới, không làm mất kỹ năng nào |
| C6 Chứng chỉ Kế toán trưởng | **Không bắt được** (vẫn Không tìm thấy) |
| B6 Ma trận | Đường chéo cao nhất 8/8 hàng; trung bình đường chéo 83,4%, ô khác 4,3% |
| C7 Thời gian, chi phí | Lần gọi thật 169,4 giây cho cả bộ (trung bình 16,8 giây mỗi lần gọi Gemini); đọc cache 1,4 giây (T37b: 1,2 giây); rule khoảng 1 giây. 33.173 token (prompt 10.787, trả lời 4.782, suy nghĩ 17.604) |
| Kiểm đầu ra LLM (T37b-1) | 20 lần can thiệp: ngày sai dạng 13, năm ước lượng tháng 6, đang làm không có dấu hiệu 0, trùng lặp 1, cắt bớt 0 (mục 11; T37b: ngày sai dạng 19) |

## 2. B1, C5: Kỹ năng

Kết quả giống hệt rule (bảng chi tiết ở `../rule/ket-qua.md` mục 6 và `skills.csv`).

Phần Gemini trả về (`run-info-goi-that.json`, trường `geminiSkills`) là **đúng danh sách ở mục KỸ NĂNG của từng CV**. Tổng 74
kỹ năng, trùng với 74 nhãn gốc trước T36b:
- Gemini **không** trả TOEIC, IELTS, Tiếng Anh, System Administration, UI/UX, Quản lý hồ sơ, Thuế (7 kỹ năng nhãn thêm ở
  T36b, nằm ngoài mục Kỹ năng). Các kỹ năng này có trong kết quả hybrid là nhờ bộ từ điển chạy kèm.
- Gemini cũng **không** trả Automation Testing ở CV 02 và CV 03. Automation Testing ở CV 02 (nhãn T37b) và kỹ năng thừa ở
  CV 03 ("kiểm thử tự động") đến từ bộ từ điển, vì hybrid vẫn chạy từ điển rồi gộp (`mergeSkills`).
- Nếu chỉ dùng Gemini (không gộp từ điển), so với nhãn 82 (T37b): 74 đúng, 0 thừa, 8 thiếu (precision 100%, recall 90,2%).
  T37, nhãn 81: 74 đúng, 0 thừa, 7 thiếu (recall 91,4%). Gộp hai nguồn: recall 100%, 1 kỹ năng thừa của từ điển.
- Tên có ngoặc Gemini trả ("JavaScript (ES6+)", "Figma (cơ bản)", "Excel (nâng cao)") được `expandSkillName` chuẩn hóa
  đúng; "TCP/IP" tra ra Networking.

## 3. C1: Kinh nghiệm (18 mục)

| CV | Tham chiếu: chức danh — công ty | Ngày trong CV | Hệ thống bóc ra | Chức danh | Công ty | Bắt đầu | Kết thúc |
|---|---|---|---|---|---|---|---|
| 01 | Thực tập sinh Frontend — Công ty TNHH Giải pháp Số Minh Khôi | 06/2025 - 12/2025 | Thực tập sinh Frontend — Công ty TNHH Giải pháp Số Minh Khôi, 2025-06 → 2025-12 (ngày: RULE) | Đúng | Đúng | Đúng | Đúng |
| 02 | Backend Developer — Công ty Cổ phần Công nghệ Vạn Xuân | 03/2023 - Present | Backend Developer — Công ty Cổ phần Công nghệ Vạn Xuân, 2023-03 → nay (ngày: RULE) | Đúng | Đúng | Đúng | Đúng |
| 02 | Lập trình viên — Công ty TNHH Phần mềm Tân Tiến | 08/2022 - 02/2023 | Lập trình viên — Công ty TNHH Phần mềm Tân Tiến, 2022-08 → 2023-02 (ngày: RULE) | Đúng | Đúng | Đúng | Đúng |
| 03 | Chuyên viên kiểm thử — Công ty Cổ phần Giải pháp Sông Hàn | T3/2022 – nay | Chuyên viên kiểm thử — Công ty Cổ phần Giải pháp Sông Hàn, 2022-03 → nay (ngày: RULE) | Đúng | Đúng | Đúng | Đúng |
| 03 | Thực tập sinh kiểm thử — Công ty TNHH Công nghệ Biển Đông | T6/2021 – T2/2022 | Thực tập sinh kiểm thử — Công ty TNHH Công nghệ Biển Đông, 2021-06 → 2022-02 (ngày: RULE) | Đúng | Đúng | Đúng | Đúng |
| 04 | Kỹ sư hệ thống — Công ty Cổ phần Hạ tầng số Hoàng Gia | Tháng 5/2021 - nay | Kỹ sư hệ thống — Công ty Cổ phần Hạ tầng số Hoàng Gia, 2021-05 → nay (ngày: RULE) | Đúng | Đúng | Đúng | Đúng |
| 04 | Quản trị hệ thống — Công ty TNHH Viễn thông Đại Việt | Tháng 7/2019 - Tháng 4/2021 | Quản trị hệ thống — Công ty TNHH Viễn thông Đại Việt, 2019-07 → 2021-04 (ngày: RULE) | Đúng | Đúng | Đúng | Đúng |
| 05 | Data Analyst — Công ty Cổ phần Bán lẻ Phương Nam | Tháng 3/2022 - Tháng 11/2025 | Data Analyst — Công ty Cổ phần Bán lẻ Phương Nam, 2022-03 → 2025-11 (ngày: RULE) | Đúng | Đúng | Đúng | Đúng |
| 05 | Nhân viên phân tích — Công ty TNHH Thương mại Hoa Sen Vàng | Tháng 8/2020 - Tháng 2/2022 | Nhân viên phân tích — Công ty TNHH Thương mại Hoa Sen Vàng, 2020-08 → 2022-02 (ngày: RULE) | Đúng | Đúng | Đúng | Đúng |
| 06 | Business Analyst — Công ty Cổ phần Phần mềm Hải Âu | 01/2022 - 10/2025 | Business Analyst — Công ty Cổ phần Phần mềm Hải Âu, 2022-01 → 2025-10 (ngày: RULE) | Đúng | Đúng | Đúng | Đúng |
| 06 | Nhân viên triển khai phần mềm — Công ty TNHH Tin học Đông Á | 03/2020 - 12/2021 | Nhân viên triển khai phần mềm — Công ty TNHH Tin học Đông Á, 2020-03 → 2021-12 (ngày: RULE) | Đúng | Đúng | Đúng | Đúng |
| 07 | UI/UX Designer — Công ty Cổ phần Sáng tạo Nam Việt | 04/2023 - nay | UI/UX Designer — Công ty Cổ phần Sáng tạo Nam Việt, 2023-04 → nay (ngày: RULE) | Đúng | Đúng | Đúng | Đúng |
| 07 | Thiết kế đồ họa — Công ty TNHH Truyền thông Ánh Dương | 06/2021 - 03/2023 | **không bóc được** | — | — | — | — |
| 08 | Chuyên viên tuyển dụng — Công ty Cổ phần Nhân lực Thành Đạt | 05/2022 - nay | Chuyên viên tuyển dụng — Công ty Cổ phần Nhân lực Thành Đạt, không đọc được → nay (ngày: NLP) | Đúng | Đúng | **Sai** | Đúng |
| 08 | Nhân viên hành chính nhân sự — Công ty TNHH Dịch vụ Minh Long | 09/2020 - 04/2022 | Nhân viên hành chính nhân sự — Công ty TNHH Dịch vụ Minh Long, không đọc được → nay (ngày: NLP) | Đúng | Đúng | **Sai** | **Sai** |
| 09 | Kế toán tổng hợp — Công ty TNHH Sản xuất Bao bì Tân Phú | Tháng 4/2021 - Tháng 10/2025 | Kế toán tổng hợp — Công ty TNHH Sản xuất Bao bì Tân Phú, 2021-04 → 2025-10 (ngày: RULE) | Đúng | Đúng | Đúng | Đúng |
| 09 | Kế toán viên — Công ty Cổ phần Thương mại Đại Phúc | Tháng 6/2018 - Tháng 3/2021 | Kế toán viên — Công ty Cổ phần Thương mại Đại Phúc, 2018-06 → 2021-03 (ngày: RULE) | Đúng | Đúng | Đúng | Đúng |
| 10 | Nhân viên kinh doanh — Công ty TNHH Thiết bị Văn phòng Sao Mai | 2023 - 2025 | Nhân viên kinh doanh — Công ty TNHH Thiết bị Văn phòng Sao Mai, 2023-01 → 2025-12 (ngày: RULE) | Đúng | Đúng | Đúng | Đúng |

T37 có thêm dòng "10 | (mục thừa) | Nhân viên kinh doanh — Công ty TNHH Thiết bị Văn phòng Sao Mai, 2023-01 → 2025-12".
T37b: lớp kiểm gộp hai mục (TRUNG, mục 11), `experiences.csv` không còn dòng mục thừa. Hai dòng CV 08: ngày bắt đầu "không
đọc được" ở T37 do `parseDateValue`, ở T37b do lớp kiểm đặt null (NGAY_RAC); kết quả chấm giống T37.

**Ngày tháng theo 6 kiểu viết trong bộ CV:**

| Kiểu viết | CV | Kết quả |
|---|---|---|
| `03/2023 - Present` | 02 | Đúng (bắt đầu 2023-03, đang làm) |
| `T3/2022 – nay` | 03 | Đúng |
| `Tháng 5/2021 - nay` | 04 | Đúng |
| `2023 - 2025` | 10 | Đúng (năm) |
| `06/2025 - 12/2025` | 01 | Đúng |
| `Tháng 4/2021 - Tháng 10/2025` | 09 | Đúng |

- **15/17 mục bóc được có ngày lấy từ rule**: `resolveExperienceDates` ưu tiên khoảng thời gian rule đọc ngay trong evidence
  mà Gemini trích. Cả 6 kiểu viết đều được đọc đúng.
- **Hai mục lấy ngày từ Gemini (CV 08) đều hỏng**:
  - Ở CV 08 (DOCX), dòng ngày nằm riêng dưới dòng chức danh nên evidence Gemini trích không có ngày, hệ thống phải dùng ngày
    Gemini trả.
  - Phản hồi thô của Gemini ghi ngày lẫn chuỗi rác, ví dụ `"2022-05巧妙_endDate_null_fixer_placeholder"`. `parseDateValue`
    không đọc được nên ngày bắt đầu rỗng.
  - Mục thứ hai ("Nhân viên hành chính nhân sự", 09/2020 - 04/2022) có ngày kết thúc rỗng. Bản T37 ghi "khi cộng số năm,
    hệ thống sẽ tính mục này kéo dài tới hôm nay"; T37b sửa: ngày bắt đầu cũng rỗng nên `checkYearsRequirement` bỏ qua mục
    này khi cộng số năm (0 năm), bảng đối chiếu ghi "không rõ thời gian".
- **CV 07 (hai cột)**: Gemini chỉ trả 1/2 kinh nghiệm và 0/1 học vấn. Phản hồi kết thúc bình thường (`STOP`), không bị cắt.
  Ngày của mục duy nhất lại là một chuỗi rác rất dài ("2023-04 stone-null-check-bypass-..."), may là rule đọc được ngày từ
  evidence.
- **CV 10**: Gemini trả **cùng một kinh nghiệm hai lần**. Hệ thống không lọc trùng kinh nghiệm nên hồ sơ có 2 mục giống hệt.
  Cộng số năm vẫn đúng vì `calculateYears` gộp các khoảng chồng nhau, nhưng nhà tuyển dụng sẽ thấy mục lặp.
  (T37b: lớp kiểm gộp còn 1 mục, 2023-01 → 2025-12.)

## 4. C2: Học vấn (10 mục)

| CV | Tham chiếu: trường — ngành | Hệ thống bóc ra | Trường | Ngành |
|---|---|---|---|---|
| 01 | Trường Đại học Khoa học Tự nhiên — Công nghệ thông tin | Trường Đại học Khoa học Tự nhiên — (trống) | Đúng | **Sai** |
| 02 | Trường Đại học Bách khoa Hà Nội — Kỹ thuật phần mềm | Trường Đại học Bách khoa Hà Nội — Kỹ thuật phần mềm | Đúng | Đúng |
| 03 | Trường Đại học Duy Tân — Hệ thống thông tin | Trường Đại học Duy Tân — Hệ thống thông tin | Đúng | Đúng |
| 04 | Học viện Công nghệ Bưu chính Viễn thông — Mạng máy tính | Học viện Công nghệ Bưu chính Viễn thông — Mạng máy tính | Đúng | Đúng |
| 05 | Trường Đại học Kinh tế TP. Hồ Chí Minh — Hệ thống thông tin quản lý | Trường Đại học Kinh tế TP. Hồ Chí Minh — Hệ thống thông tin quản lý | Đúng | Đúng |
| 06 | Trường Đại học Hàng hải Việt Nam — Công nghệ thông tin | Trường Đại học Hàng hải Việt Nam — Công nghệ thông tin | Đúng | Đúng |
| 07 | Trường Đại học Kiến trúc TP. Hồ Chí Minh — Thiết kế đồ họa | **không bóc được** | — | — |
| 08 | Trường Đại học Công đoàn — Quản trị nhân lực | Trường Đại học Công đoàn — Quản trị nhân lực | Đúng | Đúng |
| 09 | Trường Đại học Lạc Hồng — Kế toán | Trường Đại học Lạc Hồng — Kế toán | Đúng | Đúng |
| 10 | Trường Cao đẳng Kinh tế Đối ngoại — Quản trị kinh doanh | Trường Cao đẳng Kinh tế Đối ngoại — Quản trị kinh doanh | Đúng | Đúng |

## 5. C3: Mục tiêu nghề nghiệp

**CV 06 (không có tiêu đề mục): hybrid lấy được**, đúng đoạn văn: "Bốn năm làm việc ở vị trí phân tích nghiệp vụ cho các dự án
phần mềm quản lý doanh nghiệp. Tôi quen làm việc trực tiếp với khách hàng để làm rõ yêu cầu, viết tài liệu đặc tả và theo sát
đội phát triển tới khi bàn giao." (218 ký tự). Rule trả `NO_HEADING`.

Tám CV có tiêu đề vẫn lấy được như rule; CV 10 (không có mục tiêu) trả rỗng, không bịa. Tổng 10/10.

## 6. B4: Tách yêu cầu JD

Giống hệt rule: 60/60 yêu cầu, phân loại 60/60, gắn Skill 59/60, "HTML, CSS, JavaScript" ra 3, "CI/CD" ra 1. Rule phân loại
được mọi câu nên hybrid không gọi Gemini cho JD (bộ tách JD chỉ dùng rule ở cả hai chế độ).

## 7. B5, C4: Đối chiếu 10 cặp

| JD × CV | Kỳ vọng | Hệ thống | Trạng thái đúng |
|---|---|---|---|
| 01 × 01 | 5/8 (62.5%) | 5/8 (62.5%) | 8/8 |
| 02 × 02 | 9/9 (100%) | 8/9 (88.9%) | 8/9 |
| 03 × 03 | 7/7 (100%) | 6/7 (85.7%) | 6/7 |
| 04 × 04 | 8/8 (100%) | 7/8 (87.5%) | 7/8 |
| 05 × 05 | 6/7 (85.7%) | 5/7 (71.4%) | 6/7 |
| 06 × 06 | 7/7 (100%) | 6/7 (85.7%) | 6/7 |
| 07 × 07 | 7/7 (100%) | **7/7 (100%)** | 7/7 |
| 08 × 09 | 7/7 (100%) | 6/7 (85.7%) | 6/7 |
| 01 × 08 | 0/8 (0%) | 0/8 (0%) | 8/8 |
| 05 × 10 | 0/7 (0%) | 0/7 (0%) | 7/7 |

| Nhãn đúng \ Hệ thống | Có bằng chứng | Chưa chắc chắn | Không tìm thấy | Tổng |
|---|---|---|---|---|
| Có bằng chứng | 50 | 5 | 1 | 56 |
| Chưa chắc chắn | 0 | 1 | 0 | 1 |
| Không tìm thấy | 0 | 0 | 18 | 18 |

Độ chính xác **69/75 = 92,0%**. Không có lỗi nâng nhầm (không yêu cầu nào bị đẩy lên Có bằng chứng khi nhãn thấp hơn).

**C4. Yêu cầu có số năm** (bằng chứng là thứ hệ thống hiện trong bảng đối chiếu):

| Cặp | Yêu cầu | Nhãn | Hybrid | Vì sao |
|---|---|---|---|---|
| 01 × 01 | React, tối thiểu 1 năm | Chưa chắc chắn | **Chưa chắc chắn (đúng)** | Kinh nghiệm liên quan: Thực tập sinh Frontend 06/2025–12/2025 (7 tháng), chưa đủ 1 năm. **Không nâng nhầm.** Lần này đúng vì đúng lý do (rule đúng do không có kinh nghiệm nào) |
| 07 × 07 | Thiết kế giao diện (UI/UX), 2 năm | Có bằng chứng | **Có bằng chứng (đúng)** | UI/UX Designer 04/2023 – nay, hơn 2 năm |
| 08 × 09 | Kế toán tổng hợp, 3 năm | Có bằng chứng | **Có bằng chứng (đúng)** | Kế toán tổng hợp 04/2021 – 10/2025, hơn 4 năm |
| 02 × 02 | Node.js, 2 năm | Có bằng chứng | Chưa chắc chắn (sai) | Chữ "Node.js" chỉ có trong mô tả việc cũ (Lập trình viên, 08/2022 – 02/2023, 7 tháng); việc hiện tại "Backend Developer" không ghi chữ Node.js nên không được tính |
| 04 × 04 | Linux, 2 năm | Có bằng chứng | Chưa chắc chắn (sai) | Chữ "Linux" chỉ có ở việc cũ (Quản trị hệ thống 07/2019 – 04/2021, khoảng 1,8 năm); việc hiện tại không ghi Linux |
| 05 × 05 | Phân tích dữ liệu, 2 năm | Có bằng chứng | Chưa chắc chắn (sai) | Chức danh tiếng Anh "Data Analyst" không trùng chữ "phân tích dữ liệu"; không kinh nghiệm nào được coi là liên quan, chỉ có kỹ năng |
| 06 × 06 | Phân tích nghiệp vụ, 2 năm | Có bằng chứng | Chưa chắc chắn (sai) | Chức danh "Business Analyst" không trùng chữ "phân tích nghiệp vụ" |
| 03 × 03 | Kiểm thử phần mềm, 1 năm | Có bằng chứng | Chưa chắc chắn (sai) | Chức danh "Chuyên viên kiểm thử" không chứa đủ cụm "kiểm thử phần mềm" |

Hybrid đúng **2/7** (rule 0/7). Năm lỗi còn lại không phải do bóc tách (kinh nghiệm và ngày đều đúng) mà do **bước đối chiếu
chỉ coi một kinh nghiệm là liên quan khi trong đó có đúng chữ của yêu cầu** (`evidence.finder.js: checkYearsRequirement`,
`buildSearchTerms`): không tra alias của bảng Skill ("business analyst" là alias của Business Analysis nhưng không được dùng ở
đây), không hiểu chức danh tiếng Anh, không suy ra công nghệ của việc hiện tại. Hệ thống sai theo hướng thận trọng.

**C6. Chứng chỉ Kế toán trưởng (JD 08 × CV 09)**: hybrid vẫn **Không tìm thấy**. Gemini không trả chứng chỉ trong danh
sách kỹ năng (prompt hỏi kỹ năng, kinh nghiệm, học vấn; hồ sơ không có chỗ lưu chứng chỉ), yêu cầu "Kế toán trưởng" không
gắn Skill.

## 8. B6: Ma trận 8 × 10

| JD \ CV | CV 01 | CV 02 | CV 03 | CV 04 | CV 05 | CV 06 | CV 07 | CV 08 | CV 09 | CV 10 |
|---|---|---|---|---|---|---|---|---|---|---|
| JD 01 | **5/8 (62.5%)** | 2/8 (25%) | 0/8 (0%) | 1/8 (12.5%) | 0/8 (0%) | 0/8 (0%) | 3/8 (37.5%) | 0/8 (0%) | 0/8 (0%) | 0/8 (0%) |
| JD 02 | 2/9 (22.2%) | **8/9 (88.9%)** | 0/9 (0%) | 3/9 (33.3%) | 0/9 (0%) | 0/9 (0%) | 0/9 (0%) | 0/9 (0%) | 0/9 (0%) | 0/9 (0%) |
| JD 03 | 0/7 (0%) | 0/7 (0%) | **6/7 (85.7%)** | 0/7 (0%) | 1/7 (14.3%) | 2/7 (28.6%) | 0/7 (0%) | 0/7 (0%) | 0/7 (0%) | 0/7 (0%) |
| JD 04 | 1/8 (12.5%) | 2/8 (25%) | 0/8 (0%) | **7/8 (87.5%)** | 0/8 (0%) | 0/8 (0%) | 0/8 (0%) | 0/8 (0%) | 0/8 (0%) | 0/8 (0%) |
| JD 05 | 0/7 (0%) | 0/7 (0%) | 1/7 (14.3%) | 0/7 (0%) | **5/7 (71.4%)** | 1/7 (14.3%) | 0/7 (0%) | 0/7 (0%) | 0/7 (0%) | 0/7 (0%) |
| JD 06 | 0/7 (0%) | 0/7 (0%) | 1/7 (14.3%) | 0/7 (0%) | 1/7 (14.3%) | **6/7 (85.7%)** | 0/7 (0%) | 0/7 (0%) | 0/7 (0%) | 0/7 (0%) |
| JD 07 | 1/7 (14.3%) | 0/7 (0%) | 0/7 (0%) | 0/7 (0%) | 0/7 (0%) | 0/7 (0%) | **7/7 (100%)** | 0/7 (0%) | 0/7 (0%) | 0/7 (0%) |
| JD 08 | 0/7 (0%) | 0/7 (0%) | 0/7 (0%) | 0/7 (0%) | 1/7 (14.3%) | 0/7 (0%) | 0/7 (0%) | 1/7 (14.3%) | **6/7 (85.7%)** | 0/7 (0%) |

Đường chéo cao nhất ở 8/8 hàng (trung bình 83,4%, các ô khác 4,3%). So bảng kỳ vọng mục 2: 73/80 ô bằng đúng, 7 ô thấp hơn 1
bậc (đều ở yêu cầu có số năm), không ô nào cao hơn.

## 9. Mười ví dụ hybrid làm sai hoặc làm hỏng

1. **CV 08, ngày kinh nghiệm bị hỏng**: Gemini trả `"2022-05巧妙_endDate_null_fixer_placeholder"`, ngày bắt đầu rỗng.
2. **CV 08, việc đã nghỉ có kết thúc rỗng**: "Nhân viên hành chính nhân sự 09/2020 - 04/2022" ra bắt đầu rỗng, kết thúc rỗng.
3. **CV 07, thiếu kinh nghiệm**: không có "Thiết kế đồ họa — Truyền thông Ánh Dương, 06/2021 - 03/2023".
4. **CV 07, thiếu học vấn**: không có "Trường Đại học Kiến trúc TP. Hồ Chí Minh — Thiết kế đồ họa".
5. **CV 10, kinh nghiệm lặp**: "Nhân viên kinh doanh — Sao Mai" xuất hiện hai lần (T37b: gộp còn 1 mục).
6. **CV 01, thiếu ngành**: học vấn có trường nhưng ngành rỗng (CV ghi "Công nghệ thông tin" ở dòng riêng).
7. **JD 02 × CV 02, Node.js 2 năm ra Chưa chắc chắn**: việc hiện tại không ghi chữ Node.js (mục 7).
8. **JD 05 × CV 05, phân tích dữ liệu 2 năm ra Chưa chắc chắn**: chức danh tiếng Anh "Data Analyst" không được nhận là liên quan.
9. **CV 03, thừa Automation Testing**: còn nguyên vì từ điển chạy kèm (Gemini không trả kỹ năng này).
10. **JD 08 × CV 09, Chứng chỉ Kế toán trưởng Không tìm thấy**: Gemini không đọc mục Chứng chỉ thành dữ liệu dùng được.

## 10. Ghi chú về nhãn (KHÔNG sửa trong T37)

**CV 02, Automation Testing**: báo cáo T36b xếp là "bắt nhầm" vì chỉ tìm chữ tiếng Anh. Đọc toàn văn CV ở T37 thì mục kinh
nghiệm (dòng 28) có "Viết kiểm thử tự động cho các luồng nghiệp vụ chính", tức đây là **kỹ năng có thật** theo quy tắc C1 của
T36b. Nếu chủ dự án sửa nhãn, cả rule và hybrid cùng đổi: 82 đúng, 1 thừa, precision 98,8%. Bộ đo hiện vẫn chấm theo nhãn cũ.

**T37b**: chủ dự án duyệt, nhãn CV 02 đã thêm Automation Testing (82 nhãn). Số liệu trong file này chấm theo nhãn mới:
rule và hybrid cùng 82 đúng, 1 thừa, 0 thiếu, precision 98,8%.

## 11. Kiểm đầu ra LLM (T37b)

Lần chạy T37b-1 (`--cache-only`, cùng 10 phản hồi Gemini của T37, 0 lần gọi mạng). Nguồn: `run-info.json`, mục
`llmOutputChecks`. T37b-1: dạng ngày nhận `YYYY`, `YYYY-MM`, `YYYY-MM-DD` (cả chuỗi, năm 1950 tới năm hiện tại + 1); `YYYY`
chuẩn hóa thành `YYYY-01` kèm một dòng log NAM_UOC_LUONG.

| CV | Ngày sai dạng (NGAY_RAC) | Năm, tháng do hệ thống suy ra (NAM_UOC_LUONG) | Đang làm không có dấu hiệu (DANG_LAM) | Trùng lặp (TRUNG) | Cắt bớt (CAT) | Tổng |
|---|---|---|---|---|---|---|
| 01 | 1 | 0 | 0 | 0 | 0 | 1 |
| 02 | 3 | 0 | 0 | 0 | 0 | 3 |
| 03 | 0 | 2 | 0 | 0 | 0 | 2 |
| 04 | 0 | 2 | 0 | 0 | 0 | 2 |
| 05 | 2 | 0 | 0 | 0 | 0 | 2 |
| 06 | 0 | 2 | 0 | 0 | 0 | 2 |
| 07 | 1 | 0 | 0 | 0 | 0 | 1 |
| 08 | 3 | 0 | 0 | 0 | 0 | 3 |
| 09 | 3 | 0 | 0 | 0 | 0 | 3 |
| 10 | 0 | 0 | 0 | 1 | 0 | 1 |
| **Tổng** | **13** | **6** | **0** | **1** | **0** | **20** |

T37b (chỉ nhận `YYYY-MM` / `YYYY-MM-DD`): NGAY_RAC 19, gồm 6 trường chỉ có năm (CV 03, 04, 06), nay tính là NAM_UOC_LUONG.

Theo trường:

| Trường | Loại | Số lần | CV |
|---|---|---|---|
| Kinh nghiệm, ngày bắt đầu: chuỗi có chữ thừa sau ngày | NGAY_RAC | 10 | 01, 02 (2), 05 (2), 07, 08 (2), 09 (2) |
| Học vấn, ngày bắt đầu: chuỗi có chữ thừa sau ngày | NGAY_RAC | 3 | 02, 08, 09 |
| Học vấn, ngày bắt đầu / kết thúc: chỉ có năm (`YYYY`) | NAM_UOC_LUONG | 6 | 03 (2), 04 (2), 06 (2) |
| Kinh nghiệm / học vấn, ngày kết thúc: chuỗi có chữ thừa | NGAY_RAC | 0 | — |

Sáu trường NAM_UOC_LUONG: CV 03 `2017` → `2017-01`, `2021` → `2021-01`; CV 04 `2015` → `2015-01`, `2019` → `2019-01`; CV 06
`2015` → `2015-01`, `2019` → `2019-01`. Ngày học vấn lưu vào hồ sơ: CV 03 2017-01 → 2021-01 (ngày: NLP, dòng tên trường trong CV
không có ngày); CV 04, CV 06 2015-01 → 2019-12 (ngày: RULE, đọc từ dòng học vấn, ngày Gemini không dùng).

Thay đổi so với T37 ở kết quả bóc tách:

| Hạng mục | T37 | T37b |
|---|---|---|
| Kinh nghiệm hệ thống bóc ra | 18 | 17 |
| Kinh nghiệm thừa | 1 | 0 |
| Ngày học vấn CV 03 (CV ghi "2017 - 2021") | 2017-01 → 2021-12 (ngày: NLP) | T37b: rỗng → rỗng; T37b-1: 2017-01 → 2021-01 (ngày: NLP) |
| Kinh nghiệm: bắt đầu đúng / kết thúc đúng / "nay" đúng | 15/18, 16/18, 5/5 | 15/18, 16/18, 5/5 |
| Học vấn: bóc / trường đúng / ngành đúng | 9/10, 9/10, 8/10 | 9/10, 9/10, 8/10 |
| Đối chiếu đúng / yêu cầu có số năm đúng | 69/75, 2/7 | 69/75, 2/7 |
| Ma trận: TB đường chéo / TB ô khác | 83,4% / 4,3% | 83,4% / 4,3% |

- Bộ đo không chấm ngày học vấn; dòng CV 03 lấy từ `raw.json`.
- DANG_LAM = 0: lớp kiểm chỉ xét mục có ngày bắt đầu, không có ngày kết thúc và lấy ngày từ Gemini. Mục CV 08 "Nhân viên hành
  chính nhân sự" (09/2020 - 04/2022) có ngày bắt đầu rỗng (NGAY_RAC) nên không thuộc diện xét; ngày kết thúc vẫn rỗng,
  `experiences.csv` vẫn chấm Kết thúc Sai (như T37).
