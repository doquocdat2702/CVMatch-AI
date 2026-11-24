# Báo cáo đánh giá: so sánh rule, nlp, hybrid (T38)

Tài liệu số liệu cho chương đánh giá. Mọi con số chép nguyên từ các file trong `evaluation/results/` và
`evaluation/ground-truth.json`, không tính lại, không làm tròn lại. Dưới mỗi bảng có dòng **Nguồn**. Số thập phân giữ đúng
dạng trong file nguồn (vd `0.988` trong file JSON, `98.8%` trong file Markdown).

Các lần chạy dùng ở đây:

| Thư mục | Chế độ | Thời điểm chạy (`ranAt`) | Gọi mạng thật | Đọc cache |
|---|---|---|---|---|
| `results/rule-lan-1/` | rule, lượt 1 (T36) | 2026-11-23T08:58:22.293Z | 0 | — |
| `results/rule/` | rule (sau T37b) | 2026-11-24T11:34:45.585Z | 0 | 0 |
| `results/hybrid/` | hybrid (sau T37b, đọc cache) | 2026-11-24T11:34:55.607Z | 0 | 10 |
| `results/hybrid/run-info-goi-that.json` | hybrid, lần gọi Gemini thật (T37) | 2026-11-23 (`calledAt` của 10 lần gọi) | 10 | — |
| `results/t37c/rule/` | rule | 2026-11-24T13:29:15.981Z | 0 | 0 |
| `results/t37c/nlp/` | nlp (chỉ trong bộ đo) | 2026-11-24T13:29:21.828Z | 0 | 10 |
| `results/t37c/hybrid/` | hybrid | 2026-11-24T13:29:26.807Z | 0 | 10 |

Nguồn: `run-info.json` của từng thư mục; `hybrid/run-info-goi-that.json`.

---

## 1. Cách đánh giá

### 1.1 Bộ dữ liệu

- 10 CV hư cấu (`evaluation/dataset/cv/`): 7 PDF, 3 DOCX, 7 ngành, 6 kiểu viết ngày, 1 CV hai cột (CV 07), 2 CV không có
  mục tiêu nghề nghiệp (`dataset/cv/00_DOC_TRUOC_dap-an.md`, mục 1). Tên người, công ty, email, số điện thoại do máy sinh,
  không có thật.
- 8 mô tả công việc (JD) hư cấu (`evaluation/dataset/jd/`), 60 yêu cầu có nhãn.
- 10 cặp JD × CV có nhãn trạng thái từng yêu cầu, tổng 75 yêu cầu có nhãn.
- Ma trận 8 JD × 10 CV (80 cặp) dùng để xem cột CV cùng ngành có cao nhất hàng không.

| Tổng nhãn (`ground-truth.json` → `totals`) | Giá trị |
|---|---|
| skills | 82 |
| experiences | 18 |
| educations | 10 |
| cvsWithObjective | 9 |
| labeledPairs | 10 |
| jdRequirements | 60 |

Nguồn: `evaluation/ground-truth.json` (`totals`); 75 yêu cầu có nhãn của 10 cặp: `results/rule/raw.json` → `summary.pairs.total`.

### 1.2 Nguồn nhãn của từng loại trường

| Trường | Nhãn | Nguồn nhãn | Ghi chú |
|---|---|---|---|
| email, phone | `cvs[].email`, `cvs[].phone` | Chủ dự án duyệt, đối chiếu với nguồn sinh CV, 10/10 khớp (T37c, `changes` D1) | phone lưu nguyên văn; so phần chữ số. Email so không phân biệt hoa thường |
| skills | `cvs[].skills` (82) | `dataset/cv/00_DOC_TRUOC_dap-an.md` mục 2, chủ dự án đặt; sửa có duyệt ở T36b (C1–C5) và T37b (B2) | So theo danh tính Skill (`lookupSkillId`) hoặc tên đã chuẩn hóa, không phân biệt hoa thường |
| experiences | `cvs[].experiences` (18, position + companyName) | Trích trực tiếp từ script sinh 10 CV (`gen_cv.py`), chủ dự án duyệt (T37c, `changes` D2) | So cặp position + companyName, bỏ qua hoa thường và khoảng trắng dư |
| educations | `cvs[].educations` (10, school) | Như experiences (T37c, D2) | So tên trường, bỏ qua hoa thường và khoảng trắng dư |
| Ngày kinh nghiệm, ngành học | `evaluation/reference-details.json` | Bảng chép từ văn bản CV do bộ trích chữ đọc (T37); bảng tham chiếu này đã được đối chiếu với `gen_cv.py` — script sinh ra 10 CV — ở T37c, kết quả 0 chỗ lệch, kể cả ngành học và thời gian nguyên văn | Chỉ dùng cho các dòng "ngày bắt đầu / kết thúc / ngành" ở mục 2.3. Ngày dạng YYYY-MM trong bảng do T37 chuyển từ thời gian nguyên văn đó |
| Mục tiêu nghề nghiệp | `cvs[].hasObjective` | `00_DOC_TRUOC_dap-an.md` mục 3 | Chỉ chấm có / không |
| Yêu cầu JD | `jds[].required`, `jds[].preferred` | `dataset/jd/00_DOC_TRUOC_dap-an-JD.md` mục 1 | |
| Trạng thái 75 yêu cầu của 10 cặp | `pairs` | `00_DOC_TRUOC_dap-an-JD.md` mục 3 | |
| Ma trận kỳ vọng 8 × 10 | `expectedMatrix` | `00_DOC_TRUOC_dap-an-JD.md` mục 2 | Ghi trong file: "mức trần lý thuyết, KHÔNG phải nhãn chính thức, chưa tính số năm" |

Nguồn: `evaluation/ground-truth.json` (`_ghiChu`, `changes`); `evaluation/reference-details.json` (`_ghiChu`).

### 1.3 Bộ chạy

- `evaluation/run-eval.js` gọi thẳng code của hệ thống:
  - trích chữ: `text-extraction`;
  - phân tích CV: `hybrid.parser.parseCV`;
  - tách và phân loại JD: `requirement.extractor`, `requirement.classifier`;
  - chuẩn hóa: `normalizer`;
  - đối chiếu: `matcher.resolveEvidence`, `coverage.calculateCoverage`.
