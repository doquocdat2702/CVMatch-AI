// Đổi email đăng nhập của một tài khoản quản trị viên (ADMIN). Không có màn hình / API đổi email nên dùng lệnh này.
// Chạy trong thư mục backend (đọc DATABASE_URL từ .env; DB test thì thêm --env-file=.env.test):
//   node scripts/change-admin-email.js <email hiện tại> <email mới>
// Lệnh chỉ đổi cột email của đúng tài khoản đó (mật khẩu, vai trò, trạng thái giữ nguyên), hỏi y/N trước khi ghi,
// không xóa dữ liệu. Sau khi đổi, sửa ADMIN_EMAIL trong .env cho khớp: seed và reset-admin-password.js tìm admin
// theo ADMIN_EMAIL (để email cũ thì seed sẽ tạo thêm một admin mới).
require('dotenv').config();

const readline = require('readline');
const prisma = require('../src/config/prisma');

// Cùng quy tắc với đăng ký / tạo nhà tuyển dụng (auth.service.js, admin.service.js) và cột User.email (191 ký tự)
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MAX_EMAIL_LENGTH = 191;

function ask(question) {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  return new Promise((resolve) => {
    rl.question(question, (answer) => {
      rl.close();
      resolve(answer.trim().toLowerCase());
    });
  });
}

// Tên database trong DATABASE_URL (không in user / mật khẩu)
function databaseName() {
  const url = process.env.DATABASE_URL || '';
  return url.split('/').pop().split('?')[0] || '(không rõ)';
}

async function main() {
  const [rawFrom, rawTo] = process.argv.slice(2);
  if (!rawFrom || !rawTo) {
    throw new Error('Cách dùng: node scripts/change-admin-email.js <email hiện tại> <email mới>');
  }
  const from = rawFrom.trim().toLowerCase();
  const to = rawTo.trim().toLowerCase();

  if (!EMAIL_REGEX.test(to)) throw new Error(`Email mới "${to}" không hợp lệ.`);
  if (to.length > MAX_EMAIL_LENGTH) throw new Error(`Email mới dài quá ${MAX_EMAIL_LENGTH} ký tự.`);
  if (from === to) throw new Error('Email mới trùng email hiện tại, không có gì để đổi.');

  const user = await prisma.user.findUnique({ where: { email: from }, include: { role: true } });
  if (!user) throw new Error(`Không tìm thấy tài khoản ${from}.`);
  if (user.role.name !== 'ADMIN') {
    throw new Error(`Tài khoản ${from} không phải ADMIN (vai trò hiện tại: ${user.role.name}).`);
  }
  const taken = await prisma.user.findUnique({ where: { email: to } });
  if (taken) throw new Error(`Email ${to} đã thuộc một tài khoản khác.`);

  console.log(`Database: ${databaseName()}`);
  console.log(`Đổi email quản trị viên: ${from} -> ${to}`);
  const answer = await ask('Tiếp tục? (y/N) ');
  if (answer !== 'y') {
    console.log('Đã hủy, không đổi gì.');
    return;
  }

  await prisma.user.update({ where: { id: user.id }, data: { email: to } });
  console.log(`Đã đổi email quản trị viên thành ${to}.`);
  if (process.env.ADMIN_EMAIL && process.env.ADMIN_EMAIL.trim().toLowerCase() !== to) {
    console.log(`Nhớ sửa ADMIN_EMAIL trong file .env thành ${to}.`);
  }
}

main()
  .catch((err) => {
    console.error('Đổi email thất bại:', err.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
