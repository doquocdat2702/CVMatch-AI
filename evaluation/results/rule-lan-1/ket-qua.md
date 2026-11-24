# Kết quả đánh giá: chế độ rule (T36)

> **Lượt 1 (lưu để so sánh).** Đã có lượt 2 sau khi sửa bộ tách JD, seed và nhãn (T36b): xem `../rule/ket-qua.md`.
> Số liệu dưới đây giữ nguyên như lúc chạy lượt 1 (nhãn 74 kỹ năng, bộ tách JD cũ, seed 133 Skill).

Bộ dữ liệu: 10 CV và 8 mô tả công việc (JD) hư cấu trong `evaluation/dataset/`, nhãn đúng do chủ dự án đặt
(`dataset/cv/00_DOC_TRUOC_dap-an.md`, `dataset/jd/00_DOC_TRUOC_dap-an-JD.md`), chuyển sang `evaluation/ground-truth.json`
(chép nguyên số liệu, không sửa nhãn).

Chạy lại: `node evaluation/run-eval.js` (từ thư mục gốc repo). Chạy hai lần cho kết quả giống hệt từng byte
(`raw.json` và 4 file CSV). Thời gian chạy toàn bộ bộ đo khoảng 1,2–1,3 giây (`run-info.json`).

## 0. Cách đo

- `run-eval.js` gọi thẳng code của hệ thống: `text-extraction` (đọc PDF / DOCX), `hybrid.parser.parseCV` (chế độ rule),
  `requirement.extractor` + `requirement.classifier` + `normalizer.expandSkillName` (như
  `job.requirement.service.parseJobDescription`), `matcher.resolveEvidence` + `coverage.calculateCoverage` (như
  `matcher.matchJobWithCandidate`). Hồ sơ ứng viên và yêu cầu của tin được dựng trong bộ nhớ đúng như service sẽ lưu.
  Không qua HTTP, không qua tầng service ghi DB.
- Chỉ đọc bảng Skill (133 dòng) của DB test `cv_matching_test`. Số dòng của 11 bảng trước và sau khi chạy giống hệt.
  Không gọi mạng lần nào (mọi lệnh `fetch` bị chặn và đếm: 0 lần), không gọi Gemini.
- **So kỹ năng (B1)**: theo danh tính Skill. Tên trong nhãn tra ra Skill bằng `lookupSkillId` (name hoặc alias của bảng
  Skill); kỹ năng hệ thống dùng `skillId` đã gắn. Cùng Skill thì đúng; bên nào không tra ra Skill thì so tên đã chuẩn hóa.
  Ghép một-một: một kỹ năng hệ thống chỉ khớp một nhãn.
