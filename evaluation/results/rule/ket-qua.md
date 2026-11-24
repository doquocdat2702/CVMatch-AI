# Kết quả đánh giá: chế độ rule (lượt 2, sau T36b; số liệu cập nhật T37b)

Bộ dữ liệu: 10 CV và 8 mô tả công việc (JD) hư cấu trong `evaluation/dataset/`, nhãn đúng do chủ dự án đặt
(`dataset/cv/00_DOC_TRUOC_dap-an.md`, `dataset/jd/00_DOC_TRUOC_dap-an-JD.md`), máy đọc ở `evaluation/ground-truth.json`.

- **Lượt 1** (T36): `evaluation/results/rule-lan-1/` (giữ nguyên để so sánh, kèm báo cáo lượt 1).
- **Lượt 2** (T36b, thư mục này): sau ba nhóm thay đổi:
  - sửa bộ tách yêu cầu JD (mục 3);
  - sửa seed: Express, Kiểm thử phần mềm (mục 4);
  - sửa nhãn đúng, có chủ dự án duyệt (mục 5).
- **T37b** (số liệu trong thư mục này là của lần chạy T37b): nhãn CV 02 thêm Automation Testing, tổng nhãn kỹ năng 81 → 82
  (mục 5, C7). Số liệu đổi: B1 (mục 1, 2, 6). Các hạng mục khác không đổi so với lượt 2. Lớp kiểm đầu ra LLM của T37b: 0 lần
  can thiệp ở chế độ rule (`run-info.json`: `llmOutputChecks`).

Chạy lại: `node evaluation/run-eval.js` (từ thư mục gốc repo). Hai lần chạy cho `raw.json` và 4 file CSV giống hệt từng
byte. Thời gian chạy: chế độ rule không gọi mạng (0 lần), chạy hết cả 10 CV và 8 JD trong vài giây; thời gian từng lần chạy
dao động vài lần dù công việc tiền định nên không trích một con số cụ thể. Số dòng 11 bảng của DB test trước và sau khi
chạy giống hệt.

## 0. Cách đo (không đổi so với lượt 1)

- `run-eval.js` gọi thẳng code của hệ thống, không qua HTTP, không qua tầng service ghi DB:
  - `text-extraction` để đọc file CV;
  - `hybrid.parser.parseCV` ở chế độ rule để phân tích CV;
  - `requirement.extractor` + `requirement.classifier` + `normalizer.expandSkillName` để tách JD, như `parseJobDescription`;
  - `matcher.resolveEvidence` + `coverage.calculateCoverage` để đối chiếu.
- Chỉ đọc bảng Skill của DB test `cv_matching_test` (135 dòng sau seed T36b).
- **So kỹ năng**: theo danh tính Skill (tên nhãn tra bằng `lookupSkillId`, kỹ năng hệ thống dùng `skillId`), ghép một-một.
- **Ghép yêu cầu**, theo 3 bước:
  1. Nhãn có số năm ghép với yêu cầu có đúng số năm đó.
  2. Còn lại ghép theo Skill hoặc tên đã chuẩn hóa.
  3. Vẫn chưa ghép được thì ghép khi tên chứa nhau.
- **Coverage "hiển thị"** là con số nhà tuyển dụng thấy (mọi yêu cầu tách được). **"Trên yêu cầu có nhãn"** chỉ đếm yêu
  cầu đã ghép với nhãn. Ở lượt 2 bộ tách không còn yêu cầu thừa nên hai con số này bằng nhau.

## 1. Tóm tắt (T37b)

| Hạng mục | Kết quả |
|---|---|
| B1 Bóc kỹ năng (micro) | Precision **98,8%**, Recall **100%**, F1 **99,4%** (82 đúng, 1 thừa, 0 thiếu; nhãn 82, hệ thống 83) |
| B1 Bóc kỹ năng (macro) | Precision 98,8%, Recall 100%, F1 99,3% |
| B2 Kinh nghiệm / học vấn | **0/18**, **0/10**: chế độ rule không bóc hai loại này (giới hạn phương pháp, không phải lỗi) |
| B3 Mục tiêu nghề nghiệp | Đúng **9/10** (CV 06 không có tiêu đề mục nên không lấy được) |
| B4 Tách yêu cầu JD | **60/60**, đúng bằng nhãn, **0 thừa**, 0 thiếu |
| B4 Phân loại | **60/60**; rule không phân loại được: 0 |
| B4 Gắn Skill | **59/60** (chỉ "Kế toán trưởng" không phải Skill) |
| B4 Kiểm riêng | "Thành thạo HTML, CSS, JavaScript" → 3 yêu cầu: **đạt**. "CI/CD" → 1 yêu cầu: **đạt** |
| B5 Trạng thái từng yêu cầu | Đúng **67/75 (89,3%)**. Sai 8: 7 Có bằng chứng → Chưa chắc chắn (yêu cầu có số năm), 1 Có bằng chứng → Không tìm thấy (chứng chỉ) |
| B5 Coverage | Khớp kỳ vọng 3/10 cặp; 7 cặp còn lại thấp hơn kỳ vọng (6 cặp thấp hơn 1 yêu cầu, JD 08 × CV 09 thấp hơn 2) |
| B6 Ma trận 8 × 10 | Đường chéo cao nhất ở **8/8** hàng; trung bình đường chéo **79,9%**, các ô khác **4,3%** |

