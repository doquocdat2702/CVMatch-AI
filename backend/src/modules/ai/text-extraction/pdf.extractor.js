const fs = require('fs');
const { PDFParse } = require('pdf-parse');

const { cleanText, hasUsableText, repairSplitDiacritics, NO_TEXT_MESSAGE } = require('./text-cleaner');

function createError(message) {
  const err = new Error(message);
  err.statusCode = 400;
  return err;
}

// Trích xuất text thuần từ file PDF
async function extractFromPdf(filePath) {
  let buffer;
  try {
    buffer = await fs.promises.readFile(filePath);
  } catch (err) {
    throw createError('Không đọc được file CV. Vui lòng tải file lên lại.');
  }

  let parser;
  let result;
  try {
    parser = new PDFParse({ data: buffer });
    // pageJoiner rỗng để không chèn dòng đánh dấu số trang vào text
    result = await parser.getText({ pageJoiner: '\n' });
  } catch (err) {
    throw createError('File PDF bị hỏng hoặc không đọc được. Vui lòng chọn file khác.');
  } finally {
    if (parser) {
      await parser.destroy().catch(() => {});
    }
  }

  // U1: vá chữ bị tách dấu trên chữ thô (trước cleanText), rồi mới làm sạch
  const text = cleanText(repairSplitDiacritics(result && result.text).text);

  // U1: dưới 100 ký tự chữ (bỏ khoảng trắng) coi như PDF dạng ảnh chụp / bản scan (không OCR)
  if (!hasUsableText(text)) {
    throw createError(NO_TEXT_MESSAGE);
  }

  return text;
}

module.exports = { extractFromPdf };
