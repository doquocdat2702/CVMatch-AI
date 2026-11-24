const fs = require('fs');
const path = require('path');
const multer = require('multer');

const { storage } = require('../config/multer');
const { error } = require('../utils/response');

const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5MB

// ===== Nhận diện định dạng CV theo NỘI DUNG file (U1) =====
// Không tin đuôi tên file, không tin Content-Type trình duyệt gửi: chỉ byte trong file quyết định.
// - PDF: có chuỗi "%PDF-" trong 1024 byte đầu (đặc tả PDF cho phép rác trước header, vd CV TopCV bắt đầu bằng "\n").
// - DOCX: sau khi bỏ UTF-8 BOM và byte trắng ở đầu (tối đa 8 byte) là "PK\x03\x04" (file zip), VÀ trong file có
//   "word/document.xml" (tên file trong zip lưu dạng chữ thường, phân biệt với XLSX / PPTX / ZIP thường).
// Không phải hai loại trên thì đoán loại để báo đúng cách xử lý cho ứng viên.
const PDF_HEADER = Buffer.from('%PDF-', 'latin1');
const PDF_SEARCH_BYTES = 1024;
const ZIP_HEADER = Buffer.from([0x50, 0x4b, 0x03, 0x04]);
const MAX_LEADING_SKIP = 8;
const LEADING_SKIP_BYTES = new Set([0x09, 0x0a, 0x0d, 0x20]);

const MESSAGES = {
  DOC_LEGACY: 'Đây là file .doc định dạng cũ. Bạn hãy mở bằng Word rồi lưu lại dạng PDF hoặc .docx, sau đó tải lên lại.',
  IMAGE: 'Đây là file ảnh. Hệ thống cần CV dạng văn bản để đọc được nội dung, bạn hãy xuất CV thành PDF rồi tải lên lại.',
  ZIP_NOT_DOCX: 'File nén này không phải CV dạng .docx. Bạn hãy tải lên file PDF hoặc .docx.',
  UNSUPPORTED: 'Định dạng này chưa được hỗ trợ. Bạn hãy lưu CV thành PDF rồi tải lên lại.',
  UNKNOWN: 'Nội dung file không phải PDF hoặc DOCX. Vui lòng chọn file khác. Hệ thống chỉ nhận file PDF hoặc .docx.',
};

// Vị trí bắt đầu nội dung sau UTF-8 BOM (EF BB BF) và byte trắng ở đầu, bỏ qua tối đa 8 byte
function contentStart(buffer) {
  let offset = 0;
  if (buffer.length >= 3 && buffer[0] === 0xef && buffer[1] === 0xbb && buffer[2] === 0xbf) {
    offset = 3;
  }
  while (offset < buffer.length && offset < MAX_LEADING_SKIP && LEADING_SKIP_BYTES.has(buffer[offset])) {
    offset += 1;
  }
  return offset;
}

function startsWithAt(buffer, offset, signature) {
  return buffer.length >= offset + signature.length && buffer.subarray(offset, offset + signature.length).equals(signature);
}

// buffer: toàn bộ nội dung file (đã giới hạn 5 MB). Trả { type: 'PDF' | 'DOCX' } hoặc { type: null, reason }
function detectCvFileType(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
    return { type: null, reason: 'UNKNOWN' };
  }

  if (buffer.subarray(0, PDF_SEARCH_BYTES).indexOf(PDF_HEADER) !== -1) {
    return { type: 'PDF' };
  }

  const start = contentStart(buffer);
  if (startsWithAt(buffer, start, ZIP_HEADER)) {
    if (buffer.indexOf('word/document.xml', 0, 'latin1') !== -1) {
      return { type: 'DOCX' };
    }
    // ODT (OpenDocument) cũng là zip, có content.xml
    if (buffer.indexOf('content.xml', 0, 'latin1') !== -1) {
      return { type: null, reason: 'UNSUPPORTED' };
    }
    return { type: null, reason: 'ZIP_NOT_DOCX' };
  }

  if (startsWithAt(buffer, 0, Buffer.from([0xd0, 0xcf, 0x11, 0xe0]))) {
    return { type: null, reason: 'DOC_LEGACY' };
  }
  if (startsWithAt(buffer, 0, Buffer.from([0xff, 0xd8, 0xff])) || startsWithAt(buffer, 0, Buffer.from([0x89, 0x50, 0x4e, 0x47]))) {
    return { type: null, reason: 'IMAGE' };
  }
  if (startsWithAt(buffer, start, Buffer.from('{\\rtf', 'latin1'))) {
    return { type: null, reason: 'UNSUPPORTED' };
  }
  return { type: null, reason: 'UNKNOWN' };
}

const EXTENSION_BY_TYPE = { PDF: '.pdf', DOCX: '.docx' };

// Kiểm file vừa lưu theo nội dung: sai định dạng thì xóa ngay và báo câu theo loại file.
// Đúng thì đổi đuôi file lưu tạm (.upload) thành .pdf / .docx theo nội dung, ghi req.file.detectedType cho cv.service
async function verifyUploadedFile(req, res, next) {
  if (!req.file) {
    return next();
  }

  let detected;
  try {
    detected = detectCvFileType(await fs.promises.readFile(req.file.path));
  } catch (err) {
    await fs.promises.unlink(req.file.path).catch(() => {});
    return next(err);
  }

  if (!detected.type) {
    await fs.promises.unlink(req.file.path).catch(() => {});
    return error(res, MESSAGES[detected.reason] || MESSAGES.UNKNOWN, 400);
  }

  try {
    const parsed = path.parse(req.file.path);
    const finalPath = path.join(parsed.dir, `${parsed.name}${EXTENSION_BY_TYPE[detected.type]}`);
    if (finalPath !== req.file.path) {
      await fs.promises.rename(req.file.path, finalPath);
      req.file.path = finalPath;
      req.file.filename = path.basename(finalPath);
    }
    req.file.detectedType = detected.type;
  } catch (err) {
    await fs.promises.unlink(req.file.path).catch(() => {});
    return next(err);
  }

  return next();
}

// U1: không còn lọc theo đuôi tên file / Content-Type trước khi lưu (cả hai do client tự khai). Mọi file tới 5 MB
// được lưu tạm rồi verifyUploadedFile kiểm theo nội dung, nhờ vậy file .doc, ảnh... nhận được câu hướng dẫn đúng loại
const upload = multer({
  storage,
  limits: { fileSize: MAX_FILE_SIZE },
  // Trình duyệt gửi tên file dạng UTF-8; mặc định multer đọc theo latin1 làm hỏng tên tiếng Việt
  defParamCharset: 'utf8',
});

// Nhận đúng 1 file ở field "file", dịch lỗi của multer sang format chuẩn,
// rồi kiểm tra nội dung file đã lưu
function uploadSingleFile(req, res, next) {
  upload.single('file')(req, res, (err) => {
    if (!err) {
      return verifyUploadedFile(req, res, next);
    }

    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        return error(res, 'File vượt quá 5 MB. Vui lòng chọn file nhỏ hơn.', 400);
      }
      if (err.code === 'LIMIT_UNEXPECTED_FILE') {
        return error(res, 'Không nhận được file. Vui lòng chọn lại file.', 400);
      }
      return error(res, `Tải file thất bại. Vui lòng thử lại.`, 400);
    }

    return next(err);
  });
}

module.exports = uploadSingleFile;
module.exports.detectCvFileType = detectCvFileType;
module.exports.CV_FILE_MESSAGES = MESSAGES;