- **Ghép yêu cầu (B4, B5)**: (1) yêu cầu có số năm trong nhãn ghép với yêu cầu hệ thống có đúng số năm đó (câu "Tối thiểu
  N năm ..."); (2) còn lại ghép theo Skill hoặc tên đã chuẩn hóa trùng nhau; (3) chưa ghép được thì cho phép tên chứa nhau
  (hệ thống gọt "Có chứng chỉ Kế toán trưởng" thành "Kế toán trưởng", nhãn ghi "Chứng chỉ Kế toán trưởng"). Yêu cầu hệ
  thống không ghép được với nhãn nào là "thừa".
- **Coverage**: cột "hiển thị" là đúng con số hệ thống đưa ra cho nhà tuyển dụng (tính trên mọi yêu cầu tách được, kể cả
  yêu cầu thừa). Cột "trên yêu cầu có nhãn" chỉ đếm các yêu cầu đã ghép với nhãn, để so thẳng với coverage kỳ vọng.

## 1. Tóm tắt

| Hạng mục | Kết quả |
|---|---|
| B1 Bóc kỹ năng (micro) | Precision **89,0%**, Recall **98,7%**, F1 **93,6%** (73 đúng, 9 thừa, 1 thiếu; nhãn 74, hệ thống 82) |
| B1 Bóc kỹ năng (macro, trung bình 10 CV) | Precision 89,7%, Recall 99,0%, F1 94,0% |
| B2 Kinh nghiệm / học vấn | **0/18** và **0/10**: chế độ rule theo thiết kế không bóc hai loại này (giới hạn của phương pháp, không phải lỗi) |
| B3 Mục tiêu nghề nghiệp | Đúng **9/10** (lấy được 8/9 CV có mục tiêu; CV 10 không có mục tiêu, hệ thống không bịa) |
| B4 Tách yêu cầu JD | Hệ thống tách **92** yêu cầu, nhãn **60**; ghép được **60/60** (không thiếu yêu cầu nào), **32 thừa** (đều từ phần "Mô tả công việc") |
| B4 Phân loại Bắt buộc / Ưu tiên | **60/60 (100%)** trên các yêu cầu ghép được; 31 câu rule không phân loại được (đều là câu thừa, để Ưu tiên) |
| B4 Gắn Skill | 58/92 yêu cầu (63%); trên 60 yêu cầu có nhãn: 58/60 (thiếu "kiểm thử phần mềm", "Kế toán trưởng") |
| B4 Kiểm riêng | "Thành thạo HTML, CSS, JavaScript" ra đúng 3 yêu cầu: **đạt**. "CI/CD" ra đúng 1 yêu cầu, không có CI / CD riêng: **đạt** |
| B5 Trạng thái từng yêu cầu (10 cặp) | Đúng **68/75 (90,7%)**. Sai 7: 6 lần Có bằng chứng → Chưa chắc chắn, 1 lần Có bằng chứng → Không tìm thấy |
| B5 Coverage trên yêu cầu có nhãn | Khớp kỳ vọng 3/10 cặp (2 cặp lệch ngành và JD 01 × CV 01); 7 cặp thấp hơn kỳ vọng đúng 1 yêu cầu |
| B5 Coverage hiển thị cho nhà tuyển dụng | Thấp hơn nhiều: 45,5–71,4% ở 8 cặp cùng ngành (kỳ vọng 62,5–100%), vì yêu cầu thừa |
| B6 Ma trận 8 × 10 | Đường chéo cao nhất ở **8/8** hàng; trung bình đường chéo **53%**, các ô khác **3%**; 71/80 ô có số yêu cầu có bằng chứng khớp bảng kỳ vọng, 9 ô thấp hơn 1 bậc, **không ô nào cao hơn** |

## 2. B1: Bóc kỹ năng từ CV

| CV | Nhãn | Hệ thống | TP | FP | FN | Precision | Recall | F1 | Thừa (FP) | Thiếu (FN) |
|---|---|---|---|---|---|---|---|---|---|---|
| 01 | 7 | 8 | 7 | 1 | 0 | 87.5% | 100.0% | 93.3% | TOEIC | — |
| 02 | 10 | 10 | 9 | 1 | 1 | 90.0% | 90.0% | 90.0% | Automation Testing | Express |
| 03 | 7 | 8 | 7 | 1 | 0 | 87.5% | 100.0% | 93.3% | Automation Testing | — |
| 04 | 10 | 11 | 10 | 1 | 0 | 90.9% | 100.0% | 95.2% | System Administration | — |
| 05 | 8 | 10 | 8 | 2 | 0 | 80.0% | 100.0% | 88.9% | Tiếng Anh giao tiếp, IELTS | — |
| 06 | 8 | 8 | 8 | 0 | 0 | 100.0% | 100.0% | 100.0% | — | — |
| 07 | 9 | 10 | 9 | 1 | 0 | 90.0% | 100.0% | 94.7% | UI/UX | — |
| 08 | 6 | 7 | 6 | 1 | 0 | 85.7% | 100.0% | 92.3% | Quản lý hồ sơ | — |
| 09 | 6 | 7 | 6 | 1 | 0 | 85.7% | 100.0% | 92.3% | Thuế | — |
| 10 | 3 | 3 | 3 | 0 | 0 | 100.0% | 100.0% | 100.0% | — | — |
| **Micro** | 74 | 82 | 73 | 9 | 1 | 89.0% | 98.7% | 93.6% | | |
| **Macro** | | | | | | 89.7% | 99.0% | 94.0% | | |

Dòng gốc trong CV của từng kỹ năng thừa (cột `evidence` trong `raw.json`):

| CV | Kỹ năng thừa | Cụm / dòng trong CV | Loại |
|---|---|---|---|
| 01 | TOEIC | "TOEIC 700 (2025)" (mục chứng chỉ) | Có trong CV, nhãn không tính chứng chỉ ngoại ngữ |
| 02 | Automation Testing | "... teams that practice code review and automated testing." (câu mục tiêu) | Sai ngữ cảnh: mô tả môi trường mong muốn |
| 03 | Automation Testing | "... từng bước chuyển sang kiểm thử tự động." (câu mục tiêu) | Sai ngữ cảnh: mong muốn, chưa phải kỹ năng |
| 04 | System Administration | "Quản trị hệ thống Tháng 7/2019 - Tháng 4/2021" (chức danh ở mục kinh nghiệm) | Chức danh thành kỹ năng |
| 05 | Tiếng Anh giao tiếp, IELTS | "Tiếng Anh: IELTS 6.5" | Có trong CV, nhãn không tính ngoại ngữ |
| 07 | UI/UX | "Nhân viên Thiết kế UI/UX" (chức danh) | Chức danh thành kỹ năng |
| 08 | Quản lý hồ sơ | "Quản lý hồ sơ nhân sự và theo dõi hợp đồng lao động" (công việc ở mục kinh nghiệm) | Có trong CV, nhãn không tính |
| 09 | Thuế | "... báo cáo thuế, hướng tới vị trí Kế toán trưởng ..." (câu mục tiêu) | Sai ngữ cảnh: chữ "thuế" trong câu, Skill "Thuế" khác "Kế toán thuế" |

Các quy tắc chuẩn hóa được thử trong bộ dữ liệu đều chạy đúng: `JavaScript (ES6+)` → JavaScript, `Figma (cơ bản)` → Figma
(CV 01); `Excel (nâng cao)` → Excel (CV 05, 09); `TCP/IP` → Networking, `CI/CD` giữ nguyên một kỹ năng (CV 04); `QA` viết
hoa đứng riêng được nhận (CV 03, tra ra Skill "Quản lý chất lượng", xem mục 9).

## 3. B2: Kinh nghiệm và học vấn

| | Nhãn | Hệ thống |
|---|---|---|
| Kinh nghiệm | 18 | 0 |
| Học vấn | 10 | 0 |

Ở chế độ rule, `parseCV` không gọi NLP nên `experiences` và `educations` luôn rỗng (đúng thiết kế, tài liệu
`docs/cach-phan-tich-va-doi-chieu.md` mục 3). Đây là **giới hạn của phương pháp**, không phải lỗi. Rule vẫn tìm được các
khoảng thời gian trong CV (`dateRanges`, `totalYears`) nhưng không dựng thành mục kinh nghiệm để lưu.

## 4. B3: Mục tiêu nghề nghiệp

| CV | Nhãn | Tiêu đề trong CV (nhãn) | Hệ thống lấy được | Đúng / sai | Độ dài | Lý do (bộ tìm của rule) |
|---|---|---|---|---|---|---|
| 01 | Có | MỤC TIÊU NGHỀ NGHIỆP | Có | Đúng | 276 | tìm thấy |
| 02 | Có | Career Objective | Có | Đúng | 239 | tìm thấy |
| 03 | Có | Mục tiêu | Có | Đúng | 134 | tìm thấy |
| 04 | Có | ĐỊNH HƯỚNG NGHỀ NGHIỆP | Có | Đúng | 169 | tìm thấy |
| 05 | Có | Giới thiệu bản thân | Có | Đúng | 209 | tìm thấy |
| 06 | Có | không có tiêu đề | Không | Sai | 0 | NO_HEADING |
| 07 | Có | VỀ TÔI | Có | Đúng | 192 | tìm thấy |
| 08 | Có | MỤC TIÊU NGHỀ NGHIỆP | Có | Đúng | 156 | tìm thấy |
| 09 | Có | MỤC TIÊU CÔNG VIỆC | Có | Đúng | 157 | tìm thấy |
| 10 | Không | — | Không | Đúng | 0 | NO_HEADING |

- **CV 06**: đoạn giới thiệu nằm thẳng dưới phần liên hệ, không có tiêu đề nào trong danh sách, nên rule không lấy được
  (đúng như dự đoán trong file đáp án). Đây là trường hợp để so với hybrid ở T37.
- **CV 10**: không có mục tiêu; hệ thống trả rỗng, không lấy nhầm đoạn khác. Tính là đúng.
- **CV 07 (hai cột)**: đoạn lấy được sạch, đúng một đoạn "Nhà thiết kế giao diện với ba năm kinh nghiệm ...", không lẫn chữ
  của cột trái. Bảng chỉ chấm có / không; nội dung từng đoạn nằm trong `raw.json` (`cvs[].objective.text`). Đọc qua cả 8
  đoạn: đều là đúng đoạn mục tiêu của CV.

## 5. B4: Tách yêu cầu từ mô tả công việc

| JD | Nhãn (BB / ƯT) | Hệ thống (BB / ƯT) | Ghép được | Thiếu | Thừa | Phân loại đúng | Gắn Skill | Rule không phân loại được | Số năm đúng |
|---|---|---|---|---|---|---|---|---|---|
| 01 | 8 (6 / 2) | 11 (6 / 5) | 8/8 | 0 | 3 | 8/8 | 8/11 | 3 | 1/1 |
| 02 | 9 (7 / 2) | 13 (7 / 6) | 9/9 | 0 | 4 | 9/9 | 9/13 | 4 | 1/1 |
| 03 | 7 (5 / 2) | 12 (5 / 7) | 7/7 | 0 | 5 | 7/7 | 6/12 | 5 | 1/1 |
| 04 | 8 (6 / 2) | 13 (6 / 7) | 8/8 | 0 | 5 | 8/8 | 8/13 | 5 | 1/1 |
| 05 | 7 (5 / 2) | 7 (5 / 2) | 7/7 | 0 | 0 | 7/7 | 7/7 | 0 | 1/1 |
| 06 | 7 (5 / 2) | 12 (6 / 6) | 7/7 | 0 | 5 | 7/7 | 7/12 | 4 | 1/1 |
| 07 | 7 (5 / 2) | 13 (5 / 8) | 7/7 | 0 | 6 | 7/7 | 7/13 | 6 | 1/1 |
| 08 | 7 (5 / 2) | 11 (5 / 6) | 7/7 | 0 | 4 | 7/7 | 6/11 | 4 | 1/1 |
| **Tổng** | 60 | 92 | 60/60 | 0 | 32 | 60/60 | 58/92 | 31 | 8/8 |

- Mọi yêu cầu trong nhãn đều được tách ra, phân loại đúng Bắt buộc / Ưu tiên, số năm đúng ở cả 8 câu "Tối thiểu N năm".
- **32 yêu cầu thừa** đều đến từ 3 dòng của phần "Mô tả công việc" (phần này được đọc như yêu cầu). Câu có "và" hoặc dấu
  phẩy bị tách thành nhiều mảnh ("Xây dựng" / "duy trì quy trình triển khai tự động"). 31/32 câu thừa không có từ khóa nên
  để Ưu tiên; 1 câu bị xếp Bắt buộc (ví dụ 8). JD 05 không có câu thừa chỉ vì cả 3 câu mô tả đều dài hơn 12 từ nên bị
  `isUsableName` loại, không phải vì bộ tách nhận ra phần mô tả.
- Kiểm riêng: JD 01 "Thành thạo HTML, CSS, JavaScript" → HTML, CSS, JavaScript (3 yêu cầu). JD 04 "Yêu cầu sử dụng tốt
  CI/CD, Jenkins" → CI/CD, Jenkins; không có yêu cầu CI hay CD riêng.
- Yêu cầu có nhãn nhưng không gắn được Skill: "kiểm thử phần mềm" (JD 03, không có trong bảng Skill) và "Kế toán trưởng"
  (JD 08, chứng chỉ, không phải Skill).

## 6. B5: Đối chiếu 10 cặp có nhãn

| JD × CV | Kỳ vọng | Hệ thống trên yêu cầu có nhãn | Hệ thống hiển thị (mọi yêu cầu tách được) | Trạng thái đúng |
|---|---|---|---|---|
| 01 × 01 | 5/8 (62.5%) | 5/8 (62.5%) | 5/11 (45.5%) | 8/8 |
| 02 × 02 | 9/9 (100%) | 8/9 (88.9%) | 8/13 (61.5%) | 8/9 |
| 03 × 03 | 7/7 (100%) | 6/7 (85.7%) | 6/12 (50%) | 6/7 |
| 04 × 04 | 8/8 (100%) | 7/8 (87.5%) | 7/13 (53.8%) | 7/8 |
| 05 × 05 | 6/7 (85.7%) | 5/7 (71.4%) | 5/7 (71.4%) | 6/7 |
| 06 × 06 | 7/7 (100%) | 6/7 (85.7%) | 6/12 (50%) | 6/7 |
| 07 × 07 | 7/7 (100%) | 6/7 (85.7%) | 6/13 (46.2%) | 6/7 |
| 08 × 09 | 6/7 (85.7%) | 5/7 (71.4%) | 5/11 (45.5%) | 6/7 |
| 01 × 08 | 0/8 (0%) | 0/8 (0%) | 0/11 (0%) | 8/8 |
| 05 × 10 | 0/7 (0%) | 0/7 (0%) | 0/7 (0%) | 7/7 |

Ma trận nhầm lẫn (75 yêu cầu có nhãn của 10 cặp):

| Nhãn đúng \ Hệ thống | Có bằng chứng | Chưa chắc chắn | Không tìm thấy | Không tách được | Tổng |
|---|---|---|---|---|---|
| Có bằng chứng | 48 | 6 | 1 | 0 | 55 |
| Chưa chắc chắn | 0 | 1 | 0 | 0 | 1 |
| Không tìm thấy | 0 | 0 | 19 | 0 | 19 |

- Độ chính xác tổng: **68/75 = 90,7%**. Không có lỗi theo hướng "nâng" (Không tìm thấy / Chưa chắc chắn thành Có bằng
  chứng): hệ thống chỉ sai theo hướng thận trọng.
- 6/7 lỗi là yêu cầu có số năm (mục 7, ví dụ 1–2). Lỗi còn lại là "kiểm thử phần mềm" (ví dụ 3).
- Hai cặp lệch ngành (01 × 08, 05 × 10): 15/15 yêu cầu đúng Không tìm thấy, coverage 0%. Hệ thống không khớp bừa.
- Cặp 01 × 01 đúng 8/8 nhưng yêu cầu "React, tối thiểu 1 năm" ra Chưa chắc chắn vì hồ sơ **không có kinh nghiệm nào**
  (chế độ rule), không phải vì hệ thống đọc được kỳ thực tập 6 tháng. Đúng nhãn nhưng đúng do trùng hợp.
- Coverage hiển thị cho nhà tuyển dụng thấp hơn kỳ vọng nhiều hơn coverage trên yêu cầu có nhãn, vì các yêu cầu thừa
  (câu mô tả công việc) hầu như luôn Không tìm thấy mà vẫn nằm ở mẫu số.

## 7. Mười ví dụ hệ thống làm sai

1. **JD 02 × CV 02, "Tối thiểu 2 năm kinh nghiệm với Node.js"**: nhãn Có bằng chứng (kinh nghiệm từ 03/2023 tới nay), hệ
   thống Chưa chắc chắn. Nguyên nhân: chế độ rule không bóc kinh nghiệm, nên `checkYearsRequirement` không có kinh nghiệm
   liên quan để cộng số năm; chỉ có kỹ năng Node.js nên ra PARTIAL. Cùng nguyên nhân: Linux 2 năm (JD 04 × CV 04), phân
   tích dữ liệu 2 năm (JD 05 × CV 05), phân tích nghiệp vụ 2 năm (JD 06 × CV 06), Kế toán tổng hợp 3 năm (JD 08 × CV 09).
   Năm lỗi này chiếm 5/7 lỗi của B5 và 5/9 ô lệch ở ma trận 8 × 10 (4 ô còn lại cũng nằm ở yêu cầu có số năm: JD 01 ×
   CV 01 và JD 04 × CV 02 cùng nguyên nhân này, JD 07 × CV 07 là ví dụ 2, JD 03 × CV 03 là ví dụ 3).
2. **JD 07 × CV 07, "Tối thiểu 2 năm kinh nghiệm thiết kế giao diện"**: nhãn ghi yêu cầu là UI Design, Có bằng chứng; hệ
   thống gắn yêu cầu vào Skill **UI/UX** (vì "thiết kế giao diện" là alias của UI/UX trong bảng Skill) và ra Chưa chắc
   chắn (thiếu số năm như ví dụ 1). Bằng chứng hệ thống đưa ra là kỹ năng UI/UX mà chính nó bóc nhầm từ chức danh "Nhân
   viên Thiết kế UI/UX" (ví dụ 6 của mục B1). Nếu có kinh nghiệm thì yêu cầu này vẫn bám vào UI/UX chứ không phải UI Design.
3. **JD 03 × CV 03, "Tối thiểu 1 năm kinh nghiệm kiểm thử phần mềm"**: nhãn Có bằng chứng, hệ thống **Không tìm thấy** (lỗi
   duy nhất nặng hơn Chưa chắc chắn). Nguyên nhân: cụm "kiểm thử phần mềm" không phải name / alias của Skill nào (Manual
   Testing chỉ có "manual test", "kiểm thử thủ công", "test thủ công"), nên yêu cầu có `skillId = null`; tên yêu cầu không
   trùng từ nào với kỹ năng của hồ sơ, hồ sơ lại không có kinh nghiệm để tìm theo mô tả.
4. **CV 02, thiếu Express**: CV có cả Node.js và Express, nhãn tính 2 kỹ năng. Trong bảng Skill, "express" là alias của
   Node.js, bộ bóc từ điển lấy mỗi `skillId` một lần nên Express gộp vào Node.js. Hệ thống không thể ra 2 kỹ năng (xem mục 9).
   Ở chiều đối chiếu thì không ảnh hưởng: yêu cầu "Express" của JD 02 tra ra Skill Node.js và khớp.
5. **CV 03, thừa Automation Testing**: bắt cụm "kiểm thử tự động" trong câu mục tiêu "... từng bước chuyển sang kiểm thử tự
   động". Bộ bóc từ điển so cụm theo từng dòng, không hiểu ngữ cảnh "mong muốn sẽ làm" khác "đã biết làm". Tương tự CV 02:
   "automated testing" trong câu mô tả môi trường làm việc mong muốn.
6. **CV 09, thừa "Thuế"**: chữ "thuế" trong câu mục tiêu "phụ trách trọn bộ sổ sách và báo cáo thuế". Bảng Skill có Skill
   "Thuế" riêng (khác "Kế toán thuế"), cụm "thuế" đứng riêng nên khớp. Lỗi ngữ cảnh như ví dụ 5.
7. **CV 06, không lấy được mục tiêu nghề nghiệp**: đoạn giới thiệu không có tiêu đề, nằm ngay dưới phần liên hệ;
   `findObjective` chỉ nhận đoạn dưới tiêu đề trong danh sách nên trả `NO_HEADING`. Đã dự đoán trước trong file đáp án.
8. **JD 06, câu mô tả thành yêu cầu Bắt buộc**: dòng "Làm việc với khách hàng để thu thập và làm rõ yêu cầu trước khi nhóm
   phát triển bắt tay vào xây dựng" (phần Mô tả công việc) bị tách thành yêu cầu "khách hàng để thu thập" và phân loại
   **Bắt buộc** vì câu chứa chữ "yêu cầu" (từ khóa bắt buộc của bộ phân loại rule). Bộ tách đọc cả phần mô tả, cắt câu
   theo "và", còn bộ phân loại khớp từ khóa không xét nghĩa.
9. **JD 02 × CV 02, coverage hiển thị 8/13 (61,5%)** dù trên 9 yêu cầu thật là 8/9: bốn mảnh câu mô tả công việc ("Xây
   dựng", "Thiết kế cơ sở dữ liệu", "Viết tài liệu kỹ thuật", "tham gia rà soát mã nguồn trong nhóm") thành yêu cầu, đều
   Không tìm thấy, nằm ở mẫu số. Cả 8 cặp cùng ngành đều bị kéo xuống như vậy (trừ JD 05 không có câu thừa).
10. **JD 08 × CV 09, yêu cầu ảo có "bằng chứng"**: hai mảnh câu mô tả "lập báo cáo tài chính của công ty" và "quyết toán
    thuế theo đúng thời hạn quy định" ra **Chưa chắc chắn** (khớp một phần theo từ với kỹ năng Báo cáo tài chính và Thuế
    của hồ sơ). Cùng cặp, "Có chứng chỉ Kế toán trưởng là lợi thế" ra yêu cầu "Kế toán trưởng" không gắn Skill và Không
    tìm thấy, dù CV có chứng chỉ này ở mục Chứng chỉ (nhãn cũng ghi Không tìm thấy, xem mục 9).

## 8. B6: Ma trận 8 JD × 10 CV

Coverage hệ thống tính được (số có bằng chứng / số yêu cầu tách được); ô đậm là CV cùng ngành:

| JD \ CV | CV 01 | CV 02 | CV 03 | CV 04 | CV 05 | CV 06 | CV 07 | CV 08 | CV 09 | CV 10 |
|---|---|---|---|---|---|---|---|---|---|---|
| JD 01 | **5/11 (45.5%)** | 2/11 (18.2%) | 0/11 (0%) | 1/11 (9.1%) | 0/11 (0%) | 0/11 (0%) | 3/11 (27.3%) | 0/11 (0%) | 0/11 (0%) | 0/11 (0%) |
| JD 02 | 2/13 (15.4%) | **8/13 (61.5%)** | 0/13 (0%) | 3/13 (23.1%) | 0/13 (0%) | 0/13 (0%) | 0/13 (0%) | 0/13 (0%) | 0/13 (0%) | 0/13 (0%) |
| JD 03 | 0/12 (0%) | 0/12 (0%) | **6/12 (50%)** | 0/12 (0%) | 1/12 (8.3%) | 2/12 (16.7%) | 0/12 (0%) | 0/12 (0%) | 0/12 (0%) | 0/12 (0%) |
| JD 04 | 1/13 (7.7%) | 2/13 (15.4%) | 0/13 (0%) | **7/13 (53.8%)** | 0/13 (0%) | 0/13 (0%) | 0/13 (0%) | 0/13 (0%) | 0/13 (0%) | 0/13 (0%) |
| JD 05 | 0/7 (0%) | 0/7 (0%) | 1/7 (14.3%) | 0/7 (0%) | **5/7 (71.4%)** | 1/7 (14.3%) | 0/7 (0%) | 0/7 (0%) | 0/7 (0%) | 0/7 (0%) |
| JD 06 | 0/12 (0%) | 0/12 (0%) | 1/12 (8.3%) | 0/12 (0%) | 1/12 (8.3%) | **6/12 (50%)** | 0/12 (0%) | 0/12 (0%) | 0/12 (0%) | 0/12 (0%) |
| JD 07 | 1/13 (7.7%) | 0/13 (0%) | 0/13 (0%) | 0/13 (0%) | 0/13 (0%) | 0/13 (0%) | **6/13 (46.2%)** | 0/13 (0%) | 0/13 (0%) | 0/13 (0%) |
| JD 08 | 0/11 (0%) | 0/11 (0%) | 0/11 (0%) | 0/11 (0%) | 1/11 (9.1%) | 0/11 (0%) | 0/11 (0%) | 1/11 (9.1%) | **5/11 (45.5%)** | 0/11 (0%) |

| JD | CV cùng ngành | Coverage đường chéo | Cao nhất các ô khác | Trung bình các ô khác | Đường chéo cao nhất hàng |
|---|---|---|---|---|---|
| 01 | 01 | 45.5% | 27.3% | 6.1% | Có |
| 02 | 02 | 61.5% | 23.1% | 4.3% | Có |
| 03 | 03 | 50% | 16.7% | 2.8% | Có |
| 04 | 04 | 53.8% | 15.4% | 2.6% | Có |
| 05 | 05 | 71.4% | 14.3% | 3.2% | Có |
| 06 | 06 | 50% | 8.3% | 1.8% | Có |
| 07 | 07 | 46.2% | 7.7% | 0.9% | Có |
| 08 | 09 | 45.5% | 9.1% | 2% | Có |

- Ở cả 8 hàng, CV cùng ngành có coverage cao nhất, cách xa các ô khác (trung bình 53% so với 3%).
- So số yêu cầu có bằng chứng với bảng kỳ vọng mục 2 của file đáp án JD: 71/80 ô bằng đúng; 9 ô thấp hơn đúng 1 bậc,
  đều ở yêu cầu có số năm (JD 01 × CV 01, 02 × 02, 03 × 03, 04 × 02, 04 × 04, 05 × 05, 06 × 06, 07 × 07, 08 × 09). Bảng
  kỳ vọng mục 2 chưa tính số năm nên 8 ô lệch là đúng như file đáp án đã lưu ý; riêng JD 03 × CV 03 lệch vì "kiểm thử phần
  mềm" không gắn được Skill (mục 7, ví dụ 3).
  **Không ô nào hệ thống cho có bằng chứng nhiều hơn kỳ vọng**, tức không có khớp bừa giữa các ngành.
- Ô lệch ngành có bằng chứng đều là kỹ năng chung thật sự có trong CV (Git, TypeScript, SQL, Excel, Figma...).

## 9. Những chỗ nghi nhãn có vấn đề (KHÔNG sửa, chờ chủ dự án quyết)

1. **CV 02: "Node.js" và "Express" là 2 nhãn nhưng là MỘT Skill trong từ điển** (`express` là alias của Node.js). Hệ thống
   không thể trả 2 kỹ năng, nên recall của CV 02 tối đa 9/10. Hoặc nhãn gộp thành một, hoặc seed tách Express thành Skill
   riêng; cả hai đều là quyết định của chủ dự án.
2. **CV 03: nhãn "QA" tra ra Skill "Quản lý chất lượng"** (alias: qa, qc, quality control, iso 9001 — nhóm quản lý chất
   lượng). Bộ đo tính là đúng vì cùng Skill, nhưng ý nghĩa trong CV tester là QA phần mềm. Nếu muốn QA phần mềm là kỹ năng
   riêng thì cần đổi nhãn hoặc seed.
3. **Phạm vi nhãn kỹ năng**: 6/9 kỹ năng thừa là cụm có thật trong CV và có trong bảng Skill nhưng nhãn không tính:
   TOEIC (CV 01), Tiếng Anh giao tiếp và IELTS (CV 05), System Administration từ chức danh "Quản trị hệ thống" 2019–2021
   (CV 04), UI/UX từ chức danh (CV 07), Quản lý hồ sơ từ "Quản lý hồ sơ nhân sự" ở mục kinh nghiệm (CV 08). Nếu nhãn tính
   các mục này thì precision micro là 79/82 (96,3%). Bộ đo giữ nguyên nhãn, tính 6 mục này là thừa.
4. **JD 03, 06, 07: nhãn ghi yêu cầu có số năm bằng tên Skill khác với chữ trong JD**: "Manual Testing (tối thiểu 1 năm)"
   cho câu "kiểm thử phần mềm", "Business Analysis" cho "phân tích nghiệp vụ", "UI Design" cho "thiết kế giao diện". Bảng
   Skill có alias cho "phân tích nghiệp vụ" (Business Analysis), nhưng "thiết kế giao diện" thuộc UI/UX còn "kiểm thử phần
   mềm" không thuộc Skill nào. Nhãn ngầm giả định một cách ánh xạ mà từ điển hiện không có. Bộ đo ghép theo số năm nên
   vẫn chấm được.
5. **JD 08 × CV 09, "Chứng chỉ Kế toán trưởng" nhãn Không tìm thấy**: ghi chú của chính nhãn nói "CV CÓ chứng chỉ này" và
   nhãn được đặt theo dự đoán hệ thống sẽ bỏ sót. Đây là nhãn theo **hành vi dự đoán của hệ thống**, không phải theo sự
   thật. Nếu nhãn theo sự thật (Có bằng chứng) thì đây là một lỗi nữa của hệ thống (độ chính xác B5 thành 67/75).
6. Coverage kỳ vọng của JD 01 × CV 01 ghi "5/8 (63%)", tính đúng là 62,5% (chỉ là làm tròn, không ảnh hưởng).

## 10. Những chỗ chế độ rule không làm được (để T37 so với hybrid)

| Hạng mục | Rule | Ghi chú cho T37 |
|---|---|---|
| Kinh nghiệm, học vấn | 0/18, 0/10 | Hybrid bóc bằng Gemini; cần chấm số mục và ngày tháng (6 kiểu viết ngày trong bộ CV) |
| Yêu cầu có số năm | 7 yêu cầu có số năm mà nhãn là Có bằng chứng: rule đúng 0/7 (6 Chưa chắc chắn, 1 Không tìm thấy) | Hybrid có kinh nghiệm nên có thể cộng số năm; JD 01 × CV 01 (thực tập 6 tháng) phải vẫn là Chưa chắc chắn |
| Mục tiêu không có tiêu đề | CV 06 không lấy được | Gemini trả `objective` |
| Ngữ cảnh câu | Bắt kỹ năng trong câu mục tiêu / mong muốn (CV 02, 03, 09), chức danh thành kỹ năng (CV 04, 07) | Hybrid vẫn chạy bộ từ điển rồi gộp, nên các kỹ năng thừa này **vẫn còn** ở hybrid; cần đo xem Gemini thêm hay bớt |
| Kỹ năng ngoài từ điển | Không bóc được (vd chứng chỉ Kế toán trưởng) | Gemini có thể trả, nhưng `skillId = null`, chỉ ghép theo tên |
| Họ tên, tiêu đề hồ sơ | Không bóc (chỉ lấy từ NLP) | Không nằm trong nhãn, không chấm |
| Tách yêu cầu JD | 32 yêu cầu thừa từ phần mô tả, 1 câu mô tả xếp Bắt buộc | **Hybrid KHÔNG đổi bộ tách** (chỉ hỏi Gemini phân loại các câu rule không quyết được), nên số yêu cầu thừa sẽ giữ nguyên; chỉ loại của 31 câu thừa có thể đổi |
| Tên yêu cầu ngoài từ điển | "kiểm thử phần mềm" không gắn Skill → Không tìm thấy | Bộ tách JD giống nhau ở hai chế độ; muốn sửa phải thêm alias (quyết định seed) |