- Không qua HTTP, không qua tầng service ghi DB.
- Chỉ đọc bảng Skill của DB test `cv_matching_test`. Bộ chạy đếm số dòng 11 bảng trước và sau khi chạy; mọi lần chạy ở
  bảng đầu tài liệu đều có `dbUnchanged: true`.
- Gemini: 10 phản hồi thật lưu ở `evaluation/cache/` (lần gọi ngày 23/11/2026). Các lần chạy sau đọc lại cache, không
  gọi mạng.
- **Chế độ nlp** chỉ có trong bộ đo (`--mode=nlp`); biến `NLP_MODE` của hệ thống vẫn chỉ nhận rule | hybrid. Kết quả
  Gemini không gộp với kết quả rule; vẫn đi qua lớp kiểm đầu ra LLM như hybrid. Chế độ này **không phải nlp thuần**: xem
  mục 6.4.

### 1.4 Cách tính P / R / F1

Bộ chạy tự viết công thức, không dùng thư viện đánh giá (`run-eval.js: prf`):

- Precision = TP / (TP + FP). Không xác định (`null`) khi TP + FP = 0, tức hệ thống không trả giá trị nào.
- Recall = TP / (TP + FN).
- F1 = 2 · P · R / (P + R). Bằng 0 khi TP = 0.
- Cộng TP / FP / FN của 10 CV rồi mới tính (micro) cho từng trường.

---

## 2. Chỉ số theo từng trường

### 2.1 Bảng chính: 3 chế độ, 5 trường

| Trường | Chế độ | TP | FP | FN | Precision | Recall | F1 |
|---|---|---|---|---|---|---|---|
| email | rule | 10 | 0 | 0 | 1 | 1 | 1 |
| email | nlp | 0 | 0 | 10 | null | 0 | 0 |
| email | hybrid | 10 | 0 | 0 | 1 | 1 | 1 |
| phone | rule | 10 | 0 | 0 | 1 | 1 | 1 |
| phone | nlp | 0 | 0 | 10 | null | 0 | 0 |
| phone | hybrid | 10 | 0 | 0 | 1 | 1 | 1 |
| skills | rule | 82 | 1 | 0 | 0.988 | 1 | 0.9939 |
| skills | nlp | 74 | 0 | 8 | 1 | 0.9024 | 0.9487 |
| skills | hybrid | 82 | 1 | 0 | 0.988 | 1 | 0.9939 |
| experiences | rule | 0 | 0 | 18 | null | 0 | 0 |
| experiences | nlp | 17 | 0 | 1 | 1 | 0.9444 | 0.9714 |
| experiences | hybrid | 17 | 0 | 1 | 1 | 0.9444 | 0.9714 |
| educations | rule | 0 | 0 | 10 | null | 0 | 0 |
| educations | nlp | 9 | 0 | 1 | 1 | 0.9 | 0.9474 |
| educations | hybrid | 9 | 0 | 1 | 1 | 0.9 | 0.9474 |

Nguồn: `results/t37c/rule/metrics.json`, `results/t37c/nlp/metrics.json`, `results/t37c/hybrid/metrics.json` → `fields`.

Đọc bảng theo từng hàng trường, không cộng các trường lại:

- **email, phone ở chế độ nlp bằng 0 vì prompt không hỏi hai trường này**, không phải vì LLM đọc sai (mục 6.5). Trong
  hệ thống, email và số điện thoại do rule bóc ở cả hai chế độ thật. Câu này có ghi trong `t37c/nlp/metrics.json`
  (`fields.email.note`, `fields.phone.note`).
- **experiences, educations ở chế độ rule bằng 0 vì chế độ rule theo thiết kế không bóc hai loại này**
  (`docs/cach-phan-tich-va-doi-chieu.md` mục 3), không phải lỗi từng mục (mục 6.6).
- **skills, nlp 74 / 0 / 8**: Gemini chỉ trả kỹ năng ở mục Kỹ năng của CV. 8 nhãn thiếu nằm ở chỗ khác trong CV (mục 3.2).
  Ở hybrid, 8 kỹ năng này do bộ từ điển (rule) bắt được, nên skills của hybrid bằng của rule.
- **experiences, educations, nlp và hybrid trùng nhau** (17 / 0 / 1 và 9 / 0 / 1): hai loại này chỉ Gemini bóc, hybrid
  không có nguồn nào khác cho chúng.

### 2.2 Macro trong metrics.json: không dùng để so 3 chế độ

`metrics.json` có trường `macro` (trung bình 5 trường). Báo cáo này **không dùng** con số đó để so 3 chế độ, vì ba con số
không đo trên cùng một phạm vi:

- Ở rule, 2 trong 5 trường bằng 0 do giới hạn thiết kế (không bóc kinh nghiệm, học vấn).
- Ở nlp, 2 trường khác bằng 0 do phạm vi prompt (không hỏi email, số điện thoại).
- Ở hybrid, cả 5 trường đều được bóc.
- Macro precision chỉ lấy trung bình trên các trường có precision xác định (`macro.precisionFields`): rule 3 trường
  (email, phone, skills), nlp 3 trường khác (skills, experiences, educations), hybrid đủ 5 trường.

So sánh chỉ làm theo từng trường như bảng 2.1.

Nguồn: `results/t37c/*/metrics.json` → `macro.fields`, `macro.precisionFields`.

### 2.3 Hạng mục chấm thêm (ngoài 5 trường)

Chỉ có cho rule và hybrid; các file của chế độ nlp (`t37c/nlp/`) không chấm những hạng mục này.

| Hạng mục | rule | hybrid | Nhãn so |
|---|---|---|---|
| Kinh nghiệm hệ thống bóc ra (nhãn 18) | 0 | 17 | `ground-truth.json` |
| Kinh nghiệm: chức danh đúng / công ty đúng | 0 / 0 | 17 / 17 | `reference-details.json` |
| Kinh nghiệm: ngày bắt đầu đúng (/18) | 0 | 15 | `reference-details.json` |
| Kinh nghiệm: ngày kết thúc đúng (/18) | 0 | 16 | `reference-details.json` |
| Kinh nghiệm: đúng cả 4 trường (/18) | 0 | 15 | `reference-details.json` |
| Kinh nghiệm: "nay" hiểu đúng (/5) | 0 | 5 | `reference-details.json` |
| Kinh nghiệm: mục thừa | 0 | 0 | |
| Học vấn: bóc ra / trường đúng / ngành đúng (/10) | 0 / 0 / 0 | 9 / 9 / 8 | ngành: `reference-details.json` |
| Mục tiêu nghề nghiệp đúng (/10) | 9 | 10 | `ground-truth.json` (`hasObjective`) |

