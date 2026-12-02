# Cách hệ thống phân tích CV, phân tích JD và đối chiếu yêu cầu

Tài liệu mô tả đúng theo code hiện tại (T35g, cập nhật ở Task F: chuẩn hóa tên kỹ năng, ghép theo tên, seed theo
phòng ban, giữ cụm "A/B" là tên Skill; T36b: bộ tách JD chỉ lấy phần Yêu cầu / Ưu tiên, seed thêm Express và Kiểm thử
phần mềm) để dùng khi viết khóa luận. Mỗi bước có dẫn `file: hàm`
(đường dẫn tính từ `backend/src/`). Không chứa key, mật khẩu hay dữ liệu thật; hai ví dụ cuối tài liệu dùng CV và JD
tự viết, chạy bằng chính code của hệ thống ở chế độ rule.

Nguyên tắc chung: AI chỉ hỗ trợ bóc tách và đối chiếu, **không quyết định tuyển dụng**. Coverage là chỉ số đối chiếu
yêu cầu, **không phải điểm năng lực**.

## 1. Tổng quan luồng

```
CV:  tải lên -> trích xuất văn bản -> phân tích (rule | hybrid) -> chuẩn hóa -> lưu hồ sơ ứng viên -> ứng viên xác nhận
JD:  HR đăng tin -> tách yêu cầu -> phân loại REQUIRED / PREFERRED / OPTIONAL -> chuẩn hóa -> lưu JobRequirement
Đối chiếu: hồ sơ hiện tại + yêu cầu của tin -> tìm bằng chứng từng yêu cầu -> ma trận -> coverage
```

| Bước | File chính |
|---|---|
| Tải CV lên | `middleware/upload.middleware.js`, `modules/cv/cv.service.js: createCv` |
| Trích xuất văn bản | `modules/ai/text-extraction/*`, `modules/cv/cv.service.js: extractCvText` |
| Phân tích CV | `modules/ai/cv-parser/hybrid.parser.js: parseCV`, `rule.parser.js`, `nlp.parser.js` |
| Lưu hồ sơ | `modules/cv/cv.service.js: parseAndSave` |
| Chuẩn hóa | `modules/ai/normalization/normalizer.js`, `normalization/skill.dictionary.json` |
| Phân tích JD | `modules/job/job.requirement.service.js: parseJobDescription`, `modules/ai/jd-parser/*` |
| Đối chiếu | `modules/ai/matching/matcher.js`, `evidence.finder.js`, `coverage.js` |
| Gợi ý việc làm / ứng viên | `modules/ai/recommendation/recommend.service.js` |

Chế độ NLP đặt bằng biến `NLP_MODE` (`rule` hoặc `hybrid`, mặc định `hybrid`, giá trị khác thì server không khởi động).
`rule` không bao giờ gọi Gemini; `hybrid` dùng rule cộng Gemini.

## 2. Tải CV lên và trích xuất văn bản

- **Tải lên** (`upload.middleware.js`, U1): tối đa 5MB, nhận diện định dạng theo **nội dung** file
  (`detectCvFileType`), không tin đuôi tên file hay Content-Type trình duyệt gửi:
  - PDF: có chuỗi `%PDF-` trong 1024 byte đầu (đặc tả PDF cho phép rác trước header; CV xuất từ TopCV bắt đầu bằng `
`).
  - DOCX: bỏ UTF-8 BOM và byte trắng ở đầu (tối đa 8 byte), thấy `PK`, VÀ trong file có `word/document.xml`
    (phân biệt với XLSX / PPTX / ZIP thường).
  - File khác bị từ chối (400) với câu theo loại: `.doc` cũ (D0 CF 11 E0), ảnh JPEG / PNG, file nén không phải `.docx`,
    RTF / ODT ("Định dạng này chưa được hỗ trợ"), còn lại câu chung kèm "Hệ thống chỉ nhận file PDF hoặc .docx.".
  - multer lưu tạm `<uuid>.upload`; đúng định dạng thì đổi thành `<uuid>.pdf` / `<uuid>.docx` theo nội dung và
    `CV.fileType` lấy theo nội dung; sai thì xóa ngay. CV mới có trạng thái `UPLOADED`.
- **Trích xuất** (`cv.service.js: extractCvText`): CV chuyển `PROCESSING`, chọn bộ đọc theo `fileType`
  (`text-extraction/index.js: extractText`):
  - PDF: `pdf.extractor.js: extractFromPdf` dùng `pdf-parse` (`PDFParse.getText`, nối các trang bằng xuống dòng).
  - DOCX: `docx.extractor.js: extractFromDocx` dùng `mammoth.extractRawText`.
  - **Vá chữ bị tách dấu** (`text-cleaner.js: repairSplitDiacritics`, U1), là bước **phòng ngừa**, chạy trên chữ thô ngay
    sau khi thư viện trả chữ, TRƯỚC `cleanText` (vì ranh giới từ thật là chuỗi 2 dấu cách mà `cleanText` sẽ gộp mất), áp
    dụng cho cả rule và hybrid. Kiểu lỗi phòng ngừa: chữ trích ra bị chèn dấu cách quanh ký tự có dấu ("TR Ầ N V Ă N",
    "ngh ề  nghi ệ p"). Chỉ kích hoạt khi token dài đúng 1 ký tự chiếm > 25% VÀ có >= 50 token. Vá: bỏ mỗi dấu cách ĐƠN có
    một bên là chữ cái, bên kia là ký tự có dấu (chữ cái ngoài a-z, A-Z), rồi gộp chuỗi 2 dấu cách trở lên thành 1; văn bản
    chuẩn hóa NFC trước. Ghi một dòng log `[CV] Vá chữ bị tách dấu: ...` kèm tỉ lệ trước / sau; chỉ lưu bản đã vá.
    - **Chưa có CV thật nào kích hoạt bước này.** Bước vá chỉ được kiểm chứng trên dữ liệu giả lập: 3 CV hư cấu bị chèn
      dấu cách có 63–68% token 1 ký tự trước khi vá, còn 2,3–3,2% sau khi vá, lấy lại được tiêu đề mục và mục tiêu.
    - Ngưỡng 25% so với mức cao nhất đo được trên CV thật là 7,8% (10 CV của bộ đánh giá: 1,6–7,8%; CV TopCV thật: 5,7%).
    - CV TopCV thật (lý do làm U1): `pdf-parse` 2.4.5 mà hệ thống dùng đọc file này **bình thường**: 5,7% token 1 ký tự
      (23/404), lấy đủ tiêu đề mục và 996 ký tự mục tiêu, bước vá không kích hoạt. Con số 411/733 (56%) nêu khi lập U1 là
      đo bằng `pypdf`, không phải bộ đọc của hệ thống. Lỗi thật của file này chỉ là byte đầu `\n` trước `%PDF` (đã sửa ở
      bước kiểm định dạng).
    - Khoảng 9/404 từ dính nhau (kiểu "vàDjango") trong văn bản trích từ CV TopCV là hạn chế có sẵn của bước trích chữ
      (`pdf-parse`), không do bước vá gây ra (bước vá không chạy với file này).
    - Hạn chế của chính bước vá (trên dữ liệu giả lập): khi PDF không giữ hai dấu cách ở ranh giới từ, khoảng 2-3% chỗ
      hai từ bị dính ("cánhân").
  - Làm sạch chung `text-cleaner.js: cleanText`: thống nhất ký tự xuống dòng, bỏ ký tự điều khiển, gộp khoảng trắng
    trong dòng, gộp nhiều dòng trống. `hasUsableText` (U1) đòi ít nhất **100** ký tự không phải khoảng trắng; ít hơn thì
    CV `FAILED` (hệ thống không OCR; file vẫn được nhận và lưu). Câu lỗi:
    - PDF: "Phân tích thất bại: không đọc được chữ trong file. CV của bạn có thể là ảnh chụp hoặc bản scan. Bạn hãy tải lên
      bản PDF có chữ chọn được."
    - DOCX (U1b): "Phân tích thất bại: không đọc được chữ trong file. File Word của bạn có thể chỉ chứa ảnh hoặc không có
      nội dung chữ. Bạn hãy kiểm tra lại file rồi tải lên lại."
