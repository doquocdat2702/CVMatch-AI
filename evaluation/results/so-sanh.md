# So sánh chế độ rule và hybrid (T37)

Cùng bộ dữ liệu (10 CV, 8 JD hư cấu), cùng nhãn (`evaluation/ground-truth.json`, sau T36b), cùng bộ đo
(`evaluation/run-eval.js`, gọi thẳng code của hệ thống). Chi tiết từng chế độ: `rule/ket-qua.md`, `hybrid/ket-qua.md`.

- **Rule**: chỉ từ điển bảng Skill và quy tắc, không gọi mạng.
- **Hybrid**: rule + Gemini (`gemini-3.5-flash`, `temperature: 0`, ép JSON theo schema), mỗi CV một lần gọi. JD không gọi
  Gemini vì rule phân loại được hết. Phản hồi Gemini lưu ở `evaluation/cache/` nên chạy lại cho đúng kết quả này.
- **Lưu ý cỡ mẫu**: 10 CV, 75 yêu cầu có nhãn, dữ liệu tự tạo. Chênh lệch 1–2 trường hợp là 1,3–2,7 điểm phần trăm; đừng
  đọc các con số như kết quả có ý nghĩa thống kê.
- Chấm chức danh / công ty / ngày / trường / ngành dựa trên `evaluation/reference-details.json`: bảng chép nguyên văn từ CV,
  **chưa phải nhãn do chủ dự án duyệt**. Số lượng 18 / 10 là nhãn chính thức.

## 1. Bảng chỉ số

| Hạng mục | Rule | Hybrid | Chênh lệch (hybrid − rule) |
|---|---|---|---|
| Kỹ năng: precision (micro) | 97.6% | 97.6% | 0 |
| Kỹ năng: recall (micro) | 100.0% | 100.0% | 0 |
| Kỹ năng: F1 (micro) | 98.8% | 98.8% | 0 |
| Kỹ năng: TP / FP / FN | 81 / 2 / 0 | 81 / 2 / 0 | 0 |
| Kinh nghiệm bóc được (nhãn 18) | 0 | 18 | +18 |
| Kinh nghiệm: khớp được mục có thật trong CV (/18) | 0 | 17 | +17 |
| Kinh nghiệm: đúng chức danh (/18) | 0 | 17 | +17 |
| Kinh nghiệm: đúng công ty (/18) | 0 | 17 | +17 |
| Kinh nghiệm: đúng ngày bắt đầu (/18) | 0 | 15 | +15 |
| Kinh nghiệm: đúng ngày kết thúc (/18) | 0 | 16 | +16 |
| Kinh nghiệm: đúng cả 4 trường (/18) | 0 | 15 | +15 |
| Kinh nghiệm: "nay" hiểu đúng (/5) | 0 | 5 | +5 |
| Kinh nghiệm: mục thừa / lặp | 0 | 1 | +1 |
| Kinh nghiệm: việc đã nghỉ bị hiểu thành "đang làm" | 0 | 1 | +1 |
| Học vấn bóc được (nhãn 10) | 0 | 9 | +9 |
| Học vấn: đúng tên trường (/10) | 0 | 9 | +9 |
| Học vấn: đúng ngành (/10) | 0 | 8 | +8 |
| Mục tiêu nghề nghiệp đúng (/10) | 9 | 10 | +1 (CV 06) |
| Yêu cầu JD tách được / phân loại đúng (/60) | 60 / 60 | 60 / 60 | 0 |
| Đối chiếu: trạng thái đúng (/75) | 67 (89.3%) | 69 (92.0%) | +2 (+2,7 điểm) |
| Yêu cầu có số năm, nhãn Có bằng chứng (/7) | 0 | 2 | +2 |
| React tối thiểu 1 năm, JD 01 × CV 01 (nhãn Chưa chắc chắn) | Chưa chắc chắn | Chưa chắc chắn | giống (đều đúng) |
| Nhầm: nhãn Có bằng chứng → Chưa chắc chắn | 7 | 5 | −2 |
| Nhầm: nhãn Có bằng chứng → Không tìm thấy | 1 | 1 | 0 |
| Nhầm theo hướng nâng (thấp hơn → Có bằng chứng) | 0 | 0 | 0 |
| Coverage khớp kỳ vọng (/10 cặp) | 3 | 4 | +1 (JD 07 × CV 07) |
| Ma trận 8 × 10: đường chéo cao nhất hàng | 8/8 | 8/8 | 0 |
| Ma trận: trung bình đường chéo / các ô khác | 79,9% / 4,3% | 83,4% / 4,3% | +3,5 điểm / 0 |
| Thời gian chạy cả bộ (10 CV, 8 JD, 80 cặp) | khoảng 1 giây | 169,4 giây (gọi thật); 1,4 giây (đọc cache) | khoảng 170 lần |
| Thời gian phân tích một CV | dưới 0,1 giây | trung bình 16,8 giây (8,1–23,3 giây) mỗi lần gọi Gemini | |
| Số lần gọi dịch vụ ngoài | 0 | 10 (1 mỗi CV) | +10 |
| Token Gemini | 0 | 33.173 (prompt 10.787, trả lời 4.782, suy nghĩ 17.604); khoảng 3.300 mỗi CV | |
| Chạy lại cho đúng kết quả cũ | Có (từng byte, không cần gì thêm) | Chỉ khi đọc cache; gọi lại Gemini có thể ra khác | |