Nguồn: `results/rule/raw.json`, `results/hybrid/raw.json` → `summary.experiences`, `summary.educations`,
`summary.objective`. Về `reference-details.json`: bảng tham chiếu này đã được đối chiếu với `gen_cv.py` — script sinh ra 10 CV — ở T37c, kết quả 0 chỗ lệch, kể cả ngành học và thời gian nguyên văn.

Nguyên nhân có trong dữ liệu:

- **Ngày tháng của hybrid** phần lớn do rule đọc: hàm `resolveExperienceDates` ưu tiên khoảng thời gian rule tìm thấy
  trong đoạn evidence Gemini trích, cột "Nguồn ngày" của `results/hybrid/experiences.csv` ghi RULE hoặc NLP cho từng mục.
  Hai mục lấy ngày từ Gemini (CV 08) có ngày bắt đầu sai (`results/hybrid/ket-qua.md` mục 3).
- **Mục tiêu**: chênh 1 là CV 06, CV không có tiêu đề mục tiêu; rule trả `NO_HEADING`, hybrid lấy được
  (`results/hybrid/ket-qua.md` mục 5).
- **Ngành học sai 1** (hybrid): CV 01, ngành nằm ở dòng riêng dưới tên trường, Gemini trả rỗng (`results/hybrid/ket-qua.md`
  mục 4, mục 9 ví dụ 6).

### 2.4 Kỹ năng: phần thay đổi do sửa nhãn

Hệ thống ra cùng 83 kỹ năng ở hai mốc "Sau A1 + B (seed)" và "T37b", nhưng precision tăng từ 89.2% lên 98.8%. Giữa hai
mốc đó chỉ có nhãn thay đổi: 74 → 81 nhãn ở T36b, rồi 81 → 82 ở T37b.

| Mốc (rule) | Số nhãn | TP / FP / FN | Precision (micro) | Recall (micro) | F1 (micro) |
|---|---|---|---|---|---|
| Lượt 1 (T36) | 74 | 73 / 9 / 1 | 89.0% | 98.7% | 93.6% |
| Sau A1 (tách JD) | 74 | 73 / 9 / 1 | 89.0% | 98.7% | 93.6% |
| Sau A1 + B (seed) | 74 | 74 / 9 / 0 | 89.2% | 100.0% | 94.3% |
| Lượt 2 (sửa nhãn, T36b) | 81 | 81 / 2 / 0 | 97.6% | 100.0% | 98.8% |
| T37b (nhãn CV 02) | 82 | 82 / 1 / 0 | 98.8% | 100.0% | 99.4% |

Nguồn: `results/rule/ket-qua.md` mục 2 (bảng "Lượt 1 so với lượt 2"); số kỹ năng hệ thống trả ra 82 ở lượt 1
(`results/rule-lan-1/raw.json` → `summary.skills.systemTotal`) và 83 sau T37b (`results/rule/raw.json` →
`summary.skills.systemTotal`).

Thay đổi duy nhất về phía hệ thống trong bảng trên là bước B (seed): Express thành Skill riêng, recall lên 100%
(`results/rule/ket-qua.md` mục 2, "Phần thay đổi do sửa seed").

---

## 3. Phân loại lỗi

### 3.1 Số lỗi theo 5 nhóm

| Nhóm lỗi | Định nghĩa trong bộ chạy | rule | nlp | hybrid |
|---|---|---|---|---|
| MISSING_INFORMATION | Nhãn có, hệ thống không ra, chuỗi KHÔNG có trong rawText | 0 | 0 | 0 |
| FALSE_NEGATIVE | Nhãn có, hệ thống không ra, chuỗi CÓ trong rawText | 28 | 30 | 2 |
| FALSE_POSITIVE | Hệ thống ra thông tin không có trong rawText | 0 | 0 | 0 |
| INCORRECT_NORMALIZATION | Hệ thống ra Skill khác cùng gốc tên với một nhãn bị thiếu | 0 | 0 | 0 |
| SEMANTIC_AMBIGUITY | Không thuộc 4 nhóm trên, có câu trích từ rawText làm căn cứ | 1 | 0 | 1 |

Nguồn: `results/t37c/*/metrics.json` → `errorCounts`; từng lỗi ở `results/t37c/*/errors.json`.

Cách tìm chuỗi trong rawText (chủ dự án duyệt ở T37c): email, phone, chức danh, công ty, trường tìm theo nguyên chuỗi
(bỏ qua hoa thường, khoảng trắng dư; số điện thoại theo phần chữ số). Kỹ năng tìm theo tên nhãn và tên / alias của Skill
trong bảng Skill. Chuỗi tìm thấy ghi ở `matchedString`, dòng chứa nó ở `rawTextQuote`.

### 3.2 Lỗi theo trường

| Trường | rule | nlp | hybrid |
|---|---|---|---|
| email | 0 | 10 FALSE_NEGATIVE | 0 |
| phone | 0 | 10 FALSE_NEGATIVE | 0 |
| skills | 1 SEMANTIC_AMBIGUITY | 8 FALSE_NEGATIVE | 1 SEMANTIC_AMBIGUITY |
| experiences | 18 FALSE_NEGATIVE | 1 FALSE_NEGATIVE | 1 FALSE_NEGATIVE |
| educations | 10 FALSE_NEGATIVE | 1 FALSE_NEGATIVE | 1 FALSE_NEGATIVE |

Nguồn: `results/t37c/*/metrics.json` → `errorCountsByField`.

Chi tiết từng lỗi (chép từ `errors.json`):

- **rule, 28 FALSE_NEGATIVE**: 18 kinh nghiệm và 10 học vấn. Đây là giới hạn thiết kế của chế độ rule, không phải lỗi
  của từng mục (mục 6.6).