## 2. Lượt 1 so với lượt 2

Bốn mốc chạy liên tiếp, mỗi mốc chỉ thêm một nhóm thay đổi, nên đọc được phần thay đổi nào do bước nào:

| Chỉ số | Lượt 1 | Sau A1 (tách JD) | Sau A1 + B (seed) | Lượt 2 (sửa nhãn) | T37b (nhãn CV 02) |
|---|---|---|---|---|---|
| Kỹ năng: precision (micro) | 89.0% | 89.0% | 89.2% | 97.6% | 98.8% |
| Kỹ năng: recall (micro) | 98.7% | 98.7% | 100.0% | 100.0% | 100.0% |
| Kỹ năng: F1 (micro) | 93.6% | 93.6% | 94.3% | 98.8% | 99.4% |
| Kỹ năng: F1 (macro) | 94.0% | 94.0% | 94.5% | 98.9% | 99.3% |
| Kỹ năng: TP / FP / FN | 73 / 9 / 1 | 73 / 9 / 1 | 74 / 9 / 0 | 81 / 2 / 0 | 82 / 1 / 0 |
| Kỹ năng: số nhãn | 74 | 74 | 74 | 81 | 82 |
| Kinh nghiệm / học vấn | 0/18, 0/10 | 0/18, 0/10 | 0/18, 0/10 | 0/18, 0/10 | 0/18, 0/10 |
| Mục tiêu đúng | 9/10 | 9/10 | 9/10 | 9/10 | 9/10 |
| Yêu cầu JD tách được (nhãn 60) | 92 | 60 | 60 | 60 | 60 |
| Yêu cầu thừa | 32 | 0 | 0 | 0 | 0 |
| Yêu cầu ghép được với nhãn | 60/60 | 60/60 | 60/60 | 60/60 | 60/60 |
| Phân loại đúng | 60/60 | 60/60 | 60/60 | 60/60 | 60/60 |
| Rule không phân loại được | 31 | 0 | 0 | 0 | 0 |
| Yêu cầu gắn Skill | 58/92 | 58/60 | 59/60 | 59/60 | 59/60 |
| Đối chiếu: trạng thái đúng | 68/75 (90.7%) | 68/75 (90.7%) | 68/75 (90.7%) | 67/75 (89.3%) | 67/75 (89.3%) |
| Đối chiếu: Có bằng chứng → Chưa chắc chắn | 6 | 6 | 7 | 7 | 7 |
| Đối chiếu: Có bằng chứng → Không tìm thấy | 1 | 1 | 0 | 1 | 1 |
| Đối chiếu: nhãn Không tìm thấy, hệ thống đúng | 19/19 | 19/19 | 19/19 | 18/18 | 18/18 |
| Coverage trên yêu cầu có nhãn khớp kỳ vọng | 3/10 cặp | 3/10 cặp | 3/10 cặp | 3/10 cặp | 3/10 cặp |
| Coverage hiển thị, 8 cặp cùng ngành | 45.5–71.4% | 62.5–88.9% | 62.5–88.9% | 62.5–88.9% | 62.5–88.9% |
| Ma trận: đường chéo cao nhất hàng | 8/8 | 8/8 | 8/8 | 8/8 | 8/8 |
| Ma trận: TB đường chéo / TB ô khác | 53% / 3% | 79.9% / 4.3% | 79.9% / 4.3% | 79.9% / 4.3% | 79.9% / 4.3% |

**Phần thay đổi do sửa lỗi tách JD (A1)**: hết 32 yêu cầu thừa (92 → 60), hết 31 câu không phân loại được, tỉ lệ gắn Skill
từ 58/92 lên 58/60. Coverage hiển thị cho nhà tuyển dụng ở 8 cặp cùng ngành tăng từ 45,5–71,4% lên 62,5–88,9%, đường
chéo ma trận từ 53% lên 79,9%. Không đổi kết quả bóc CV và trạng thái của các yêu cầu có nhãn (68/75 giữ nguyên): sửa
lỗi này chỉ bỏ mẫu số thừa, không làm yêu cầu thật nào đổi trạng thái.