## 2. Hybrid làm được mà rule không làm được

1. **Bóc kinh nghiệm làm việc** (rule 0/18, hybrid 17/18 mục có thật, 15/18 đúng cả 4 trường).
   - Ví dụ CV 09: dòng "Kế toán tổng hợp Tháng 4/2021 - Tháng 10/2025 / Công ty TNHH Sản xuất Bao bì Tân Phú" thành mục
     kinh nghiệm: Kế toán tổng hợp, Công ty TNHH Sản xuất Bao bì Tân Phú, 2021-04 → 2025-10.
   - Cả 6 kiểu viết ngày đều đọc đúng ("03/2023 - Present", "T3/2022 – nay", "Tháng 5/2021 - nay", "2023 - 2025",
     "06/2025 - 12/2025", "Tháng 4/2021 - Tháng 10/2025"). Phần đọc ngày này thật ra là của **rule**: Gemini trích dòng
     evidence, rule đọc khoảng thời gian trong đó (15/17 mục). Hybrid đúng ngày nhờ kết hợp hai bên, không phải nhờ Gemini
     đọc ngày.
2. **Bóc học vấn** (rule 0/10, hybrid 9/10 trường, 8/10 ngành). Ví dụ CV 05: "Trường Đại học Kinh tế TP. Hồ Chí Minh 2016 -
   2020 / Hệ thống thông tin quản lý" thành trường + ngành đúng.
3. **Mục tiêu nghề nghiệp không có tiêu đề (CV 06)**. Hybrid lấy được đoạn "Bốn năm làm việc ở vị trí phân tích nghiệp vụ cho
   các dự án phần mềm quản lý doanh nghiệp. Tôi quen làm việc trực tiếp với khách hàng để làm rõ yêu cầu, viết tài liệu đặc
   tả và theo sát đội phát triển tới khi bàn giao." Rule không lấy được vì không có tiêu đề trong danh sách.
4. **Yêu cầu có số năm** (rule 0/7, hybrid 2/7). Có kinh nghiệm thì hệ thống cộng được số năm:
   - JD 07 × CV 07 "Tối thiểu 2 năm kinh nghiệm thiết kế giao diện": dựa trên "UI/UX Designer 04/2023 - nay", ra Có bằng
     chứng (đúng).
   - JD 08 × CV 09 "Tối thiểu 3 năm kinh nghiệm kế toán tổng hợp": dựa trên "Kế toán tổng hợp Tháng 4/2021 - Tháng 10/2025",
     ra Có bằng chứng (đúng).
   - **JD 01 × CV 01 "Tối thiểu 1 năm kinh nghiệm với React"**: hybrid ra Chưa chắc chắn **vì đúng lý do**. Kinh nghiệm liên
     quan là "Thực tập sinh Frontend 06/2025 - 12/2025", chưa đủ 1 năm. Hệ thống không nâng nhầm lên Có bằng chứng. Rule cũng
     ra Chưa chắc chắn nhưng chỉ vì không có kinh nghiệm nào.
5. **Ma trận đối chiếu**: JD 07 × CV 07 lên 7/7 (100%), JD 08 × CV 09 lên 6/7; đường chéo trung bình tăng 3,5 điểm, các ô
   lệch ngành giữ nguyên (không khớp bừa thêm).