- **nlp, 8 FALSE_NEGATIVE ở skills**:

  | CV | Nhãn | matchedString | rawTextQuote |
  |---|---|---|---|
  | 01 | TOEIC | TOEIC | TOEIC 700 (2025) |
  | 02 | Automation Testing | automated testing | teams that practice code review and automated testing. |
  | 04 | System Administration | quan tri he thong | Quản trị hệ thống Tháng 7/2019 - Tháng 4/2021 |
  | 05 | Tiếng Anh giao tiếp | tieng anh | Tiếng Anh: IELTS 6.5 |
  | 05 | IELTS | IELTS | Tiếng Anh: IELTS 6.5 |
  | 07 | UI/UX | UI/UX | Nhân viên Thiết kế UI/UX |
  | 08 | Quản lý hồ sơ | Quản lý hồ sơ | Quản lý hồ sơ nhân sự và theo dõi hợp đồng lao động |
  | 09 | Thuế | Thuế | cáo thuế, hướng tới vị trí Kế toán trưởng trong ba năm tới. |

  Nguồn: `results/t37c/nlp/errors.json`. `rawTextQuote` là dòng đầu tiên trong văn bản chứa chuỗi tìm thấy, chỉ để chứng
  minh chuỗi có trong văn bản. Căn cứ của nhãn là câu trích `trichDan` trong `evaluation/reference-details.json` (mục
  `skills`); với CV 02 đó là "Viết kiểm thử tự động cho các luồng nghiệp vụ chính", với CV 09 là "Kê khai và quyết toán thuế
  giá trị gia tăng, thuế thu nhập doanh nghiệp đúng hạn".
- **nlp, 10 email + 10 phone FALSE_NEGATIVE**: chuỗi có trong văn bản, prompt không hỏi (mục 6.5). Mỗi dòng trong
  `t37c/nlp/errors.json` có trường `note` ghi rõ điều này.
- **nlp và hybrid, 1 kinh nghiệm + 1 học vấn FALSE_NEGATIVE**, đều ở CV 07 (`CV_07_UIUX_hai_cot.pdf`, CV hai cột):

  | Trường | Nhãn | rawTextQuote |
  |---|---|---|
  | experiences | Thiết kế đồ họa — Công ty TNHH Truyền thông Ánh Dương | Công ty TNHH Truyền thông Ánh Dương |
  | educations | Trường Đại học Kiến trúc TP. Hồ Chí Minh | Trường Đại học Kiến trúc TP. Hồ Chí Minh 2017 - 2021 |

  Nguồn: `results/t37c/hybrid/errors.json`, `results/t37c/nlp/errors.json`. Chuỗi có trong văn bản trích ra; Gemini trả
  1/2 kinh nghiệm và 0/1 học vấn của CV này, phản hồi kết thúc bình thường (`STOP`) (`results/hybrid/ket-qua.md` mục 3).
- **rule và hybrid, 1 SEMANTIC_AMBIGUITY**: CV 03, hệ thống ra "Automation Testing", nhãn không có.
  - `matchedString`: "kiểm thử tự động".
  - `rawTextQuote`: "Mong muốn làm việc trong nhóm QA của một công ty phần mềm, tập trung vào kiểm thử chức năng và từng
    bước chuyển sang kiểm thử tự động." Đây là câu mục tiêu, nói về nguyện vọng.
  - Đối chiếu: ở CV 02, nhãn Automation Testing dựa trên câu "Viết kiểm thử tự động cho các luồng nghiệp vụ chính" ở mục
    kinh nghiệm, tức việc đã làm (`ground-truth.json`, `changes` T37b-B2).
  - Bộ từ điển so cụm theo dòng nên không phân biệt hai trường hợp; Gemini không trả kỹ năng này ở cả hai CV
    (`results/hybrid/ket-qua.md` mục 2).

  Nguồn: `results/t37c/rule/errors.json`, `results/t37c/hybrid/errors.json`.

---

## 4. Mô tả công việc (JD) và ma trận

Phần này chỉ có số liệu của rule và hybrid (`results/rule/`, `results/hybrid/`). Các file của chế độ nlp (`t37c/nlp/`)
không chấm JD, đối chiếu hay ma trận.

### 4.1 Tách yêu cầu và phân loại Bắt buộc / Ưu tiên

| JD | Nhãn (BB / ƯT) | Hệ thống (BB / ƯT) | Ghép được | Thiếu | Thừa | Phân loại đúng | Gắn Skill | Rule không phân loại được | Số năm đúng |
|---|---|---|---|---|---|---|---|---|---|
| 01 | 8 (6 / 2) | 8 (6 / 2) | 8/8 | 0 | 0 | 8/8 | 8/8 | 0 | 1/1 |
| 02 | 9 (7 / 2) | 9 (7 / 2) | 9/9 | 0 | 0 | 9/9 | 9/9 | 0 | 1/1 |
| 03 | 7 (5 / 2) | 7 (5 / 2) | 7/7 | 0 | 0 | 7/7 | 7/7 | 0 | 1/1 |
| 04 | 8 (6 / 2) | 8 (6 / 2) | 8/8 | 0 | 0 | 8/8 | 8/8 | 0 | 1/1 |
| 05 | 7 (5 / 2) | 7 (5 / 2) | 7/7 | 0 | 0 | 7/7 | 7/7 | 0 | 1/1 |
| 06 | 7 (5 / 2) | 7 (5 / 2) | 7/7 | 0 | 0 | 7/7 | 7/7 | 0 | 1/1 |
| 07 | 7 (5 / 2) | 7 (5 / 2) | 7/7 | 0 | 0 | 7/7 | 7/7 | 0 | 1/1 |
| 08 | 7 (5 / 2) | 7 (5 / 2) | 7/7 | 0 | 0 | 7/7 | 6/7 | 0 | 1/1 |
| **Tổng** | 60 | 60 | 60/60 | 0 | 0 | 60/60 | 59/60 | 0 | 8/8 |

Nguồn: `results/rule/ket-qua.md` mục 8. Hybrid giống hệt: `results/hybrid/raw.json` → `summary.jd` (`systemTotal` 60,
`matched` 60, `typeCorrect` 60, `withSkill` 59, `unresolved` 0, `yearsCorrect` 8). Rule phân loại được hết nên hybrid không
gọi Gemini cho JD (`results/hybrid/ket-qua.md` mục 6).

- Yêu cầu duy nhất không gắn Skill: "Kế toán trưởng" (JD 08) (`results/rule/ket-qua.md` mục 8).
- Lượt 1 (T36), trước khi sửa bộ tách JD: hệ thống tách ra 92 yêu cầu, thừa 32, gắn Skill 58, rule không phân loại được
  31 (`results/rule-lan-1/raw.json` → `summary.jd`).

### 4.2 Trạng thái đối chiếu (75 yêu cầu có nhãn của 10 cặp)