**Phần thay đổi do sửa seed (B)**:
- Express thành Skill riêng: recall kỹ năng lên 100% (CV 02 hết thiếu Express).
- "Kiểm thử phần mềm" thành Skill: yêu cầu JD 03 "Tối thiểu 1 năm kinh nghiệm kiểm thử phần mềm" gắn được Skill (59/60).
  Trạng thái của yêu cầu này đổi từ Không tìm thấy sang Chưa chắc chắn, vẫn sai so với nhãn Có bằng chứng vì thiếu số
  năm, nên tổng đối chiếu vẫn 68/75.
- "QA" chuyển sang Kiểm thử phần mềm: nhãn QA của CV 03 vẫn khớp, nay khớp đúng nghĩa.

**Phần thay đổi do sửa nhãn (C)**:
- Precision kỹ năng 89,2% → 97,6%. Gần như toàn bộ phần tăng là do **nhãn thêm 7 kỹ năng hệ thống đã bóc**, không phải
  vì hệ thống giỏi hơn: 7/9 kỹ năng "thừa" của lượt 1 được xét lại là có thật (mục 5). Khi viết khóa luận cần nói rõ con
  số này đến từ việc sửa nhãn.
- Đối chiếu 68/75 → 67/75: nhãn "Chứng chỉ Kế toán trưởng" đổi sang Có bằng chứng theo sự thật, hệ thống vẫn Không tìm
  thấy, nên thêm 1 lỗi. Số yêu cầu nhãn Không tìm thấy giảm 19 → 18, nhãn Có bằng chứng tăng 55 → 56.

## 3. Sửa bộ tách yêu cầu (A1)

`requirement.extractor.js` nhận diện tiêu đề phần (so sau khi bỏ dấu, chữ thường, có / không dấu ":", tiêu đề đứng riêng
hoặc dính liền nội dung như "Yêu cầu: ..."):

| Loại | Tiêu đề | Xử lý |
|---|---|---|
| Yêu cầu | Yêu cầu ứng viên, Yêu cầu, Yêu cầu công việc, Yêu cầu chung, Kỹ năng (cần có, yêu cầu), Requirements, Job requirements, Qualifications, Skills, Required skills, Your skills | Lấy |
| Ưu tiên | Ưu tiên, Ưu tiên ứng viên, Nice to have, Preferred, Preferred qualifications | Lấy, loại luôn là **PREFERRED** |
| Mô tả | Mô tả công việc, Mô tả (chi tiết), Trách nhiệm (chính), Nhiệm vụ (chính), Công việc cụ thể, Job Description, Responsibilities, What you will do | Bỏ qua |
| Quyền lợi | Quyền lợi, Phúc lợi, Chế độ, Đãi ngộ, Lương, Thưởng, Benefits, Perks, Salary... (danh sách cũ) | Bỏ qua |
| Khác | Thông tin khác, Thông tin thêm, Other information, Additional information | Bỏ qua |

Quy tắc chọn dòng:
- **JD có ít nhất một tiêu đề Yêu cầu hoặc Ưu tiên**: chỉ lấy các dòng nằm dưới hai loại tiêu đề đó. Dòng nằm trước tiêu
  đề đầu tiên cũng bị bỏ.
- **JD không có tiêu đề Yêu cầu / Ưu tiên nào** (HR dán văn bản tự do, hoặc chỉ có "Mô tả công việc"): giữ cách cũ, lấy
  mọi dòng, chỉ bỏ phần Quyền lợi và phần Thông tin khác. Như vậy HR dán JD không theo mẫu vẫn có yêu cầu để đối chiếu.
- **Dòng dưới tiêu đề Ưu tiên luôn ra PREFERRED** (`requirement.classifier.js: classifyBatch`). Bộ phân loại không xét từ
  khóa trong câu và không hỏi LLM: một dòng "Thành thạo Docker" nằm dưới "Ưu tiên" vẫn là Ưu tiên. Dòng dưới "Yêu cầu"
  vẫn phân loại theo từ khóa như cũ.

Kết quả trên 8 JD mẫu: đúng 60 yêu cầu, không còn dòng mô tả ("Phát triển giao diện...", "Xây dựng") hay quyền lợi
("Thưởng tháng 13"). Đã kiểm thêm 6 kiểu văn bản (có tiêu đề; không tiêu đề; chỉ có Mô tả + Quyền lợi; nhãn dính liền
"Yêu cầu: ... / Ưu tiên: ..."; JD tiếng Anh; phần "Thông tin khác"), đều đúng.

## 4. Sửa seed (B)