## 3. Rule làm được mà hybrid làm hỏng, hoặc hybrid đưa thêm lỗi mới

Không có hạng mục nào rule đúng mà hybrid sai trong các chỉ số được chấm. Nhưng hybrid đưa vào **loại lỗi mà rule không
có**, vì rule không bóc kinh nghiệm / học vấn nên không thể sai ở đó:

1. **Gemini trả chuỗi rác trong trường ngày** ở 2/10 phản hồi.
   - CV 08: `"2022-05巧妙_endDate_null_fixer_placeholder"`.
   - CV 07: `"2023-04 stone-null-check-bypass-check-end-date-handling-..."` dài hàng trăm ký tự.
   - Cả hai lần đều với `temperature: 0` và có schema, phản hồi kết thúc bình thường (`STOP`).
2. **Việc đã nghỉ bị hiểu thành đang làm** (CV 08): "Nhân viên hành chính nhân sự — Công ty TNHH Dịch vụ Minh Long, 09/2020 -
   04/2022" có ngày kết thúc rỗng. Hệ thống coi kết thúc rỗng là đang làm, nên nếu có yêu cầu "tối thiểu 3 năm hành chính
   nhân sự", mục này sẽ được cộng từ 09/2020 tới hôm nay (hơn 6 năm thay vì 1,6 năm). Đây là **đường dẫn tới lỗi nâng nhầm**,
   loại lỗi nguy hiểm nhất. Bộ 10 cặp có nhãn không có yêu cầu nào chạm vào mục này nên chưa thành lỗi trong con số.
3. **Bỏ sót** (CV 07, CV hai cột): thiếu 1/2 kinh nghiệm và 0/1 học vấn.
4. **Lặp mục** (CV 10): cùng một kinh nghiệm trả hai lần; hệ thống không lọc trùng kinh nghiệm.
5. **Thiếu ngành** (CV 01): ngành ở dòng riêng dưới tên trường, Gemini trả rỗng.
6. **Không lặp lại được**: chạy lại Gemini với cùng CV không bảo đảm ra cùng kết quả. Kết quả của bộ đo lặp lại được chỉ nhờ
   cache; trên hệ thống thật, ứng viên bấm "Phân tích lại" có thể được hồ sơ khác.

## 4. Cả hai đều không làm được

1. **Kỹ năng bắt nhầm theo ngữ cảnh**: "kiểm thử tự động" trong câu mục tiêu "... từng bước chuyển sang kiểm thử tự động"
   (CV 03) vẫn thành Automation Testing. Hybrid vẫn chạy từ điển rồi gộp, nên lỗi của từ điển giữ nguyên; Gemini tự nó không
   trả kỹ năng này.
2. **Chứng chỉ**: "Chứng chỉ Kế toán trưởng (2023)" (CV 09) không thành bằng chứng ở cả hai. Hồ sơ không có chỗ lưu chứng chỉ,
   Gemini chỉ trả kỹ năng / kinh nghiệm / học vấn.
3. **5/7 yêu cầu có số năm vẫn Chưa chắc chắn ở cả hai**, dù hybrid đã bóc đúng kinh nghiệm và ngày. Nút thắt đã chuyển từ
   bóc tách sang **bước đối chiếu**: một kinh nghiệm chỉ được coi là liên quan khi chứa đúng chữ của yêu cầu.
   - CV 02 ghi "Node.js" ở việc cũ 7 tháng, không ghi ở việc hiện tại "Backend Developer 03/2023 - Present".
   - CV 05 có chức danh "Data Analyst", yêu cầu viết "phân tích dữ liệu".
   - CV 06 có chức danh "Business Analyst", yêu cầu viết "phân tích nghiệp vụ".
   - CV 03 có chức danh "Chuyên viên kiểm thử", yêu cầu viết "kiểm thử phần mềm".
   - CV 04 ghi "Linux" chỉ ở việc cũ 1,8 năm.

   Muốn cải thiện thì sửa `evidence.finder.js` (dùng alias của bảng Skill khi tìm kinh nghiệm liên quan), không phải thay
   chế độ phân tích. Đó là quyết định của chủ dự án.