| | rule | hybrid |
|---|---|---|
| Đúng / tổng | 67 / 75 | 69 / 75 |
| `accuracy` | 0.8933 | 0.92 |
| Nhãn Có bằng chứng → Có bằng chứng / Chưa chắc chắn / Không tìm thấy | 48 / 7 / 1 | 50 / 5 / 1 |
| Nhãn Chưa chắc chắn → Có bằng chứng / Chưa chắc chắn / Không tìm thấy | 0 / 1 / 0 | 0 / 1 / 0 |
| Nhãn Không tìm thấy → Có bằng chứng / Chưa chắc chắn / Không tìm thấy | 0 / 0 / 18 | 0 / 0 / 18 |
| Yêu cầu có số năm, nhãn Có bằng chứng: đúng / tổng | 0 / 7 | 2 / 7 |
| Cặp có coverage khớp kỳ vọng (/10) | 3 | 4 |

Nguồn: `results/rule/raw.json`, `results/hybrid/raw.json` → `summary.pairs` (`correct`, `total`, `accuracy`,
`confusion`, `years`, `coverageExactMatches`).

Theo ma trận nhầm lẫn, không yêu cầu nào có nhãn thấp hơn bị hệ thống nâng thành Có bằng chứng (cột "Có bằng chứng" của
hai hàng dưới đều 0).

Từng cặp:

| JD × CV | Kỳ vọng | rule | hybrid |
|---|---|---|---|
| 01 × 01 | 5/8 (62.5%) | 5/8 (62.5%) | 5/8 (62.5%) |
| 02 × 02 | 9/9 (100%) | 8/9 (88.9%) | 8/9 (88.9%) |
| 03 × 03 | 7/7 (100%) | 6/7 (85.7%) | 6/7 (85.7%) |
| 04 × 04 | 8/8 (100%) | 7/8 (87.5%) | 7/8 (87.5%) |
| 05 × 05 | 6/7 (85.7%) | 5/7 (71.4%) | 5/7 (71.4%) |
| 06 × 06 | 7/7 (100%) | 6/7 (85.7%) | 6/7 (85.7%) |
| 07 × 07 | 7/7 (100%) | 6/7 (85.7%) | 7/7 (100%) |
| 08 × 09 | 7/7 (100%) | 5/7 (71.4%) | 6/7 (85.7%) |
| 01 × 08 | 0/8 (0%) | 0/8 (0%) | 0/8 (0%) |
| 05 × 10 | 0/7 (0%) | 0/7 (0%) | 0/7 (0%) |

Nguồn: `results/rule/ket-qua.md` mục 9; `results/hybrid/ket-qua.md` mục 7.

Nguyên nhân có trong dữ liệu:

- **Yêu cầu có số năm** (7 yêu cầu nhãn Có bằng chứng):
  - Rule 0/7 vì chế độ rule không có kinh nghiệm để cộng số năm (`results/rule/ket-qua.md` mục 10, ví dụ 1–7).
  - Hybrid đúng 2/7 (JD 07 × CV 07, JD 08 × CV 09). Bằng chứng hệ thống ghi cho 2 yêu cầu này là kinh nghiệm kèm khoảng thời
    gian: "UI/UX Designer - Công ty Cổ phần Sáng tạo Nam Việt (2023-04 - hiện tại)", "Kế toán tổng hợp - Công ty TNHH Sản
    xuất Bao bì Tân Phú (2021-04 - 2025-10)".
  - 5 yêu cầu còn lại hybrid vẫn ra Chưa chắc chắn. Bằng chứng ghi cho chúng: "Lập trình viên - Công ty TNHH Phần mềm Tân
    Tiến (2022-08 - 2023-02)" (Node.js), "QA" (Kiểm thử phần mềm), "Quản trị hệ thống - Công ty TNHH Viễn thông Đại Việt
    (2019-07 - 2021-04)" (Linux), "Data Analysis", "Business Analysis".
  - `results/hybrid/ket-qua.md` mục 7 nêu nguyên nhân: bước đối chiếu chỉ coi một kinh nghiệm là liên quan khi trong đó có
    đúng chữ của yêu cầu (`evidence.finder.js: checkYearsRequirement`).
  - Nguồn bằng chứng: `results/hybrid/raw.json` → `summary.pairs.years.all`.
- **JD 01 × CV 01, "React, tối thiểu 1 năm"**: nhãn Chưa chắc chắn, cả hai chế độ ra Chưa chắc chắn.
  - Bằng chứng của rule là một câu trong mục tiêu, vì rule không có kinh nghiệm nào.
  - Bằng chứng của hybrid là "Thực tập sinh Frontend - Công ty TNHH Giải pháp Số Minh Khôi (2025-06 - 2025-12)".
  - Nguồn: `summary.pairs.years.react0101` của hai file `raw.json`.
- **JD 08 × CV 09, "Có chứng chỉ Kế toán trưởng là lợi thế"**: cả hai chế độ ra Không tìm thấy, nhãn Có bằng chứng (mục 6.8).

### 4.3 Ma trận 8 JD × 10 CV

Ô đậm là CV cùng ngành với JD.

Rule:

| JD \ CV | CV 01 | CV 02 | CV 03 | CV 04 | CV 05 | CV 06 | CV 07 | CV 08 | CV 09 | CV 10 |
|---|---|---|---|---|---|---|---|---|---|---|
| JD 01 | **5/8 (62.5%)** | 2/8 (25%) | 0/8 (0%) | 1/8 (12.5%) | 0/8 (0%) | 0/8 (0%) | 3/8 (37.5%) | 0/8 (0%) | 0/8 (0%) | 0/8 (0%) |
| JD 02 | 2/9 (22.2%) | **8/9 (88.9%)** | 0/9 (0%) | 3/9 (33.3%) | 0/9 (0%) | 0/9 (0%) | 0/9 (0%) | 0/9 (0%) | 0/9 (0%) | 0/9 (0%) |
| JD 03 | 0/7 (0%) | 0/7 (0%) | **6/7 (85.7%)** | 0/7 (0%) | 1/7 (14.3%) | 2/7 (28.6%) | 0/7 (0%) | 0/7 (0%) | 0/7 (0%) | 0/7 (0%) |
| JD 04 | 1/8 (12.5%) | 2/8 (25%) | 0/8 (0%) | **7/8 (87.5%)** | 0/8 (0%) | 0/8 (0%) | 0/8 (0%) | 0/8 (0%) | 0/8 (0%) | 0/8 (0%) |
| JD 05 | 0/7 (0%) | 0/7 (0%) | 1/7 (14.3%) | 0/7 (0%) | **5/7 (71.4%)** | 1/7 (14.3%) | 0/7 (0%) | 0/7 (0%) | 0/7 (0%) | 0/7 (0%) |
| JD 06 | 0/7 (0%) | 0/7 (0%) | 1/7 (14.3%) | 0/7 (0%) | 1/7 (14.3%) | **6/7 (85.7%)** | 0/7 (0%) | 0/7 (0%) | 0/7 (0%) | 0/7 (0%) |
| JD 07 | 1/7 (14.3%) | 0/7 (0%) | 0/7 (0%) | 0/7 (0%) | 0/7 (0%) | 0/7 (0%) | **6/7 (85.7%)** | 0/7 (0%) | 0/7 (0%) | 0/7 (0%) |
| JD 08 | 0/7 (0%) | 0/7 (0%) | 0/7 (0%) | 0/7 (0%) | 1/7 (14.3%) | 0/7 (0%) | 0/7 (0%) | 1/7 (14.3%) | **5/7 (71.4%)** | 0/7 (0%) |