- Quá `EXTRACT_TIMEOUT_MS` (mặc định 15000 ms) hoặc file hỏng: CV chuyển `FAILED` kèm lý do, file giữ nguyên.
  Thành công: lưu `rawText`, CV chuyển `COMPLETED`. Bước này KHÔNG đổi `parsedAt` (QA-24): `parsedAt` chỉ ghi khi phân
  tích thành công (mục 5, bước 6), đọc file lỗi hay phân tích lỗi đều giữ nguyên giá trị cũ.

## 3. Phân tích bằng rule (chạy ở cả hai chế độ)

`hybrid.parser.js: parseCV(rawText, { mode, skillIndex })` luôn chạy hai phần rule:

### 3.1 `rule.parser.js: parseByRule`

- `extractContact`: email theo biểu thức chính quy; số điện thoại Việt Nam bắt đầu `+84` hoặc `0` (chuẩn hóa bỏ khoảng
  trắng, dấu chấm); URL theo danh sách tên miền phổ biến.
- `splitSections`: nhận dòng tiêu đề phần đứng riêng (Học vấn / Education, Kinh nghiệm / Work experience, Kỹ năng,
  Dự án, Chứng chỉ, Mục tiêu...; so sau khi bỏ dấu). Dòng có nội dung kèm theo (vd "Kinh nghiệm: 3 năm") không phải
  tiêu đề.
- `extractDateRanges` + `calculateYears`: tìm khoảng thời gian (dd/mm/yyyy, "tháng 3/2020", "T3/2020", "Mar 2020",
  mm/yyyy, yyyy, nối bằng `-`, `–`, "đến", "to"...; "nay", "hiện tại", "present" là đang làm). Tổng số năm gộp các
  khoảng chồng lấn để không đếm trùng, làm tròn 1 chữ số thập phân. Chỉ tính trên phần Kinh nghiệm nếu tách được.

### 3.2 `rule.parser.js: extractSkillsByDictionary` (bóc kỹ năng bằng từ điển)

- Từ điển là **bảng `Skill` trong database** (`name` + `aliases` ngăn cách bằng dấu phẩy, do `prisma/seed.js` tạo),
  nạp một lần bằng `normalizer.js: loadSkillIndex` thành chỉ mục `khóa đã chuẩn hóa -> skillId`.
- Seed có 135 Skill (133 ở Task F; T36b thêm Express tách khỏi Node.js và Kiểm thử phần mềm nhận alias "QA" từ Quản lý
  chất lượng), nhóm theo phòng ban (Phát triển phần mềm, Ứng dụng di động, Kiểm thử, DevOps, Dữ liệu và AI,
  Sản phẩm / phân tích nghiệp vụ, Thiết kế UI/UX, Quản lý dự án, IT nội bộ / bảo mật, Kinh doanh, Chăm sóc khách hàng,
  Marketing, Nhân sự, Kế toán / tài chính, Hành chính / pháp chế, Ngoại ngữ) cộng nhóm kỹ thuật có từ trước. Không có
  kỹ năng mềm mới. Alias tránh từ đơn lẻ dễ khớp nhầm ("go", "ads", "test", "api", "ai"...); một khóa chỉ thuộc
  một Skill.
- Mỗi dòng CV được chuẩn hóa nhưng giữ nguyên độ dài (`normalizeKeepLength`: bỏ dấu, chữ thường) để cắt lại đúng cụm
  gốc. Email, URL trong dòng bị che trước khi so (`blankOutContacts`).
- So **nguyên cụm**, hai đầu không dính chữ hay số; **cụm dài xét trước**, ký tự đã thuộc cụm dài thì cụm ngắn không
  được đè lên ("java script" chỉ ra JavaScript, không thêm Java).
- Bộ bóc CV không tách câu theo `/` mà khớp nguyên cụm, nên khóa có `/` ("CI/CD", "UI/UX", "TCP/IP" là alias của
  Networking) khớp trực tiếp; khoảng trắng hai bên `/` không tính ("CI / CD" vẫn ra CI/CD, Task F5). "Excel/Word" ra
  Excel (Word không có trong bảng Skill).
- **Khóa ngắn dưới 3 ký tự** (QA, AI, JS...): chỉ nhận khi CV viết HOA đúng nguyên khóa và đứng riêng một từ
  (`MIN_DICTIONARY_KEY_LENGTH = 3`, cờ `uppercaseOnly`). Vì vậy "Ai cũng..." không ra Illustrator.
- Mỗi `skillId` lấy một lần: `rawName` là cụm đúng như trong CV, `evidence` là dòng đầu tiên chứa cụm,
  `source = 'RULE'`, chưa xác nhận.

Ở chế độ **rule**, `parseCV` không gọi NLP nên `experiences` và `educations` luôn rỗng: kinh nghiệm, học vấn không
được bóc tự động (dữ liệu cũ của hai loại này được giữ nguyên khi lưu, xem mục 5).

## 4. Chế độ hybrid: thêm Gemini

### 4.1 Gọi Gemini (`nlp.parser.js: parseByNlp`)

- **Prompt (ý tưởng)**: `SYSTEM_PROMPT` yêu cầu mô hình chỉ trả JSON thuần; CV có thể thuộc bất kỳ ngành nào, không
  giả định công nghệ thông tin; chỉ lấy thông tin có thật, cấm bịa / suy đoán; không thấy thì trả `null` hoặc mảng
  rỗng; mỗi kỹ năng và kinh nghiệm kèm `evidence` là đoạn **trích nguyên văn** từ CV; ngày theo `YYYY-MM-DD` hoặc
  `YYYY-MM`, đang làm thì `endDate = null`.
