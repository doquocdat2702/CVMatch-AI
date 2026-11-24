const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const multer = require('multer');

const env = require('./env');
const prisma = require('./prisma');

const UPLOAD_PATH = path.resolve(process.cwd(), env.UPLOAD_DIR);

// Tự tạo thư mục lưu file nếu chưa có
if (!fs.existsSync(UPLOAD_PATH)) {
  fs.mkdirSync(UPLOAD_PATH, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, UPLOAD_PATH);
  },
  filename: (req, file, cb) => {
    // Tên file: {uuid}.upload, không dùng tên gốc do người dùng gửi lên. U1: lưu tạm với đuôi trung tính, middleware
    // kiểm nội dung (upload.middleware.js) xong mới đổi thành .pdf / .docx theo nội dung thật, sai định dạng thì xóa
    prisma.candidateProfile
      .findUnique({ where: { userId: req.user.userId } })
      .then((profile) => {
        if (!profile) {
          const err = new Error('Không tìm thấy hồ sơ ứng viên');
          err.statusCode = 404;
          return cb(err);
        }

        req.candidateProfileId = profile.id;
        return cb(null, `${crypto.randomUUID()}.upload`);
      })
      .catch((err) => cb(err));
  },
});

module.exports = { storage, UPLOAD_PATH };
