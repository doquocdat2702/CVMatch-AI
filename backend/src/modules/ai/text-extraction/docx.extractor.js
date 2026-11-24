const fs = require('fs');
const mammoth = require('mammoth');

const { cleanText, hasUsableText, repairSplitDiacritics, NO_TEXT_DOCX_MESSAGE } = require('./text-cleaner');

function createError(message) {
  const err = new Error(message);
  err.statusCode = 400;
  return err;
}

// Trích xuất text thuần từ file DOCX
async function extractFromDocx(filePath) {
  let buffer;
  try {
    buffer = await fs.promises.readFile(filePath);
  } catch (err) {
    throw createError('Không đọc được file CV. Vui lòng tải file lên lại.');
  }

  let result;
  try {
    result = await mammoth.extractRawText({ buffer });
  } catch (err) {
    throw createError('File Word bị hỏng hoặc không đọc được. Vui lòng chọn file khác.');
  }

  // U1: vá chữ bị tách dấu trên chữ thô (trước cleanText), rồi mới làm sạch
  const text = cleanText(repairSplitDiacritics(result && result.value).text);

  if (!hasUsableText(text)) {
    // U1b: dưới 100 ký tự chữ (bỏ khoảng trắng) coi như không đọc được; câu riêng cho file Word (PDF dùng NO_TEXT_MESSAGE)
    throw createError(NO_TEXT_DOCX_MESSAGE);
  }

  return text;
}

module.exports = { extractFromDocx };