4. **Tách yêu cầu JD**: giống hệt nhau (60/60). Bộ tách chỉ dùng rule ở cả hai chế độ; hybrid chỉ hỏi Gemini khi có câu rule
   không phân loại được, bộ mẫu không có câu nào như vậy.
5. **Kỹ năng ngoài mục "Kỹ năng"**: Gemini chỉ trả đúng danh sách ở mục Kỹ năng của CV (74 kỹ năng). Bảy kỹ năng nằm ở chỗ
   khác (TOEIC, IELTS, chức danh cũ...) do từ điển bắt được, không phải Gemini.

## 5. Đánh đổi

| Mặt | Rule | Hybrid |
|---|---|---|
| Thời gian ứng viên chờ khi bấm "Phân tích CV" | Gần như tức thì | Trung bình 16,8 giây, tới 23 giây ở bộ mẫu |
| Phụ thuộc mạng | Không | Có: mất mạng hoặc Gemini lỗi thì trả 503, **không lưu gì** (kể cả phần rule đã bóc được) |
| Hạn mức | Không | Gói miễn phí chạm 429 ở khoảng 22 lần / ngày, tức khoảng 22 lần phân tích CV / ngày cho **cả hệ thống**; gói trả phí tốn tiền theo token (khoảng 3.300 token / CV ở bộ mẫu, hơn một nửa là token suy nghĩ của model) |
| Lặp lại được | Có, từng byte | Không bảo đảm; có chuỗi rác ở 2/10 lần dù `temperature: 0` |
| Kiểm tra / giải thích được | Mỗi kỹ năng có cụm khớp và dòng bằng chứng trong CV | Có trích dẫn (evidence) nhưng nội dung có thể sai, lặp hoặc thiếu mà không báo lỗi |
| Quyền riêng tư | Văn bản CV không rời máy chủ | **Toàn văn CV** (họ tên, email, số điện thoại, địa chỉ, lịch sử làm việc) được gửi sang dịch vụ của Google. Bộ mẫu là dữ liệu hư cấu nên dùng được gói miễn phí; với CV thật cần đọc điều khoản dữ liệu của gói đang dùng (điều khoản gói miễn phí và gói trả phí của Google có thể khác nhau về việc dùng dữ liệu) và ghi rõ ở /privacy, /terms |
| Phần thắng rõ | Kỹ năng (bằng hybrid ở bộ này), tách JD (bằng nhau), tốc độ, ổn định, riêng tư | Kinh nghiệm (+17 mục), học vấn (+9), mục tiêu không tiêu đề (+1), yêu cầu có số năm (+2/7), đối chiếu (+2/75) |

## 6. Kết luận theo từng hạng mục

- **Kỹ năng**: không khác nhau trên bộ này (F1 98,8% cả hai). Bộ CV ghi kỹ năng thành danh sách rõ ràng, từ điển đã đủ.
  Gemini không làm tốt hơn, cũng không làm hỏng.
- **Kinh nghiệm, học vấn**: hybrid là cách duy nhất có dữ liệu (17/18 kinh nghiệm, 9/10 học vấn, so với 0). Đổi lại, 3/18 kinh
  nghiệm có lỗi ngày, bỏ sót hoặc lặp. Có 1 việc đã nghỉ bị hiểu thành đang làm, có thể dẫn tới nâng nhầm.
- **Mục tiêu nghề nghiệp**: hybrid hơn đúng 1 trường hợp (CV không có tiêu đề).
- **Tách yêu cầu JD**: như nhau.
- **Đối chiếu**: hybrid hơn 2/75 yêu cầu (+2,7 điểm), đều là yêu cầu có số năm nhờ có kinh nghiệm. Năm yêu cầu có số năm còn lại
  sai ở cả hai vì bước đối chiếu, không vì bước phân tích.
- **Cái giá**: chậm hơn khoảng 170 lần, phụ thuộc mạng và hạn mức, kết quả không lặp lại được, và CV phải gửi ra dịch vụ ngoài.

Như vậy, hybrid **chỉ tốt hơn ở phần kinh nghiệm / học vấn và những gì dựa vào chúng**. Rule đủ cho kỹ năng và JD. Cách dùng
như hiện tại (làm việc thường ngày bằng rule, demo bằng hybrid, CLAUDE.md mục 4.4) phù hợp với kết quả này.