- `buildUserPrompt` gửi kèm các phần rule đã tách (để mô hình bám bố cục) và toàn bộ nội dung CV.
- Gọi `generateContent` với `temperature: 0`, ép cấu trúc bằng `RESPONSE_SCHEMA` (structured output; `evidence` bắt
  buộc). Model không nhận schema (400 nhắc "schema") thì gọi lại không kèm schema (chỉ khi gọi thẳng Google, mục 4.1b).
- Kết quả được làm sạch (`normalizeResult`): bỏ kỹ năng không có tên, kinh nghiệm không có vị trí lẫn công ty, học vấn
  không có tên trường.
- **Thử lại** (`llm-retry.js: callWithRetry`): chỉ lỗi tạm thời (mất mạng, quá thời gian 60 giây, HTTP 5xx), tối đa
  2 lần thử lại (chờ 3 giây rồi 8 giây). **Không** thử lại 429 (hết hạn mức), 401 / 403 (sai key), lỗi 4xx khác và
  lỗi nội dung.
- Thiếu key của provider đang chọn (`GEMINI_API_KEY` hoặc `OPENROUTER_API_KEY`) hoặc vẫn lỗi: `parseByNlp` không ném lỗi mà
  trả kết quả rỗng kèm cờ `failed`.

### 4.1b Chọn cách gọi Gemini (O1, `llm-client.js`)

`LLM_PROVIDER` trong `.env` chọn cách gọi **cùng model Gemini**; phần còn lại (gỡ rào, `JSON.parse`, `normalizeResult`,
`llm-output.check.js`, gộp kết quả) không biết provider nào. Cả parse CV và phân loại JD đều đi qua `llm-client.js: callLlm`.

| | `google` (mặc định) | `openrouter` |
|---|---|---|
| Địa chỉ | `generativelanguage.googleapis.com/.../generateContent` | `openrouter.ai/api/v1/chat/completions` |
| Model | `GEMINI_MODEL` (mặc định `gemini-3.5-flash`) | `OPENROUTER_MODEL` (mặc định `google/gemini-3.5-flash`) |
| Prompt | `SYSTEM_PROMPT` + prompt người dùng | Y nguyên, gửi dạng tin nhắn `system` + `user` |
| `temperature` | 0 | 0 |
| Giới hạn đầu ra | CV 8000, JD 8000 (O1 nâng JD từ 2000) | `max_tokens` CV 8000, JD 8000 (gồm cả token suy luận) |
| Suy luận | Không đặt (mặc định của Google) | `reasoning: { effort: "medium" }` |
| Ép khuôn JSON | `responseSchema` (khuôn Gemini) | `response_format` `json_schema`, `strict: true`: cùng khuôn đổi tự động (`toStrictJsonSchema`): kiểu viết thường, `additionalProperties: false`, mọi trường trong `required`, trường không bắt buộc cho phép `null` |
| Khuôn bị từ chối (400) | Gọi lại không kèm khuôn | Lỗi (503), **không** tự bỏ khuôn |
| Định tuyến | | `service_tier: "default"` (chỉ gói thường); `provider: { require_parameters: true, data_collection: "deny" }` |

Thử lại (`llm-retry.js`) giữ quy tắc chung: mạng, quá 60 giây, HTTP 5xx. Riêng OpenRouter: **408** thử lại; **không** thử
lại 400, 401, 402 (hết credit), 403, 429, lỗi nằm trong phản hồi HTTP 200 (`error` ở gốc hoặc `choices[0].error`),
`finish_reason: "length"` và nội dung rỗng (log ghi số token đã dùng, không ghi nội dung CV). Mọi lỗi đều thành 503 ở
tầng service như trước. Gói phục vụ khác `default` thì log cảnh báo. Thời gian chờ 60 giây ghi cứng trong code;
`EXTRACT_TIMEOUT_MS` chỉ áp dụng cho bước đọc chữ từ file CV (mục 2), không áp dụng cho lần gọi LLM.

### 4.2 Gộp kết quả (`hybrid.parser.js: parseCV`)

- **Kỹ năng** (`mergeSkills`): kỹ năng của NLP đứng trước (giữ evidence của NLP), sau đó kỹ năng từ điển. Mọi kỹ năng
  qua cùng bước chuẩn hóa `expandSkillName` (mục 6.1b) **trước khi gộp**: kỹ năng NLP bỏ phần mô tả trong ngoặc, kỹ
  năng đã biết nằm trong ngoặc tách thành kỹ năng riêng (cùng evidence); kỹ năng từ điển đã có `skillId` và tên là
  đúng cụm khớp khóa nên giữ nguyên. Khử trùng (`dedupeSkills`) theo `skillId` nếu tra được, không tra được thì theo
  tên canonical đã chuẩn hóa (`skillNameKey`, bỏ phần trong ngoặc). Kỹ năng NLP có `source = 'NLP'`.
- **Ngày của kinh nghiệm** (`resolveExperienceDates`): ưu tiên khoảng thời gian rule tìm được ngay trong
  evidence / mô tả; không có mới lấy ngày NLP trả (đọc bằng cùng hàm `parseDateValue`). **Học vấn**
  (`resolveEducationDates`) đọc ngày từ đúng dòng trong phần Học vấn có tên trường.
- Email, số điện thoại chỉ lấy từ rule; họ tên, tiêu đề hồ sơ lấy từ NLP.

### 4.2b Kiểm đầu ra của Gemini (T37b, `cv-parser/llm-output.check.js`)

Chỉ chạy ở chế độ hybrid, sau khi nhận phản hồi (không đổi request gửi đi). Mỗi lần can thiệp ghi một dòng log
`[NLP] Kiểm đầu ra AI (<loại>): ...` (chỉ tên trường, vị trí mục, số lượng; không ghi nội dung CV) và một mục trong
`parseCV(...).checks` (bộ đo đếm từ đây).

| Loại | Quy tắc |
|---|---|
| `NGAY_RAC` | Ngày Gemini trả (kinh nghiệm, học vấn) chỉ nhận khi CẢ chuỗi là `YYYY`, `YYYY-MM` hoặc `YYYY-MM-DD` (chỉ chữ số và dấu gạch ngang), là ngày có thật và năm từ 1950 tới năm hiện tại + 1 (`nlp.parser.js: normalizeResult`). Sai thì `null`, **không vớt phần đầu** của chuỗi (`"2022-05abc"` -> `null`). `"05/2022"`, `"Present"`, `"1949"` cũng ra `null`. Ngày rule đọc từ evidence / dòng học vấn vẫn được ưu tiên như cũ |
| `NAM_UOC_LUONG` | (T37b-1) Ngày chỉ có năm (`"2017"`) được chuẩn hóa thành `"2017-01"` và luôn ghi một dòng log kèm tên trường: tháng 01 là do hệ thống suy ra, không điền im lặng. Với ngày kết thúc, `"2021"` thành `2021-01` (cuối tháng 01), không phải cuối năm |
| `DANG_LAM` | Kinh nghiệm lấy ngày từ Gemini, có ngày bắt đầu, không có ngày kết thúc: chỉ giữ là "đang làm" khi quanh mục có chữ "nay", "hiện tại", "present" hoặc "now" (so có dấu, đứng riêng: "này", "ngay" không tính). Quanh mục = evidence, mô tả, và trong văn bản CV các dòng có tên công ty (không có thì chức danh) cùng 1 dòng trước, 2 dòng sau. Không có dấu hiệu thì **bỏ cả ngày bắt đầu**: không có trường DB ghi "đã nghỉ, chưa rõ ngày nghỉ", mà "có bắt đầu, không kết thúc" luôn bị hiểu là đang làm (mục 8.2, trang Hồ sơ). Mục rule đọc ngày (đã có "nay" / "present") không xét |
| `TRUNG` | Kinh nghiệm trùng chức danh + công ty (sau `normalizeText`): giữ mục đầu, gộp khoảng thời gian (bắt đầu sớm nhất, kết thúc muộn nhất; một mục đang làm thì bản gộp đang làm). Học vấn trùng trường + bằng cấp: giữ mục đầu |
| `CAT` | Tối đa 30 kinh nghiệm, 30 học vấn, 100 kỹ năng (sau khi gộp với từ điển) mỗi CV, phần thừa bị cắt, log ghi số mục bị cắt |