| Thay đổi | Chi tiết |
|---|---|
| Express thành Skill riêng (nhóm Phát triển phần mềm) | Skill "Express", alias `express, expressjs, express.js`; bỏ `express` khỏi Node.js. Comment trong seed: framework riêng, tách như Spring Boot khỏi Java, Laravel khỏi PHP (quy tắc T14) |
| Thêm Skill "Kiểm thử phần mềm" (nhóm Kiểm thử) | Alias `qa, kiem thu phan mem, software testing, tester, qa phan mem` (alias so sau khi bỏ dấu nên "kiểm thử phần mềm", "QA phần mềm" có dấu cũng khớp). "QA" là khóa ngắn: chỉ khớp khi viết HOA đứng riêng |
| Quản lý chất lượng | Bỏ alias `qa` (QA/QC sản xuất, khác nghĩa); giữ `qc, quality control, iso 9001`. Từ điển `skill.dictionary.json` cũng bỏ `qa` ở mục này |

Kiểm trên DB test: chạy seed 2 lần, cả hai lần đều "Đã seed 135 skill", bảng Skill 135 dòng, không trùng tên. Không khóa
(name / alias) nào thuộc hai Skill. Tra "QA", "Tester", "software testing", "kiểm thử phần mềm" ra Kiểm thử phần mềm;
"QC" ra Quản lý chất lượng; "Express", "expressjs" ra Express. "qa" viết thường hay "Qa" trong câu không bị bắt.

## 5. Những thay đổi nhãn đúng

Mọi thay đổi do chủ dự án duyệt trong task T36b, ghi cả ở `ground-truth.json` (mục `changes`) và mục "Lịch sử thay đổi
nhãn" của hai file đáp án.

### C1. Xét lại 9 kỹ năng "thừa" của lượt 1

Quy tắc: kỹ năng nằm trong văn bản CV và là Skill hợp lệ thì **có thật** (thêm vào nhãn). Chỉ trùng chữ trong câu văn,
không phải kỹ năng của ứng viên, thì **bắt nhầm** (giữ nguyên nhãn, tính là lỗi của hệ thống).

| CV | Kỹ năng | Câu nguyên văn trong CV | Kết luận |
|---|---|---|---|
| 01 | TOEIC | "TOEIC 700 (2025)" (mục chứng chỉ) | Có thật, thêm vào nhãn |
| 02 | Automation Testing | "... teams that practice code review and automated testing." (câu mục tiêu, nói về môi trường muốn làm việc; cả CV chỉ có câu này nhắc tới) | **Bắt nhầm**, giữ nguyên nhãn |
| 03 | Automation Testing | "Mong muốn làm việc trong nhóm QA ... và từng bước chuyển sang kiểm thử tự động." (câu mục tiêu, là mong muốn; cả CV chỉ có câu này nhắc tới) | **Bắt nhầm**, giữ nguyên nhãn |
| 04 | System Administration | "Quản trị hệ thống Tháng 7/2019 - Tháng 4/2021" (mục kinh nghiệm) | Có thật, thêm vào nhãn |
| 05 | Tiếng Anh giao tiếp | "Tiếng Anh: IELTS 6.5" ("tiếng anh" là alias của Skill) | Có thật, thêm vào nhãn |
| 05 | IELTS | "Tiếng Anh: IELTS 6.5" | Có thật, thêm vào nhãn |
| 07 | UI/UX | "Nhân viên Thiết kế UI/UX"; "UI/UX Designer 04/2023 - nay" | Có thật, thêm vào nhãn |
| 08 | Quản lý hồ sơ | "Quản lý hồ sơ nhân sự và theo dõi hợp đồng lao động" (mục kinh nghiệm) | Có thật, thêm vào nhãn |
| 09 | Thuế | Hệ thống lấy bằng chứng từ câu mục tiêu "... báo cáo thuế ...", nhưng mục kinh nghiệm có "Kê khai và quyết toán thuế giá trị gia tăng, thuế thu nhập doanh nghiệp đúng hạn" ("quyết toán thuế" là alias của Skill Thuế) | **Có thật**, thêm vào nhãn |

Ba cái tự xét: Automation Testing ở CV 02 và CV 03 là bắt nhầm. "Thuế" ở CV 09 là có thật: báo cáo T36 tính nó là bắt nhầm
vì chỉ xem dòng bằng chứng (câu mục tiêu), nhưng đọc toàn văn CV thì ứng viên thực sự làm kê khai, quyết toán thuế.

- **Ảnh hưởng**: nhãn kỹ năng 74 → 81. Precision 89,2% → 97,6%, F1 94,3% → 98,8% (micro). Còn 2 kỹ năng thừa, đều là bắt
  nhầm do không hiểu ngữ cảnh.

### C2. CV 02 giữ 10 kỹ năng

