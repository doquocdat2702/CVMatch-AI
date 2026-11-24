// Làm sạch text dùng chung cho mọi extractor (PDF, DOCX)
function cleanText(rawText) {
  if (typeof rawText !== 'string') {
    return '';
  }

  // Chuẩn hóa ký tự xuống dòng
  let text = rawText.replace(/\r\n/g, '\n').replace(/\r/g, '\n');

  // Bỏ ký tự điều khiển, giữ lại xuống dòng và tab
  let cleaned = '';
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    const code = text.charCodeAt(i);
    if (ch === '\n') {
      cleaned += ch;
    } else if (ch === '\t') {
      cleaned += ' ';
    } else if (code >= 32 && code !== 127) {
      cleaned += ch;
    }
  }
  text = cleaned;

  text = text
    // Gộp khoảng trắng liên tiếp trong cùng một dòng
    .split('\n')
    .map((line) => line.replace(/[  ]+/g, ' ').trim())
    .join('\n');

  // Gộp nhiều dòng trống liên tiếp thành một dòng trống
  text = text.replace(/\n{3,}/g, '\n\n');

  return text.trim();
}

// ===== Đọc được chữ hay không (U1, mục C) =====
// PDF dạng ảnh chụp / bản scan (không OCR) hoặc file gần như rỗng: bỏ khoảng trắng còn dưới 100 ký tự thì coi như không
// đọc được chữ. Câu lỗi ghi thẳng vào CV.errorMessage (cv.service.js: extractCvText) và trả cho ứng viên
const MIN_READABLE_CHARS = 100;
const NO_TEXT_MESSAGE =
  'Phân tích thất bại: không đọc được chữ trong file. CV của bạn có thể là ảnh chụp hoặc bản scan. ' +
  'Bạn hãy tải lên bản PDF có chữ chọn được.';
// U1b: câu riêng cho file Word (DOCX) dưới 100 ký tự chữ
const NO_TEXT_DOCX_MESSAGE =
  'Phân tích thất bại: không đọc được chữ trong file. File Word của bạn có thể chỉ chứa ảnh hoặc không có nội dung ' +
  'chữ. Bạn hãy kiểm tra lại file rồi tải lên lại.';

function hasUsableText(text) {
  const meaningful = String(text || '').replace(/\s/g, '');
  return meaningful.length >= MIN_READABLE_CHARS;
}

// ===== Vá chữ bị tách dấu (U1, mục B) =====
// Bước PHÒNG NGỪA: một số bộ đọc PDF trả chữ bị chèn dấu cách quanh ký tự có dấu: "TR Ầ N V Ă N HI Ề N",
// "Mụ c tiêu ngh ề  nghi ệ p" (đo được bằng pypdf trên một CV TopCV; pdf-parse 2.4.5 mà hệ thống dùng đọc chính CV đó
// bình thường, 5,7% token 1 ký tự). Chưa có CV thật nào kích hoạt bước này; chỉ kiểm chứng trên dữ liệu giả lập. Ranh giới thật giữa hai từ là CHUỖI 2 dấu cách trở lên ("ngh ề  nghi"), nên bước này
// phải chạy trên chữ thô, TRƯỚC cleanText (cleanText gộp mọi khoảng trắng thành một).
// - Phát hiện: tỉ lệ token (tách theo khoảng trắng) dài đúng 1 ký tự > 25% VÀ có ít nhất 50 token. CV bình thường có tỉ
//   lệ thấp nên không bị đụng tới (trả nguyên văn bản cũ).
// - Vá: với mỗi dấu cách ĐƠN, nếu một bên là chữ cái và bên kia là ký tự có dấu (chữ cái ngoài a-z, A-Z) thì bỏ dấu cách
//   đó; xong gộp chuỗi 2 dấu cách trở lên thành 1. Không có ngoại lệ cho chữ hoa (đã thử, kết quả xấu hơn).
// - Hạn chế đã biết, chấp nhận: khoảng 2-3% chỗ hai từ bị dính ("cánhân", "vàDjango") khi từ có dấu đứng cuối từ.
// Văn bản được chuẩn hóa NFC trước khi đếm và vá (ký tự có dấu dạng tổ hợp thành một ký tự); văn bản không cần vá trả
// nguyên như lúc nhận.
const SPLIT_TOKEN_RATIO = 0.25;
const SPLIT_MIN_TOKENS = 50;
const LETTER = /^\p{L}$/u;
const ASCII_LETTER = /^[A-Za-z]$/;

function isLetter(ch) {
  return typeof ch === 'string' && LETTER.test(ch);
}

function isAccentedLetter(ch) {
  return isLetter(ch) && !ASCII_LETTER.test(ch);
}

// Đếm token (tách theo khoảng trắng) và số token dài đúng 1 ký tự
function measureSingleCharTokens(text) {
  const tokens = String(text || '').split(/\s+/).filter(Boolean);
  const single = tokens.filter((token) => [...token].length === 1).length;
  return { tokens: tokens.length, single, ratio: tokens.length ? single / tokens.length : 0 };
}

// Trả { text, applied, before, after }: applied = true khi bước vá chạy (before / after là số đo trước / sau)
function repairSplitDiacritics(rawText) {
  if (typeof rawText !== 'string' || !rawText) {
    return { text: rawText, applied: false, before: measureSingleCharTokens(''), after: null };
  }
  const normalized = rawText.normalize('NFC');
  const before = measureSingleCharTokens(normalized);
  if (!(before.ratio > SPLIT_TOKEN_RATIO && before.tokens >= SPLIT_MIN_TOKENS)) {
    return { text: rawText, applied: false, before, after: null };
  }

  const chars = [...normalized];
  let repaired = '';
  for (let i = 0; i < chars.length; i += 1) {
    const ch = chars[i];
    if (ch === ' ' && chars[i - 1] !== ' ' && chars[i + 1] !== ' ') {
      const prev = chars[i - 1];
      const next = chars[i + 1];
      if ((isLetter(prev) && isAccentedLetter(next)) || (isAccentedLetter(prev) && isLetter(next))) {
        continue;
      }
    }
    repaired += ch;
  }
  repaired = repaired.replace(/ {2,}/g, ' ');

  const after = measureSingleCharTokens(repaired);
  // Một dòng log để đối chiếu khi đánh giá; không ghi nội dung CV
  console.info(
    `[CV] Vá chữ bị tách dấu: ${before.single}/${before.tokens} token dài 1 ký tự ` +
      `(${(before.ratio * 100).toFixed(1)}%), sau khi vá còn ${after.single}/${after.tokens} (${(after.ratio * 100).toFixed(1)}%)`
  );
  return { text: repaired, applied: true, before, after };
}

module.exports = {
  cleanText,
  hasUsableText,
  repairSplitDiacritics,
  measureSingleCharTokens,
  MIN_READABLE_CHARS,
  NO_TEXT_MESSAGE,
  NO_TEXT_DOCX_MESSAGE,
};