Thứ tự: ngày -> đang làm -> trùng -> cắt. Chế độ rule không qua bước này (`checks` rỗng).

### 4.3 Xử lý lỗi (`cv.service.js: parseCvToProfile`, `parseAndSave`)

- Hybrid mà NLP lỗi (`parsed.errors.nlp`): trả **503** "Dịch vụ NLP đang không khả dụng, chưa bóc tách được CV. Dữ liệu
  cũ được giữ nguyên...", kể cả khi từ điển đã bóc được vài kỹ năng (không lưu kết quả nửa vời).
- Mọi lỗi phân tích: `markParseFailed` đặt CV `FAILED`, `errorMessage = "Phân tích thất bại: <lý do>"`, giữ `rawText`.

## 5. Lưu vào hồ sơ (`cv.service.js: parseAndSave`, một transaction)

1. Xóa bản ghi **chưa xác nhận**: hybrid xóa kỹ năng, kinh nghiệm, học vấn chưa xác nhận; rule chỉ xóa kỹ năng chưa
   xác nhận có `source = 'RULE'` (giữ kỹ năng NLP và giữ nguyên kinh nghiệm / học vấn).
2. Rule: bỏ kỹ năng có `skillId` đã có trong hồ sơ (do NLP giữ lại hoặc người dùng đã xác nhận) để không ghi trùng.
3. Ghi bản ghi mới, luôn `isConfirmed = false`. Mục ứng viên đã xác nhận hoặc tự nhập (`MANUAL`) không bị đụng tới.
4. Chỉ điền họ tên, số điện thoại, tiêu đề hồ sơ khi trường đó đang trống.
5. Mục tiêu nghề nghiệp: chỉ điền khi ô đang trống (mục 5.1).
6. CV `COMPLETED`, cập nhật `parsedAt`. API trả thêm `mode` đã dùng.

### 5.1 Mục tiêu nghề nghiệp (`CandidateProfile.objective`, T35k / T35l)

- **Nguồn**: ứng viên tự nhập ở trang Hồ sơ (tối đa 1000 ký tự, backend gộp khoảng trắng thừa, quá thì 400), hoặc phân
  tích CV tự điền.