Sau seed, Express là Skill riêng nên nhãn "Node.js, Express" (2 kỹ năng) là đúng, không đổi. **Ảnh hưởng**: không đổi nhãn;
recall CV 02 từ 90% lên 100% là do seed (B1), không phải do nhãn.

### C3. JD 03: "Manual Testing" → "Kiểm thử phần mềm"

Yêu cầu "Tối thiểu 1 năm kinh nghiệm kiểm thử phần mềm" (cả danh sách JD 03 và cặp JD 03 × CV 03), vì cụm này nay tra ra
Skill Kiểm thử phần mềm. **Ảnh hưởng**: không đổi con số (bộ đo ghép yêu cầu có số năm theo số năm; trạng thái kỳ vọng vẫn Có
bằng chứng). Trạng thái hệ thống trả về đổi do seed, không do nhãn.

### C4. JD 07: "UI Design" → "UI/UX"

Yêu cầu "Tối thiểu 2 năm kinh nghiệm thiết kế giao diện". Từ điển gán cụm "thiết kế giao diện" cho Skill **UI/UX**
(alias `thiet ke giao dien` của UI/UX). **Ảnh hưởng**: không đổi con số; trạng thái kỳ vọng vẫn Có bằng chứng, hệ thống vẫn
Chưa chắc chắn vì thiếu số năm. Ma trận kỳ vọng mục 2 không đổi (CV 07 có UI/UX trong nhãn sau C1).

### C5. JD 08 × CV 09, "Chứng chỉ Kế toán trưởng (ưu tiên)": Không tìm thấy → **Có bằng chứng**

CV 09 có dòng "Chứng chỉ Kế toán trưởng (2023)" ở mục CHỨNG CHỈ, trùng nguyên văn với yêu cầu. Theo
`docs/cach-phan-tich-va-doi-chieu.md` mục 8.4:
- **Có bằng chứng** là "hồ sơ có kỹ năng hoặc **bằng cấp** đúng với yêu cầu"; học vấn / bằng **trùng nguyên văn** sau chuẩn
  hóa thì ra EXACT.
- **Chưa chắc chắn** dành cho dấu hiệu liên quan nhưng chưa đủ rõ: tên khác, khớp một phần, chỉ suy ra từ mô tả.

Ở đây bằng chứng rõ ràng, trùng nguyên văn, không phải suy đoán, nên chọn **Có bằng chứng** (SUPPORTED). Nhãn cũ ghi Không
tìm thấy theo dự đoán "hệ thống sẽ bỏ sót", tức nhãn theo hành vi hệ thống chứ không theo sự thật.