Nguồn: `results/rule/ket-qua.md` mục 11.

Hybrid:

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

Nguồn: `results/hybrid/ket-qua.md` mục 8.

Đường chéo (coverage của CV cùng ngành so với các ô khác trong hàng):

| JD | CV cùng ngành | rule: đường chéo / cao nhất ô khác / TB ô khác | hybrid: đường chéo / cao nhất ô khác / TB ô khác | Cao nhất hàng (rule / hybrid) |
|---|---|---|---|---|
| 01 | 01 | 62.5 / 37.5 / 8.3 | 62.5 / 37.5 / 8.3 | có / có |
| 02 | 02 | 88.9 / 33.3 / 6.2 | 88.9 / 33.3 / 6.2 | có / có |
| 03 | 03 | 85.7 / 28.6 / 4.8 | 85.7 / 28.6 / 4.8 | có / có |
| 04 | 04 | 87.5 / 25 / 4.2 | 87.5 / 25 / 4.2 | có / có |
| 05 | 05 | 71.4 / 14.3 / 3.2 | 71.4 / 14.3 / 3.2 | có / có |
| 06 | 06 | 85.7 / 14.3 / 3.2 | 85.7 / 14.3 / 3.2 | có / có |
| 07 | 07 | 85.7 / 14.3 / 1.6 | 100 / 14.3 / 1.6 | có / có |
| 08 | 09 | 71.4 / 14.3 / 3.2 | 85.7 / 14.3 / 3.2 | có / có |
| **Chung** | | hàng có đường chéo cao nhất 8/8; TB đường chéo 79.9, TB ô khác 4.3 | hàng có đường chéo cao nhất 8/8; TB đường chéo 83.4, TB ô khác 4.3 | |

Nguồn: `results/rule/raw.json`, `results/hybrid/raw.json` → `diagonal` (`coverage`, `maxOther`, `meanOther`,
`isStrictMax`) và `summary.matrix` (`diagonalStrictMaxRows`, `meanDiagonal`, `meanOffDiagonal`). Đơn vị: phần trăm coverage.
Lượt 1 (T36, trước khi sửa bộ tách JD): TB đường chéo 53, TB ô khác 3 (`results/rule-lan-1/raw.json` → `summary.matrix`).

Hai ô khác nhau giữa rule và hybrid (JD 07 × CV 07, JD 08 × CV 09) là hai yêu cầu có số năm hybrid ra Có bằng chứng ở
mục 4.2.

---

## 5. Cái giá của hybrid

| Hạng mục | rule | hybrid | Nguồn |
|---|---|---|---|
| Số lần gọi Gemini cho 10 CV | 0 | 10 (HTTP 200: 10, 429: 0) | `hybrid/run-info-goi-that.json` (`realCalls`, `http200`, `quota429`) |
| Số lần gọi Gemini cho 8 JD | 0 | 0 (rule phân loại được hết) | `hybrid/raw.json` → `summary.jd.unresolved`; `hybrid/ket-qua.md` mục 6 |
| Thời gian gọi Gemini, trung bình mỗi CV | — | `avgCallMs` 16771 (trung bình `durationMs` của 10 lần gọi: từ lúc gửi request tới lúc đọc xong phản hồi, đo trong bộ đo) | `hybrid/run-info-goi-that.json` |
| Thời gian cả lần chạy gọi thật | — | `totalRunMs` 169424 (cả bộ đo; `_ghiChu` của file: "lấy từ màn hình lúc chạy") | `hybrid/run-info-goi-that.json` |
| Token | 0 | prompt 10787, output 4782, thoughts 17604, total 33173 | `hybrid/run-info-goi-that.json` (`tokens`) |
| Thời gian một CV | Không gọi mạng; không có số đo riêng từng CV (xem ghi chú dưới bảng) | "trung bình 16,8 giây (8,1–23,3 giây) mỗi lần gọi Gemini" (cùng số với `avgCallMs`, `durationMs` của từng lần gọi) | hybrid: `so-sanh.md` mục 1 |
| Hạn mức | Không | "Gói miễn phí chạm 429 ở khoảng 22 lần / ngày, tức khoảng 22 lần phân tích CV / ngày cho cả hệ thống" | `so-sanh.md` mục 5 |
| Dữ liệu gửi ra ngoài | Văn bản CV không rời máy chủ | "Toàn văn CV (họ tên, email, số điện thoại, địa chỉ, lịch sử làm việc) được gửi sang dịch vụ của Google" | `so-sanh.md` mục 5 |
| Gemini lỗi hoặc mất mạng | Không áp dụng | Trả 503, không lưu gì (kể cả phần rule đã bóc được) | `so-sanh.md` mục 5 |

Thời gian từng lần gọi Gemini (ms), `durationMs` trong `hybrid/run-info-goi-that.json` → `calls`:

| CV 01 | CV 02 | CV 03 | CV 04 | CV 05 | CV 06 | CV 07 | CV 08 | CV 09 | CV 10 |
|---|---|---|---|---|---|---|---|---|---|
| 21875 | 19506 | 17988 | 14953 | 14064 | 22110 | 9592 | 23329 | 16213 | 8083 |