- **Rule** (`rule.parser.js: findObjective`, chạy ở cả hai chế độ): tìm dòng tiêu đề khớp danh sách sau (so sau khi bỏ
  dấu, chữ thường; có / không dấu hai chấm; bỏ số thứ tự và ký hiệu đầu dòng ■ ◆ ● ► ➤ ✓ #):
  - Tiếng Việt: "Mục tiêu nghề nghiệp", "Mục tiêu công việc", "Mục tiêu", "Định hướng nghề nghiệp",
    "Giới thiệu bản thân", "Giới thiệu", "Về tôi", "Tóm tắt".
  - Tiếng Anh: "Career Objective", "Objective", "Career Goal(s)", "Summary", "Professional Summary", "About Me",
    "Profile Summary".
  - **Không** nhận "Profile" đứng một mình (trong CV thường là thông tin liên hệ); dòng đó vẫn là tiêu đề dừng.
  - Lấy các dòng sau tiêu đề (hoặc phần sau dấu hai chấm nếu tiêu đề kèm nội dung cùng dòng) tới **tiêu đề mục kế
    tiếp** (Học vấn, Kinh nghiệm, Kỹ năng, Thông tin cá nhân, Sở thích..., hoặc dòng viết HOA ngắn đứng riêng). Dòng bị
    PDF ngắt giữa câu được nối lại; gạch đầu dòng giữ thành dòng riêng. Cắt tối đa 1000 ký tự, ưu tiên cắt ở khoảng
    trắng (`clampObjective`).
- **Hybrid**: Gemini trả thêm trường `objective` (trích nguyên văn, tối đa 1000 ký tự, cắt bằng cùng `clampObjective`);
  Gemini không trả thì dùng kết quả rule.
- **Quy tắc không ghi đè**: chỉ điền khi `objective` đang trống (null hoặc chuỗi rỗng). Điều kiện nằm ngay trong lệnh ghi
  (`updateMany where objective null`), nên ứng viên vừa lưu mục tiêu trong lúc phân tích cũng không bị ghi đè. Không có
  trường nào phân biệt "ứng viên nhập" với "phân tích điền", nên đã điền một lần thì CV sau cũng không thay; muốn lấy
  mục tiêu từ CV mới, ứng viên xóa trống ô rồi phân tích lại (trang Hồ sơ nhắc đúng câu này khi ô đang có nội dung).
- **Không điền được** thì `cv.service.js` ghi một dòng log `[CV] CV <id>: không điền mục tiêu nghề nghiệp vì ...` (không
  thấy tiêu đề khớp / có tiêu đề nhưng không có nội dung / hybrid thì Gemini cũng không trả / ô đã có nội dung sẵn). Log
  chỉ có mã CV và lý do, không có nội dung CV, không hiện ra giao diện.
- **Hạn chế**:
  - CV không có tiêu đề nào trong danh sách (chỉ có một đoạn giới thiệu không tiêu đề) thì rule không điền; hybrid có
    thể vẫn lấy được nhờ Gemini.
  - **CV nhiều cột** (làm bằng Canva / Word, cột trái là liên hệ, cột phải là nội dung): thư viện đọc PDF không biết bố cục
    cột nên dòng của hai cột có thể xen nhau hoặc đảo thứ tự. Đoạn lấy được có thể lẫn chữ của cột bên cạnh, hoặc bị cắt
    sớm vì gặp tiêu đề của cột kia. Ứng viên nên xem lại ô mục tiêu sau khi phân tích.
  - Tiêu đề lạ không có trong danh sách ("Lời ngỏ", "Đôi nét về tôi"...) không được nhận.

## 6. Chuẩn hóa

### 6.1 Tên kỹ năng (`normalization/normalizer.js`)

- `normalizeText`: tách dấu (NFD) rồi bỏ dấu tiếng Việt, `đ -> d`, chữ thường, chỉ giữ chữ, số và `+ # / . & -`,
  gộp khoảng trắng. Dùng chung cho CV, JD và đối chiếu.
- `normalizeSkillName`: tra `skill.dictionary.json` (63 mục `canonical` + `aliases`; từ Task F, HTML và CSS là hai mục
  riêng như hai Skill trong seed). Khớp thì trả tên chuẩn
  (vd "MS Excel" -> "Excel"), không khớp thì **giữ nguyên tên gốc**. Không so gần đúng, không đoán theo tiền tố; khóa
  bị hai mục tranh nhau thì bỏ hẳn. Quy tắc cứng: React khác React Native, Java khác JavaScript, Excel khác Excel VBA,
  SQL khác MySQL.
- `resolveSkillId` / `lookupSkillId`: bỏ phần trong ngoặc rồi tra bảng `Skill` (name + aliases) theo tên chuẩn của từ
  điển, không thấy thì tra chính tên đó. Không có thì `skillId = null`, **không tự tạo** Skill mới.

### 6.1b Phần trong ngoặc (`normalizer.js: stripParentheses`, `expandSkillName`, Task F1)

Dùng chung cho kỹ năng của CV (rule, Gemini) và tên yêu cầu khi phân tích JD:

- Bỏ phần trong `( )` hoặc `[ ]` (có lồng nhau; ngoặc mở không đóng thì phần sau ngoặc tính là trong ngoặc).
  "JavaScript (ES6+)" -> JavaScript; "Microsoft Excel (nâng cao)" -> Microsoft Excel, tên chuẩn Excel.
- Trong ngoặc có kỹ năng đã biết (khớp name / alias của bảng Skill) thì tách thành kỹ năng riêng. Thử cả đoạn trước
  ("CI/CD", "C&B"), rồi tách theo `,` `;` "và" "hoặc" "and" "or", cụm chưa khớp thì tách tiếp theo `/` và `&`.
  "Cơ sở dữ liệu (MySQL, PostgreSQL)" -> MySQL, PostgreSQL; "Java (Spring Boot)" -> Java, Spring Boot.
- Phần ngoài ngoặc giữ lại khi là kỹ năng đã biết, hoặc khi trong ngoặc không có kỹ năng nào. Vì vậy "Cơ sở dữ liệu"
  (không phải Skill) bị bỏ khi trong ngoặc đã có MySQL, PostgreSQL.
- Cụm mô tả (năm, cấp độ, "nâng cao", "TOEIC 750", "JLPT N2") không khớp Skill nào nên không bị tách.
- Khóa ngắn dưới 3 ký tự trong ngoặc theo cùng quy tắc với mục 3.2: chỉ nhận khi viết HOA đúng nguyên khóa và đứng
  riêng ("(QA)" ra Kiểm thử phần mềm từ T36b, trước đó là Quản lý chất lượng; "(qa)", "(ba năm)" không ra gì).
- `skillNameKey`: khóa so tên kỹ năng = bỏ phần trong ngoặc + `normalizeText` (bỏ dấu, không phân biệt hoa thường,
  gộp khoảng trắng). Dùng cho gộp kỹ năng và ghép theo tên khi đối chiếu (mục 8.1).

### 6.2 Ngày tháng (`rule.parser.js: parseDateValue`, `parseDateToken`)

- Nhận "2020-01-15", "2020-01", "2020", "03/2020", "T3/2020", "Tháng 3, 2020", "Mar 2020"...
- Tạo `Date` theo UTC (`toDate`). Chỉ có tháng / năm: ngày bắt đầu lấy đầu tháng / đầu năm, ngày kết thúc lấy ngày
  cuối tháng / cuối năm. "Hiện tại", "nay", "present" hoặc không đọc được -> `null` (với `endDate` nghĩa là đang làm).

## 7. Phân tích JD (`job.requirement.service.js: parseJobDescription`)

### 7.1 Tách yêu cầu (`jd-parser/requirement.extractor.js: extractRequirements`, chỉ rule, không gọi AI)

- Đọc từng dòng JD và nhận diện tiêu đề phần (T36b; so sau khi bỏ dấu, chữ thường, có / không dấu ":"; tiêu đề đứng riêng
  hoặc dính liền nội dung như "Yêu cầu: ..."):
  - **Lấy**: phần Yêu cầu ("Yêu cầu ứng viên", "Yêu cầu", "Yêu cầu công việc", "Kỹ năng", "Requirements",
    "Qualifications", "Skills"...) và phần Ưu tiên ("Ưu tiên", "Ưu tiên ứng viên", "Nice to have", "Preferred").
  - **Bỏ qua**: phần mô tả ("Mô tả công việc", "Mô tả", "Trách nhiệm", "Nhiệm vụ", "Công việc cụ thể", "Job Description",
    "Responsibilities"), phần quyền lợi ("Quyền lợi", "Phúc lợi", "Benefits"...) và "Thông tin khác".
  - JD có **ít nhất một** tiêu đề Yêu cầu / Ưu tiên: chỉ lấy dòng nằm dưới hai loại tiêu đề đó (dòng trước tiêu đề đầu tiên
    cũng bỏ). JD **không có** tiêu đề Yêu cầu / Ưu tiên nào (văn bản tự do, hoặc chỉ có "Mô tả công việc"): giữ cách cũ,
    lấy mọi dòng, chỉ bỏ phần quyền lợi và thông tin khác.
  - Mỗi yêu cầu mang `section` (`REQUIREMENT` / `PREFERRED` / `null`) để bộ phân loại biết dòng nằm dưới tiêu đề nào.
- Một dòng tách tiếp theo dấu `;`. `rawText` **giữ nguyên câu gốc** làm dẫn chứng.
- `extractMinYears`: số năm nhỏ nhất trong câu theo các mẫu "tối thiểu / ít nhất / trên N năm", "N+ năm",
  "N-M năm", "N năm trở lên", "N years"... (1–50).
- `splitCombinedNames` tách câu gộp nhiều kỹ năng theo `,` `/` `&` "và" "hoặc" "and" "or" (không tách trong ngoặc).
  **Dấu `/` (Task F5, `protectSkillSlashes`)**: trước khi tách, cụm "A/B" (bỏ khoảng trắng hai bên `/`) khớp name hoặc
  alias của một Skill thì giữ nguyên là một yêu cầu: "CI/CD", "UI/UX", "TCP/IP", "CI / CD". Còn lại tách như cũ:
  "Excel/Word" -> Excel + Word, "MySQL / PostgreSQL" -> MySQL + PostgreSQL. Bảng Skill lấy từ chỉ mục service phân
  tích JD đã nạp (`extractRequirements(description, { skillIndex })`); gọi không kèm chỉ mục thì tách theo `/` như cũ.
  "C/C++" là tên Skill C/C++ nên giữ nguyên (alias "c++", "cpp", "c/c++"; không có alias "c" đơn lẻ);
  `cleanCandidateName` gọt cụm dẫn nhập / kết thúc (`LEADING_PHRASES`, `TRAILING_PHRASES`: "yêu cầu", "thành thạo",
  "sử dụng tốt", "ưu tiên ứng viên có", "là lợi thế", "is a plus"...);
  `isUsableName` loại tên dưới 2 ký tự, không có chữ cái hoặc dài hơn 12 từ.

### 7.2 Phân loại (`jd-parser/requirement.classifier.js: classifyBatch`)

- Dòng nằm dưới tiêu đề **Ưu tiên** (`section = PREFERRED`, T36b): luôn `PREFERRED`, không xét từ khóa, không hỏi LLM.
- **Rule trước** (`classifyByRule`, so sau khi bỏ dấu): có từ khóa bắt buộc ("yêu cầu", "bắt buộc", "phải có",
  "tối thiểu", "thành thạo", "must have", "required") -> `REQUIRED`; có từ khóa ưu tiên ("ưu tiên", "là lợi thế",
  "biết thêm", "nice to have", "plus") -> `PREFERRED`. Có cả hai thì nhóm xuất hiện sớm hơn thắng; trùng vị trí thì
  `PREFERRED` (không nâng lên bắt buộc).
- Rule không quyết được:
  - `NLP_MODE=rule`: để `PREFERRED`, đếm vào `unresolvedCount` (giao diện nhắc HR kiểm tra lại).
  - `hybrid`: gộp mọi câu chưa quyết vào **một** lần gọi Gemini, bắt trả đúng một trong 3 giá trị; giá trị lạ cho một
    mục -> `OPTIONAL`. Thiếu key hoặc Gemini lỗi -> **503**, yêu cầu cũ của tin giữ nguyên.
- Chuẩn hóa tên yêu cầu bằng `expandSkillName` (`expandRequirementName`, mục 6.1b): "Microsoft Excel (nâng cao)" ->
  Excel; "cơ sở dữ liệu (MySQL, PostgreSQL)" -> 2 yêu cầu MySQL, PostgreSQL cùng câu gốc, loại và số năm (như câu
  gộp "Excel, MISA" vốn đã tách thành 2 yêu cầu). HR tự thêm / sửa một yêu cầu thì giữ tên HR nhập, `skillId` tra sau
  khi bỏ phần trong ngoặc (`normalizeName`); quyết định này đã được chủ dự án duyệt. Sau đó trong một transaction
  **xóa toàn bộ yêu cầu cũ và ghi bộ mới**. API trả `{ requirements, mode, unresolvedCount }`.

## 8. Đối chiếu yêu cầu với hồ sơ

Tính trực tiếp mỗi lần gọi (`matching/matcher.js: matchJobWithCandidate`), không lưu bảng ma trận. Với mỗi yêu cầu:

### 8.1 Tìm bằng chứng (`evidence.finder.js: findEvidence`)

Chạy lần lượt kỹ năng -> kinh nghiệm -> học vấn, giữ kết quả mức cao nhất (EXACT > PARTIAL > NONE), gặp EXACT thì dừng;
bằng mức thì giữ nguồn chạy trước. So khớp **theo từ nguyên vẹn** (`tokenize` trên bản đã chuẩn hóa), không so chuỗi con
ký tự; chỗ tìm thấy nằm gọn trong một mục từ điển dài hơn khác tên chuẩn thì bỏ ("React" không khớp trong
"React Native", "Excel" không khớp trong "Excel VBA").

| Nguồn | EXACT | PARTIAL | NONE |
|---|---|---|---|
| Kỹ năng (`matchOneSkill`) | cùng `skillId`; hoặc trùng tên sau chuẩn hóa (bỏ dấu, không phân biệt hoa thường; từ Task F bỏ cả phần trong ngoặc) | cùng một mục từ điển nhưng gọi bằng tên khác (alias); bên thiếu `skillId` tra tên ra **cùng** Skill với bên kia (Task F2); hoặc tên khớp một phần theo từ, xét cả hai chiều | hai `skillId` khác nhau; bên thiếu `skillId` tra tên ra Skill **khác** (Task F2); hai tên thuộc hai mục từ điển khác nhau; không khớp |
| Kinh nghiệm (`findExperienceEvidence`) | (không có) | tên yêu cầu (hoặc alias) xuất hiện trong vị trí, tên công ty, mô tả hay evidence: **luôn PARTIAL** vì chỉ suy ra từ mô tả | không thấy |
| Học vấn (`findEducationEvidence`) | trường / ngành / bằng **trùng nguyên văn** sau chuẩn hóa | có chứa tên yêu cầu | không thấy |

**Ghép theo tên khi thiếu `skillId` (Task F2).** Yêu cầu hoặc kỹ năng của ứng viên có `skillId = null` (lưu trước khi
bảng Skill có kỹ năng đó, hoặc tên ngoài từ điển) vẫn được ghép theo tên. Task F2 chỉ mở rộng **cách tìm** bằng chứng,
**không** đổi quy tắc trạng thái:

- Trùng tên sau chuẩn hóa (`skillNameKey`) -> EXACT, đúng quy tắc "trùng tên sau chuẩn hóa" đã có.
- Bên thiếu `skillId` tra tên trong bảng Skill (`lookupSkillId`; chỉ mục nạp một lần mỗi lượt đối chiếu, gợi ý việc
  làm / ứng viên nạp một lần cho cả vòng lặp). Tra ra **cùng** Skill với bên kia -> PARTIAL (như "cùng mục từ điển,
  gọi bằng alias khác"), **khác** Skill -> NONE (như "hai `skillId` khác nhau"). Một bên tra không ra thì xét tiếp như cũ.
- Ghép theo tên không được nâng ngang ghép theo `skillId` đã lưu: hai kỹ năng cùng Skill nhưng một bên lưu khi chưa có
  Skill chỉ ra UNCERTAIN; phân tích lại CV / JD để lưu `skillId` thì ra SUPPORTED. Quyết định đã được chủ dự án duyệt.
- Khớp một phần theo từ vẫn xét trên tên đầy đủ (kể cả phần trong ngoặc), nên kỹ năng cũ "Cơ sở dữ liệu (MySQL,
  PostgreSQL)" vẫn khớp một phần với yêu cầu MySQL như trước.

### 8.2 Yêu cầu có số năm (`matcher.js: resolveEvidence`, `evidence.finder.js: checkYearsRequirement`)

Khi yêu cầu có `minYears`, bằng chứng kỹ năng / học vấn **không đủ** để ra EXACT:

- Lấy các kinh nghiệm liên quan (khớp tên yêu cầu ở vị trí, công ty, mô tả, evidence), cộng thời gian bằng
  `calculateYears` (gộp chồng lấn, `endDate = null` tính tới hôm nay).
- Đủ số năm -> EXACT; có kinh nghiệm liên quan nhưng thiếu năm (hoặc không có ngày) -> PARTIAL.
- Không có kinh nghiệm liên quan nhưng có bằng chứng kỹ năng / học vấn -> PARTIAL. Không có gì -> NONE.

### 8.3 Trạng thái và coverage

- Ánh xạ (chỉ 3 giá trị enum `MatchStatus`): EXACT -> `SUPPORTED` (Có bằng chứng), PARTIAL -> `UNCERTAIN`
  (Chưa chắc chắn), NONE -> `NOT_FOUND` (Không tìm thấy).
- `coverage.js: calculateCoverage`:

  ```
  coverage = số yêu cầu SUPPORTED / tổng số yêu cầu của tin × 100, làm tròn 1 chữ số thập phân
  ```

  Tính trên **toàn bộ** yêu cầu của tin, **không trọng số**: REQUIRED, PREFERRED, OPTIONAL như nhau; UNCERTAIN không
  được tính là có bằng chứng. Tin chưa có yêu cầu: `total = 0`, `coverage = 0` (không chia cho 0) và kèm câu
  "Tin tuyển dụng chưa có yêu cầu để đối chiếu.". Mọi kết quả kèm `COVERAGE_NOTE`: coverage chỉ hỗ trợ đối chiếu, không phải điểm năng
  lực, không phải quyết định tuyển dụng.
- Lúc nộp đơn (`application.service.js: applyForJob`), coverage được tính một lần và lưu vào `Application.coverage`
  (tin chưa có yêu cầu thì lưu `null`). Xem đơn sau đó (`getApplicationDetail`) thì ma trận được **tính lại** theo hồ sơ
  hiện tại, kèm `coverageAtApply` là giá trị đã lưu.
- Gợi ý (`recommend.service.js`): việc làm đang mở đã có yêu cầu, xếp coverage giảm dần (mặc định 10, tối đa 50 tin);
  hồ sơ chưa có dữ liệu phân tích thì trả danh sách rỗng kèm thông báo.

### 8.4 Chú thích trên Badge trạng thái và quy tắc đầy đủ

Trong bảng đối chiếu (trang Chi tiết đối chiếu của ứng viên và hộp đối chiếu của nhà tuyển dụng), mỗi Badge trạng thái
có một câu chú thích (`components/matching/MatchStatusBadge.jsx`): rê chuột thì hiện qua thuộc tính `title`, bấm
(cảm ứng / bàn phím) thì hiện ngay dưới Badge. Câu ngắn chỉ để đọc nhanh; quy tắc đầy đủ là các mục 8.1, 8.2 ở trên,
tóm lại như sau.

| Trạng thái | Câu trên giao diện | Quy tắc đầy đủ |
|---|---|---|
| Có bằng chứng (`SUPPORTED`, EXACT) | Hồ sơ có kỹ năng hoặc bằng cấp đúng với yêu cầu. | Kỹ năng cùng `skillId` hoặc trùng tên sau chuẩn hóa; hoặc trường / ngành / bằng trùng nguyên văn sau chuẩn hóa. **Yêu cầu có số năm** (`minYears`): kỹ năng / học vấn khớp chưa đủ, tổng thời gian các kinh nghiệm liên quan phải đủ số năm (mục 8.2). |
| Chưa chắc chắn (`UNCERTAIN`, PARTIAL) | Hồ sơ có dấu hiệu liên quan nhưng chưa đủ rõ. | Kỹ năng ghi bằng tên khác của cùng mục từ điển (alias) hoặc tra ra cùng Skill; tên khớp một phần theo từ; tên yêu cầu chỉ xuất hiện trong phần kinh nghiệm (luôn PARTIAL); học vấn chỉ chứa tên yêu cầu; **yêu cầu có số năm** mà kinh nghiệm liên quan chưa đủ năm, không có ngày, hoặc chỉ có bằng chứng kỹ năng / học vấn. |
| Không tìm thấy (`NOT_FOUND`, NONE) | Hồ sơ chưa có thông tin về yêu cầu này. | Không kỹ năng, kinh nghiệm hay học vấn nào nhắc tới yêu cầu. **Hai kỹ năng khác nhau không tính là khớp**: hai `skillId` khác nhau, hoặc bên thiếu `skillId` tra ra Skill khác, đều ra NONE, kể cả khi tên giống nhau một phần (Java và JavaScript; React và React Native; Excel và Excel VBA; SQL và MySQL). So khớp theo từ nguyên vẹn nên "Java" không khớp trong "JavaScript". |

Ví dụ yêu cầu có số năm: "Tối thiểu 2 năm kinh nghiệm kế toán tổng hợp" với hồ sơ có kỹ năng Kế toán tổng hợp nhưng
kinh nghiệm chưa đủ 2 năm ra Chưa chắc chắn, đủ 2 năm ra Có bằng chứng (mục 10, ví dụ 2).

## 9. File CV gửi kèm đơn và hồ sơ dùng để đối chiếu (T35g)

- Mỗi đơn lưu **riêng** CV ứng viên chọn lúc nộp (`Application.cvId`, khóa ngoại `onDelete: Restrict`). Đơn mới bắt
  buộc gửi `cvId`; CV phải thuộc chính ứng viên và còn file (`application.service.js: getCvToAttach`). Nhà tuyển dụng
  xem đúng file đó (`GET /api/cvs/:id/file`). CV đã gửi kèm đơn thì không xóa được.
- **Đối chiếu không đọc file CV của đơn.** Ma trận và coverage dùng **hồ sơ hiện tại** của ứng viên (bảng
  CandidateSkill, CandidateExperience, CandidateEducation), tức kết quả của lần phân tích CV gần nhất cộng các chỉnh
  sửa, xác nhận của ứng viên. Vì vậy ứng viên có thể gửi kèm CV A trong khi hồ sơ được phân tích từ CV B; hộp ứng
  tuyển nói rõ điều này ("Hồ sơ của bạn chưa được cập nhật từ CV này."). CV phân tích lỗi vẫn gửi kèm được; khi
  chọn CV đó, hộp ứng tuyển ghi "CV này chưa phân tích được nên không cập nhật vào hồ sơ. Bạn vẫn gửi kèm đơn được.".
- Đơn nộp trước T35g có `cvId = null`: giao diện hiện CV hiện tại của ứng viên kèm ghi chú "Đang hiển thị CV hiện tại của bạn".

## 10. Hai ví dụ chạy tay

Cả hai dùng CV và JD tự viết, chạy bằng đúng các hàm `parseCV` (chế độ rule), `extractRequirements`,
`classifyBatch` (rule), `normalizeSkillName` / `resolveSkillId`, `findEvidence` / `checkYearsRequirement` và
`calculateCoverage`; bảng Skill đọc từ database test. Không gọi Gemini, không ghi database.

**CV mẫu** (tự viết):

```
NGUYỄN THỊ MẪU
Kế toán tổng hợp
Email: mau.nguyen@example.com | 0901 234 567
KỸ NĂNG
Thành thạo MS Excel, MISA; lập Báo cáo tài chính
KINH NGHIỆM LÀM VIỆC
Kế toán viên – Công ty TNHH Mẫu (03/2021 – nay)
HỌC VẤN
Đại học Kinh tế – chuyên ngành Kế toán (2016 – 2020)
```

**JD mẫu** (tự viết):

```
Mô tả công việc
- Lập báo cáo thuế hằng tháng
Yêu cầu ứng viên
- Tối thiểu 2 năm kinh nghiệm kế toán tổng hợp
- Thành thạo Excel, MISA
- Có kiến thức về thuế
Ưu tiên
- Ưu tiên ứng viên có chứng chỉ CPA
Quyền lợi
- Thưởng tháng 13
```

### Ví dụ 1: phân tích ở chế độ rule

Kết quả bóc CV:

| Cụm trong CV (`rawName`) | Tên chuẩn | `skillId` | Nguồn |
|---|---|---|---|
| Kế toán tổng hợp | Kế toán tổng hợp | có | RULE |
| lập Báo cáo tài chính | Báo cáo tài chính | có | RULE |
| MS Excel | Excel | có | RULE |
| MISA | MISA | có | RULE |

Email và số điện thoại (`0901234567`) bóc được; rule tính được tổng 5,7 năm từ khoảng "03/2021 – nay" nhưng **không lưu
kinh nghiệm, học vấn** (chế độ rule chỉ bóc kỹ năng). Hồ sơ sau khi lưu chỉ có 4 kỹ năng trên.

Kết quả tách JD: 5 yêu cầu (JD có tiêu đề "Yêu cầu ứng viên" nên chỉ lấy phần Yêu cầu và Ưu tiên; dòng dưới "Mô tả công
việc" và phần "Quyền lợi" bị bỏ, T36b), `unresolvedCount = 1`.

| Câu gốc | Tên yêu cầu | Loại | Số năm | Trạng thái |
|---|---|---|---|---|
| Tối thiểu 2 năm kinh nghiệm kế toán tổng hợp | Kế toán tổng hợp | REQUIRED ("tối thiểu") | 2 | UNCERTAIN |
| Thành thạo Excel, MISA | Excel | REQUIRED ("thành thạo") | | SUPPORTED |
| Thành thạo Excel, MISA | MISA | REQUIRED | | SUPPORTED |
| Có kiến thức về thuế | Có kiến thức về thuế | PREFERRED (rule không quyết được) | | NOT_FOUND |
| Ưu tiên ứng viên có chứng chỉ CPA | CPA | PREFERRED (dòng dưới tiêu đề "Ưu tiên") | | NOT_FOUND |

- "Excel": yêu cầu và kỹ năng "MS Excel" cùng `skillId` -> EXACT -> SUPPORTED.
- "Kế toán tổng hợp": kỹ năng khớp nhưng yêu cầu có `minYears = 2` mà hồ sơ không có kinh nghiệm -> PARTIAL ->
  UNCERTAIN (mục 8.2).
- Coverage = 2/5 = **40%** (1 chưa chắc chắn, 2 không tìm thấy).

Dòng "Có kiến thức về thuế" không có từ khóa nên rule không phân loại được (để PREFERRED), tên cũng không được gọt về
"Thuế": giới hạn của bộ tách JD bằng rule. Trước T36b dòng mô tả "Lập báo cáo thuế hằng tháng" cũng bị coi là yêu cầu
(6 yêu cầu, coverage 33,3%).

### Ví dụ 2: hồ sơ có kinh nghiệm (dữ liệu như chế độ hybrid bóc được, hoặc ứng viên tự nhập)

Cùng JD, hồ sơ thêm một kinh nghiệm nhập tay (không gọi Gemini): vị trí "Kế toán tổng hợp", Công ty TNHH Mẫu,
từ 03/2021, đang làm; học vấn Đại học Kinh tế, ngành Kế toán.

- Kinh nghiệm liên quan "Kế toán tổng hợp" kéo dài hơn 2 năm -> `checkYearsRequirement` trả EXACT -> SUPPORTED.
  Coverage = 3/5 = **60%**.
- Đổi ngày bắt đầu thành 01/2025 (chưa đủ 2 năm) -> PARTIAL -> UNCERTAIN, coverage quay về **40%**.

Ví dụ này cho thấy: coverage chỉ đếm yêu cầu có bằng chứng rõ ràng trong hồ sơ; cùng một CV nhưng khác chế độ phân
tích (rule không lưu kinh nghiệm) sẽ ra coverage khác, vì vậy coverage không được dùng như điểm năng lực.

## 11. Giới hạn đã biết (để nêu trong khóa luận)

- Không OCR: PDF bản scan không trích được chữ (dưới 100 ký tự chữ thì CV FAILED với câu hướng dẫn, U1).
- Bước vá chữ bị tách dấu (U1) là bước phòng ngừa, chỉ kiểm chứng trên dữ liệu giả lập, chưa có CV thật nào kích hoạt;
  nếu kích hoạt, PDF không giữ hai dấu cách ở ranh giới từ còn khoảng 2-3% chỗ hai từ dính nhau.
- Bước trích chữ PDF (`pdf-parse`) đôi khi làm dính hai từ (CV TopCV thật: khoảng 9/404 từ, kiểu "vàDjango").
- Kỹ năng bằng rule chỉ nhận cụm có trong bảng Skill; kỹ năng ngoài từ điển chỉ có ở chế độ hybrid.
- Chế độ rule không bóc kinh nghiệm, học vấn nên yêu cầu có số năm thường chỉ ra UNCERTAIN.
- Bộ tách JD dựa trên tiêu đề phần và từ khóa: JD không có tiêu đề Yêu cầu / Ưu tiên thì câu mô tả công việc vẫn có thể
  thành yêu cầu; câu không có từ khóa (và không nằm dưới tiêu đề Ưu tiên) thì không phân loại được bằng rule (chế độ rule
  để PREFERRED, HR nên kiểm tra lại). Tiêu đề lạ ngoài danh sách không được nhận.
- Đối chiếu dùng hồ sơ hiện tại, không dùng file CV gửi kèm đơn (mục 9).
- Mục tiêu nghề nghiệp bằng rule chỉ nhận theo danh sách tiêu đề; CV nhiều cột có thể làm đoạn mục tiêu lẫn chữ của
  cột bên cạnh (mục 5.1).
- Skill Go (đã duyệt, theo quy tắc khóa ngắn): rule chỉ nhận "GO" viết HOA đứng riêng hoặc "Golang"; "Go" viết hoa
  chữ đầu trong CV không được bóc bằng rule (Gemini trả tên "Go" thì vẫn tra ra Skill Go).
- Cụm "A/B" chỉ giữ nguyên khi cả cụm là name / alias của một Skill (mục 7.1); "thiết kế UI/UX" ra một yêu cầu nhưng
  không gắn Skill vì cả tên dài hơn alias (khớp một phần theo từ khi đối chiếu).
- Phần mô tả trong ngoặc bị bỏ khỏi tên kỹ năng ("nâng cao", "3 năm"); câu gốc và evidence vẫn giữ nguyên văn.