- **Ảnh hưởng**: kỳ vọng của cặp 6/7 (86%) → 7/7 (100%). Hệ thống vẫn Không tìm thấy (không đọc được mục Chứng chỉ, "Kế
  toán trưởng" không phải Skill) nên đối chiếu **tụt** 68/75 → 67/75 (90,7% → 89,3%); cặp JD 08 × CV 09 đúng 5/7 thay vì
  6/7. Đây là kết quả đúng.

### C6. Tổng mới

Kỹ năng 81 (trước 74; T37b: 82); kinh nghiệm 18, học vấn 10, CV có mục tiêu 9, cặp có nhãn 10, yêu cầu JD 60 (không đổi).
Bộ chạy tự kiểm các tổng này và tự kiểm mỗi cặp khớp số "có bằng chứng" của coverage kỳ vọng.

### C7 (T37b). CV 02: thêm Automation Testing

| CV | Kỹ năng | Câu nguyên văn trong CV | Thay đổi |
|---|---|---|---|
| 02 | Automation Testing | "Viết kiểm thử tự động cho các luồng nghiệp vụ chính" (mục kinh nghiệm) | Thêm vào nhãn (dòng CV 02 của bảng C1 thay bằng dòng này) |

- **Ảnh hưởng**: nhãn kỹ năng 81 → 82, nhãn CV 02 10 → 11. Micro: TP 81 → 82, FP 2 → 1; precision 97,6% → 98,8%, F1 98,8% →
  99,4%. Macro: precision 97,8% → 98,8%, F1 98,9% → 99,3%. CV 02: precision 90,9% → 100%, F1 95,2% → 100%.
- Câu trích nguyên văn cho cả 82 nhãn kỹ năng: `evaluation/reference-details.json`, mục `skills` (82/82 có câu trích, 0 null).

## 6. B1: Bóc kỹ năng từ CV (T37b)

| CV | Nhãn | Hệ thống | TP | FP | FN | Precision | Recall | F1 | Thừa (FP) | Thiếu (FN) |
|---|---|---|---|---|---|---|---|---|---|---|
| 01 | 8 | 8 | 8 | 0 | 0 | 100.0% | 100.0% | 100.0% | — | — |
| 02 | 11 | 11 | 11 | 0 | 0 | 100.0% | 100.0% | 100.0% | — | — |
| 03 | 7 | 8 | 7 | 1 | 0 | 87.5% | 100.0% | 93.3% | Automation Testing | — |
| 04 | 11 | 11 | 11 | 0 | 0 | 100.0% | 100.0% | 100.0% | — | — |
| 05 | 10 | 10 | 10 | 0 | 0 | 100.0% | 100.0% | 100.0% | — | — |
| 06 | 8 | 8 | 8 | 0 | 0 | 100.0% | 100.0% | 100.0% | — | — |
| 07 | 10 | 10 | 10 | 0 | 0 | 100.0% | 100.0% | 100.0% | — | — |
| 08 | 7 | 7 | 7 | 0 | 0 | 100.0% | 100.0% | 100.0% | — | — |
| 09 | 7 | 7 | 7 | 0 | 0 | 100.0% | 100.0% | 100.0% | — | — |
| 10 | 3 | 3 | 3 | 0 | 0 | 100.0% | 100.0% | 100.0% | — | — |
| **Micro** | 82 | 83 | 82 | 1 | 0 | 98.8% | 100.0% | 99.4% | | |
| **Macro** | | | | | | 98.8% | 100.0% | 99.3% | | |

Quy tắc chuẩn hóa được thử đều đúng: `JavaScript (ES6+)` → JavaScript, `Figma (cơ bản)` → Figma, `Excel (nâng cao)` →
Excel, `TCP/IP` → Networking, `CI/CD` giữ một kỹ năng, `QA` viết hoa đứng riêng → Kiểm thử phần mềm, Node.js và Express
là hai kỹ năng.

## 7. B2, B3: Kinh nghiệm, học vấn, mục tiêu

- Kinh nghiệm 0/18, học vấn 0/10: chế độ rule theo thiết kế không bóc hai loại này (`docs/cach-phan-tich-va-doi-chieu.md`
  mục 3). Giới hạn của phương pháp, không phải lỗi.
- Mục tiêu đúng 9/10, không đổi so với lượt 1. CV 06 không có tiêu đề mục tiêu nên rule trả `NO_HEADING` (đúng dự đoán
  của file đáp án). CV 10 không có mục tiêu, hệ thống trả rỗng (đúng). CV 07 hai cột lấy đúng đoạn mục tiêu, không lẫn chữ
  cột bên.

| CV | Nhãn | Tiêu đề trong CV | Hệ thống | Đúng / sai | Độ dài |
|---|---|---|---|---|---|
| 01 | Có | MỤC TIÊU NGHỀ NGHIỆP | Có | Đúng | 276 |
| 02 | Có | Career Objective | Có | Đúng | 239 |
| 03 | Có | Mục tiêu | Có | Đúng | 134 |
| 04 | Có | ĐỊNH HƯỚNG NGHỀ NGHIỆP | Có | Đúng | 169 |
| 05 | Có | Giới thiệu bản thân | Có | Đúng | 209 |
| 06 | Có | không có tiêu đề | Không | **Sai** | 0 |
| 07 | Có | VỀ TÔI | Có | Đúng | 192 |
| 08 | Có | MỤC TIÊU NGHỀ NGHIỆP | Có | Đúng | 156 |
| 09 | Có | MỤC TIÊU CÔNG VIỆC | Có | Đúng | 157 |
| 10 | Không | — | Không | Đúng | 0 |

## 8. B4: Tách yêu cầu từ mô tả công việc (lượt 2)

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

- Kiểm riêng: JD 01 "Thành thạo HTML, CSS, JavaScript" → HTML, CSS, JavaScript (3 yêu cầu). JD 04 "Yêu cầu sử dụng tốt
  CI/CD, Jenkins" → CI/CD, Jenkins; không có CI hay CD riêng.
- JD 02 "Express" nay gắn Skill Express (lượt 1 gắn Node.js). JD 03 "kiểm thử phần mềm" gắn Skill Kiểm thử phần mềm.
- Yêu cầu duy nhất không gắn Skill: "Kế toán trưởng" (JD 08, từ "Có chứng chỉ Kế toán trưởng là lợi thế").

## 9. B5: Đối chiếu 10 cặp có nhãn (lượt 2)

| JD × CV | Kỳ vọng | Hệ thống (hiển thị = trên yêu cầu có nhãn) | Trạng thái đúng |
|---|---|---|---|
| 01 × 01 | 5/8 (62.5%) | 5/8 (62.5%) | 8/8 |
| 02 × 02 | 9/9 (100%) | 8/9 (88.9%) | 8/9 |
| 03 × 03 | 7/7 (100%) | 6/7 (85.7%) | 6/7 |
| 04 × 04 | 8/8 (100%) | 7/8 (87.5%) | 7/8 |
| 05 × 05 | 6/7 (85.7%) | 5/7 (71.4%) | 6/7 |
| 06 × 06 | 7/7 (100%) | 6/7 (85.7%) | 6/7 |
| 07 × 07 | 7/7 (100%) | 6/7 (85.7%) | 6/7 |
| 08 × 09 | 7/7 (100%) | 5/7 (71.4%) | 5/7 |
| 01 × 08 | 0/8 (0%) | 0/8 (0%) | 8/8 |
| 05 × 10 | 0/7 (0%) | 0/7 (0%) | 7/7 |

Ma trận nhầm lẫn (75 yêu cầu có nhãn):

| Nhãn đúng \ Hệ thống | Có bằng chứng | Chưa chắc chắn | Không tìm thấy | Không tách được | Tổng |
|---|---|---|---|---|---|
| Có bằng chứng | 48 | 7 | 1 | 0 | 56 |
| Chưa chắc chắn | 0 | 1 | 0 | 0 | 1 |
| Không tìm thấy | 0 | 0 | 18 | 0 | 18 |

- Độ chính xác tổng **67/75 = 89,3%**. Mọi lỗi đều theo hướng thận trọng (không có Không tìm thấy / Chưa chắc chắn bị nâng
  thành Có bằng chứng).
- Hai cặp lệch ngành: 15/15 yêu cầu đúng Không tìm thấy, coverage 0%.
- Cặp 01 × 01 đúng 8/8, nhưng "React, tối thiểu 1 năm" ra Chưa chắc chắn vì hồ sơ rule **không có kinh nghiệm nào**, không
  phải vì đọc được kỳ thực tập 6 tháng: đúng do trùng hợp.

## 10. Mười ví dụ hệ thống làm sai (lượt 2)

Ví dụ 1–7 chung một nguyên nhân gốc: chế độ rule không bóc kinh nghiệm, nên `checkYearsRequirement` không có kinh
nghiệm liên quan để cộng số năm. Yêu cầu có số năm vì vậy chỉ ra Chưa chắc chắn khi hồ sơ có kỹ năng khớp (mục 8.2 của
tài liệu). Bảy ví dụ được nêu riêng vì mỗi cái cho thấy một kiểu bằng chứng khác.

1. **JD 02 × CV 02, "Tối thiểu 2 năm kinh nghiệm với Node.js"**: nhãn Có bằng chứng (từ 03/2023 tới nay), hệ thống Chưa chắc
   chắn. Bằng chứng duy nhất là kỹ năng Node.js trong danh sách kỹ năng.
2. **JD 04 × CV 04, "Tối thiểu 2 năm kinh nghiệm với Linux"**: nhãn Có bằng chứng (từ Tháng 5/2021), hệ thống Chưa chắc
   chắn. Cùng nguyên nhân; đây cũng là lý do ô JD 04 × CV 02 của ma trận thấp hơn kỳ vọng 1 bậc.
3. **JD 05 × CV 05, "Tối thiểu 2 năm kinh nghiệm phân tích dữ liệu"**: Chưa chắc chắn. Bằng chứng hệ thống đưa ra là kỹ
   năng Data Analysis bóc từ **chức danh** "Chuyên viên Phân tích dữ liệu", không phải từ thời gian làm việc.
4. **JD 06 × CV 06, "Tối thiểu 2 năm kinh nghiệm phân tích nghiệp vụ"**: Chưa chắc chắn, bằng chứng là chức danh "Chuyên
   viên Phân tích nghiệp vụ".
5. **JD 07 × CV 07, "Tối thiểu 2 năm kinh nghiệm thiết kế giao diện"**: yêu cầu gắn Skill UI/UX, hồ sơ có UI/UX từ chức danh
   "Nhân viên Thiết kế UI/UX", nhưng thiếu số năm nên Chưa chắc chắn.
6. **JD 08 × CV 09, "Tối thiểu 3 năm kinh nghiệm kế toán tổng hợp"**: Chưa chắc chắn (kinh nghiệm thật từ Tháng 4/2021 tới
   Tháng 10/2025, hơn 4 năm).
7. **JD 03 × CV 03, "Tối thiểu 1 năm kinh nghiệm kiểm thử phần mềm"**: sau seed T36b, yêu cầu gắn được Skill Kiểm thử
   phần mềm và hồ sơ có Skill này (từ "QA" và chức danh "Chuyên viên Kiểm thử phần mềm"), nên đã lên Chưa chắc chắn (lượt
   1 là Không tìm thấy). Vẫn sai vì thiếu số năm.
8. **JD 08 × CV 09, "Có chứng chỉ Kế toán trưởng là lợi thế"**: nhãn Có bằng chứng, hệ thống **Không tìm thấy**. Bộ bóc
   rule chỉ bóc kỹ năng có trong bảng Skill; mục "CHỨNG CHỈ" của CV không được lưu vào hồ sơ (không có bảng chứng chỉ), và
   "Kế toán trưởng" không phải Skill nên yêu cầu có `skillId = null`, không có gì để khớp. Đây là hạn chế của phương pháp
   dựa trên từ điển kỹ năng.
9. **CV 03, thừa Automation Testing**: bắt cụm "kiểm thử tự động" trong câu mục tiêu "... từng bước chuyển sang kiểm thử tự
   động". Bộ bóc từ điển so cụm theo dòng, không phân biệt "mong muốn sẽ làm" với "đã biết làm".
10. **CV 06, không lấy được mục tiêu nghề nghiệp**: đoạn giới thiệu nằm ngay dưới phần liên hệ, không có tiêu đề trong danh
    sách nên `findObjective` trả `NO_HEADING`.

(T37b: CV 02 Automation Testing không còn tính là thừa, nhãn đã thêm theo câu "Viết kiểm thử tự động cho các luồng nghiệp
vụ chính", mục 5 C7.)

## 11. B6: Ma trận 8 JD × 10 CV (lượt 2)

Số có bằng chứng / số yêu cầu tách được (ô đậm là CV cùng ngành):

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

| JD | CV cùng ngành | Coverage đường chéo | Cao nhất các ô khác | Trung bình các ô khác | Đường chéo cao nhất hàng |
|---|---|---|---|---|---|
| 01 | 01 | 62.5% | 37.5% | 8.3% | Có |
| 02 | 02 | 88.9% | 33.3% | 6.2% | Có |
| 03 | 03 | 85.7% | 28.6% | 4.8% | Có |
| 04 | 04 | 87.5% | 25% | 4.2% | Có |
| 05 | 05 | 71.4% | 14.3% | 3.2% | Có |
| 06 | 06 | 85.7% | 14.3% | 3.2% | Có |
| 07 | 07 | 85.7% | 14.3% | 1.6% | Có |
| 08 | 09 | 71.4% | 14.3% | 3.2% | Có |

- 8/8 hàng có CV cùng ngành cao nhất (trung bình 79,9% so với 4,3%).
- So với bảng kỳ vọng mục 2 của file đáp án JD: 71/80 ô bằng đúng số có bằng chứng; 9 ô thấp hơn 1 bậc, đều ở yêu cầu
  có số năm (bảng kỳ vọng chưa tính số năm). **Không ô nào cao hơn kỳ vọng**: không khớp bừa giữa các ngành. Ô JD 08 × CV 09
  của bảng mục 2 vẫn là 6/7 vì "Chứng chỉ Kế toán trưởng" không phải kỹ năng (nhãn chính thức của cặp là 7/7).

## 12. Những chỗ chế độ rule không làm được (để T37 so với hybrid)

| Hạng mục | Rule (lượt 2) | Ghi chú cho T37 |
|---|---|---|
| Kinh nghiệm, học vấn | 0/18, 0/10 | Hybrid bóc bằng Gemini; cần chấm số mục và ngày (6 kiểu viết ngày trong bộ CV) |
| Yêu cầu có số năm | 7 yêu cầu có nhãn Có bằng chứng: rule đúng 0/7 (đều Chưa chắc chắn) | Hybrid có kinh nghiệm nên có thể đủ năm; JD 01 × CV 01 (thực tập 6 tháng) vẫn phải là Chưa chắc chắn |
| Mục tiêu không có tiêu đề | CV 06 không lấy được | Gemini trả `objective` |
| Ngữ cảnh câu | 1 kỹ năng bắt nhầm trong câu mục tiêu (CV 03); lượt 2 tính 2 (CV 02, 03), T37b chuyển CV 02 thành nhãn đúng | Hybrid vẫn chạy bộ từ điển rồi gộp, nên 2 kỹ năng này **vẫn còn**; đo xem Gemini thêm hay bớt kỹ năng thừa |
| Chứng chỉ | "Chứng chỉ Kế toán trưởng" Không tìm thấy | Gemini có thể trả như kỹ năng (`skillId = null`, ghép theo tên); hồ sơ không có bảng chứng chỉ |
| Họ tên, tiêu đề hồ sơ | Không bóc (chỉ lấy từ NLP) | Không nằm trong nhãn |
| Tách yêu cầu JD | 60/60, không còn lỗi trên bộ mẫu | Bộ tách JD giống nhau ở hai chế độ; hybrid chỉ hỏi Gemini các câu rule không phân loại được (lượt 2: 0 câu) nên trên bộ mẫu hybrid **không** gọi Gemini cho JD |