Thời gian chạy ở chế độ rule: không gọi mạng, chạy hết cả 10 CV và 8 JD trong vài giây. `durationMs` trong `run-info.json` đo
cả bộ đo (từ đầu hàm chạy chính tới sau khi ghi xong file kết quả; không gồm khởi động Node và nạp module), không có số đo
riêng từng CV. Các lần chạy lưu trong `rule-lan-1/`, `rule/`, `t37c/rule/` cho thời gian cả bộ đo khác nhau tới vài lần dù
công việc là tiền định; đây là nhiễu của máy, không phải số đo chuẩn (benchmark), nên báo cáo không trích một con số
cụ thể của rule.

Thời gian gọi Gemini của hybrid ở trên cũng là thời gian thực tế trên một máy, mỗi số một lần gọi, không chạy lặp.

---

## 6. Hạn chế của chính cuộc đánh giá này

### 6.1 Bộ dữ liệu do máy sinh, không phải CV thật

- 10 CV và 8 JD được sinh ra theo yêu cầu của chủ dự án. Nhãn kinh nghiệm / học vấn trích từ chính script sinh CV
  (`gen_cv.py`).
- Bộ CV được thiết kế có chủ đích để thử từng quy tắc của hệ thống, ví dụ kỹ năng có ngoặc, khóa ngắn `QA`, `CI/CD`, 6 kiểu
  viết ngày, CV hai cột, CV không có tiêu đề mục tiêu (`dataset/cv/00_DOC_TRUOC_dap-an.md` mục 1).
- 74 trong 82 nhãn kỹ năng nằm ở mục Kỹ năng của CV: Gemini chỉ trả kỹ năng ở mục này và đúng 74 nhãn
  (`results/t37c/nlp/metrics.json` → `fields.skills.tp` = 74; `results/hybrid/ket-qua.md` mục 2).
- Kết quả trên bộ này không cho biết hệ thống làm thế nào với CV thật có bố cục, cách viết và lỗi trích chữ khác.

### 6.2 Cỡ mẫu nhỏ

- 10 CV, 82 nhãn kỹ năng, 18 kinh nghiệm, 10 học vấn, 75 yêu cầu có nhãn ở 10 cặp.
- Mỗi lỗi chiếm tỉ lệ lớn trong chỉ số. Ví dụ ở bảng 2.1: skills của rule có FP 1, precision 0.988; skills của nlp có FP 0,
  precision 1. educations của hybrid thiếu 1 mục, recall 0.9.
- `so-sanh.md` ghi: "Chênh lệch 1–2 trường hợp là 1,3–2,7 điểm phần trăm" trên 75 yêu cầu.
- Không có kiểm định thống kê.

### 6.3 Phần tăng precision kỹ năng ở T36b chủ yếu do sửa nhãn

- Giữa mốc "Sau A1 + B (seed)" và mốc T37b, hệ thống ra cùng 83 kỹ năng, nhãn tăng 74 → 82. Precision tăng 89.2% → 98.8%,
  FP giảm 9 → 1 (mục 2.4).
- Phần tăng này đến từ việc xét lại 8 kỹ năng hệ thống đã bóc là có thật trong CV: 7 ở T36b, 1 ở T37b (`ground-truth.json`,
  `changes` T36b-C1, T37b-B2). Không phải hệ thống bóc giỏi hơn.
- `results/rule/ket-qua.md` mục 2 cũng ghi: "Khi viết khóa luận cần nói rõ con số này đến từ việc sửa nhãn."

### 6.4 Chế độ nlp không phải nlp thuần

- Chế độ nlp vẫn dùng rule để dựng prompt: `parseByNlp` nhận các phần CV do rule tách sẵn, đúng như hybrid. Nhờ vậy nó đọc
  được cache của lần gọi thật; đổi prompt thì phải gọi Gemini lại.
- Kết quả của rule (kỹ năng từ điển, ngày rule đọc, email, số điện thoại) không được gộp vào hồ sơ.
- Câu này có trong `note` của `results/t37c/nlp/metrics.json` và `results/t37c/nlp/run-info.json`.
- Vì vậy chế độ nlp không đo được Gemini khi không có bước tách mục của rule.

### 6.5 Email, số điện thoại ở chế độ nlp bằng 0 vì prompt không hỏi

- Prompt gửi Gemini (`nlp.parser.js: SYSTEM_PROMPT`, `RESPONSE_SCHEMA`) không yêu cầu email và số điện thoại. Trong hệ
  thống hai trường này do rule bóc.
- TP / FP / FN 0 / 0 / 10 của hai trường ở chế độ nlp là do phạm vi của prompt, không phải do LLM đọc sai.
- Ghi trong `results/t37c/nlp/metrics.json` (`fields.email.note`, `fields.phone.note`) và trường `note` của 20 dòng tương
  ứng trong `results/t37c/nlp/errors.json`.

### 6.6 28 lỗi FALSE_NEGATIVE của rule là giới hạn thiết kế

- 28 = 18 kinh nghiệm + 10 học vấn (`t37c/rule/metrics.json` → `errorCountsByField`).
- Chế độ rule theo thiết kế không bóc kinh nghiệm và học vấn (`docs/cach-phan-tich-va-doi-chieu.md` mục 3). Đây không phải
  28 lỗi riêng lẻ của từng mục.
- Nhóm FALSE_NEGATIVE chỉ cho biết chuỗi có trong văn bản; nó không phân biệt "hệ thống bỏ sót" với "hệ thống không được
  thiết kế để bóc".

### 6.7 Bước vá chữ tách dấu chỉ kiểm trên dữ liệu giả lập

- Bước `text-cleaner.js: repairSplitDiacritics` (U1) là bước phòng ngừa. Nó chỉ được kiểm chứng trên dữ liệu giả lập; chưa có
  CV thật nào kích hoạt bước này (`docs/cach-phan-tich-va-doi-chieu.md` mục 2 và mục 11).
- 10 CV của bộ đánh giá đều dưới ngưỡng kích hoạt bước vá (`docs/cach-phan-tich-va-doi-chieu.md` mục 2).
- Vì vậy cuộc đánh giá này không đo được ảnh hưởng của bước vá.

### 6.8 Không có bảng chứng chỉ

- Hồ sơ ứng viên không có chỗ lưu chứng chỉ. Yêu cầu "Có chứng chỉ Kế toán trưởng là lợi thế" (JD 08) không gắn Skill.
- CV 09 có dòng "Chứng chỉ Kế toán trưởng (2023)" (`ground-truth.json`, `changes` T36b-C5), nhưng cả rule và hybrid đều ra
  Không tìm thấy (`results/rule/ket-qua.md` mục 10 ví dụ 8; `results/hybrid/ket-qua.md` mục 7, C6).
- Đây là 1 trong 6 lỗi đối chiếu của hybrid và 1 trong 8 lỗi của rule (mục 4.2: nhãn Có bằng chứng → Không tìm thấy = 1 ở
  cả hai).

### 6.9 Lớp kiểm đầu ra LLM được thêm sau khi đã xem kết quả trên cùng bộ dữ liệu

- Lớp kiểm đầu ra LLM (T37b, `backend/src/modules/ai/cv-parser/llm-output.check.js`) được thêm **sau khi đã xem kết quả T37
  trên cùng bộ dữ liệu**. Vì vậy số liệu hybrid sau T37b **không phải ước lượng độc lập**.
- Số liệu hybrid trước (T37) và sau (T37b) lớp kiểm:

  | Hạng mục | T37 | T37b |
  |---|---|---|
  | Kinh nghiệm hệ thống bóc ra | 18 | 17 |
  | Kinh nghiệm thừa | 1 | 0 |
  | Ngày học vấn CV 03 (CV ghi "2017 - 2021") | 2017-01 → 2021-12 (ngày: NLP) | T37b: rỗng → rỗng; T37b-1: 2017-01 → 2021-01 (ngày: NLP) |
  | Kinh nghiệm: bắt đầu đúng / kết thúc đúng / "nay" đúng | 15/18, 16/18, 5/5 | 15/18, 16/18, 5/5 |
  | Học vấn: bóc / trường đúng / ngành đúng | 9/10, 9/10, 8/10 | 9/10, 9/10, 8/10 |
  | Đối chiếu đúng / yêu cầu có số năm đúng | 69/75, 2/7 | 69/75, 2/7 |
  | Ma trận: TB đường chéo / TB ô khác | 83,4% / 4,3% | 83,4% / 4,3% |

  Nguồn: `results/hybrid/ket-qua.md` mục 11. Số lần lớp kiểm can thiệp: hybrid 20 (ngày sai dạng 13, năm ước lượng tháng 6,
  trùng lặp 1), nlp 22 (thêm 2 lần "đang làm" không có dấu hiệu) (`results/hybrid/run-info.json`,
  `results/t37c/nlp/run-info.json` → `llmOutputChecks`). Kỹ năng đổi từ 81 / 2 / 0 (T37) sang 82 / 1 / 0 do sửa nhãn
  T37b-B2, không do lớp kiểm (mục 2.4).
- Lý do rủi ro khớp quá mức (lớp kiểm "học" theo đáp án) thấp: lớp kiểm chỉ gồm quy tắc định dạng và giới hạn, áp như nhau
  cho mọi CV (`docs/cach-phan-tich-va-doi-chieu.md` mục 4.2b):
  - dạng ngày (`YYYY`, `YYYY-MM`, `YYYY-MM-DD`, năm từ 1950 tới năm hiện tại + 1);
  - "đang làm" chỉ khi quanh mục có một trong 4 từ "nay", "hiện tại", "present", "now";
  - lọc trùng kinh nghiệm theo chức danh + công ty, học vấn theo trường + bằng cấp;
  - chặn trên 30 kinh nghiệm, 30 học vấn, 100 kỹ năng mỗi CV.

  Không quy tắc nào đọc nhãn (`ground-truth.json`, `reference-details.json`) hay nhắc tên một kỹ năng, công ty, trường cụ
  thể; file chỉ nạp hàm chuẩn hóa chữ `normalizeText`.
- Điều còn thiếu: một ước lượng hoàn toàn độc lập cần một bộ dữ liệu mới, chưa từng được xem khi sửa hệ thống. Bộ dữ liệu
  đó hiện chưa có.
- Bộ đo đã tìm ra 3 lỗi của sản phẩm, đã sửa ở các task sau:
  - **Bộ tách JD lấy dòng của phần mô tả công việc thành yêu cầu**: lượt 1 tách ra 92 yêu cầu, thừa 32
    (`results/rule-lan-1/raw.json` → `summary.jd`). Các dòng thừa là việc cần làm, ví dụ "Tối ưu tốc độ tải trang", "Thiết
    kế cơ sở dữ liệu" (`results/rule-lan-1/raw.json` → `jds[].extra`). Sửa ở T36b: 60 yêu cầu, thừa 0
    (`results/rule/ket-qua.md` mục 3).
  - **Chuỗi rác trong trường ngày** Gemini trả, ở 6/10 phản hồi (`results/so-sanh.md` mục 3), ví dụ
    `"2022-05巧妙_endDate_null_fixer_placeholder"`. Lớp kiểm T37b đặt null (NGAY_RAC).
  - **Không lọc trùng kinh nghiệm**: CV 10 có cùng một kinh nghiệm hai lần (`results/hybrid/ket-qua.md` mục 3). Lớp kiểm T37b
    gộp còn 1 (TRUNG).

### 6.10 Các hạn chế khác có trong dữ liệu

- **Ngày kinh nghiệm của chế độ nlp không có trong file kết quả.** Các file `t37c/nlp/` không chấm ngày, nên báo cáo này
  không so được phần ngày tháng giữa nlp và hybrid.
- **Một lần gọi Gemini cho mỗi CV.** Mọi số liệu của nlp và hybrid lấy từ cùng 10 phản hồi lưu trong cache (gọi ngày
  23/11/2026, `temperature: 0`). Cuộc đánh giá không đo được kết quả thay đổi thế nào khi gọi lại. `so-sanh.md` mục 3 ghi:
  "chạy lại Gemini với cùng CV không bảo đảm ra cùng kết quả".
- **Số năm phụ thuộc ngày chạy.** Kinh nghiệm đang làm được tính tới ngày chạy bộ đo (`results/hybrid/ket-qua.md` mục 0).
- **Ma trận kỳ vọng không phải nhãn chính thức.** `ground-truth.json` ghi `expectedMatrix` là "mức trần lý thuyết, KHÔNG
  phải nhãn chính thức, chưa tính số năm". Chỉ 10 cặp có nhãn từng yêu cầu; 70 ô còn lại của ma trận không có nhãn trạng
  thái.
