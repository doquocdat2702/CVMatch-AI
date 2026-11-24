// Tìm file mồ côi trong thư mục upload (QA-05): file trên đĩa không còn bản ghi nào trong DB đang cấu hình trỏ tới.
// "Đang dùng" = CV.filePath (mọi CV, mọi trạng thái) hoặc CandidateProfile.avatarPath. Schema không có xóa mềm
// (CV bị xóa là xóa hẳn bản ghi), nên mọi bản ghi CV còn trong bảng đều tính là đang dùng.
//
// Cách chạy (thư mục backend):
//   node --env-file=.env.test scripts/find-orphan-uploads.js                 -> CHỈ LIỆT KÊ (mặc định)
//   node --env-file=.env.test scripts/find-orphan-uploads.js --quarantine    -> chuyển file mồ côi vào _mo_coi/<ngày>/
//
// Script KHÔNG xóa file nào và KHÔNG ghi DB (chỉ đọc). --quarantine chỉ DI CHUYỂN (fs.rename) sau khi hỏi y/N.
// File sửa đổi trong 60 phút gần nhất bị bỏ qua (có thể là CV / ảnh đang tải lên, chưa kịp có bản ghi).
// U1b: file tạm <uuid>.upload (multer lưu tạm trước khi kiểm nội dung, U1) không bao giờ có bản ghi; còn sót khi tiến trình
// dừng giữa lúc tải lên. Chúng được tính là mồ côi như mọi file khác (cùng quy tắc 60 phút) và được liệt kê riêng.
'use strict';

const fs = require('fs');
const path = require('path');
const readline = require('readline');
const { PrismaClient } = require('@prisma/client');

const QUARANTINE_DIR_NAME = '_mo_coi';
const RECENT_MS = 60 * 60 * 1000;
const OLDEST_SHOWN = 20;
const QUARANTINE = process.argv.includes('--quarantine');

function fail(message) {
  console.error(message);
  process.exit(1);
}

if (!process.env.DATABASE_URL) {
  fail(
    'Chưa có DATABASE_URL. Chạy kèm file môi trường, ví dụ:\n' +
      '  node --env-file=.env.test scripts/find-orphan-uploads.js'
  );
}

// Chỉ in tên DB và máy chủ, không in tài khoản / mật khẩu trong DATABASE_URL
function describeDatabase(url) {
  try {
    const parsed = new URL(url);
    return { name: parsed.pathname.replace(/^\//, ''), host: parsed.hostname };
  } catch {
    return { name: '(không đọc được)', host: '' };
  }
}

const database = describeDatabase(process.env.DATABASE_URL);
const uploadRoot = path.resolve(process.cwd(), process.env.UPLOAD_DIR || 'uploads');
const quarantineRoot = path.join(uploadRoot, QUARANTINE_DIR_NAME);

// Prisma chỉ đọc: chặn mọi thao tác ghi, kể cả gọi nhầm
const WRITE_OPERATIONS = new Set([
  'create', 'createMany', 'createManyAndReturn', 'update', 'updateMany', 'updateManyAndReturn',
  'upsert', 'delete', 'deleteMany',
]);
const prisma = new PrismaClient().$extends({
  query: {
    $allModels: {
      async $allOperations({ operation, model, args, query }) {
        if (WRITE_OPERATIONS.has(operation)) {
          throw new Error(`Script chỉ đọc DB, không được ${operation} ${model}.`);
        }
        return query(args);
      },
    },
  },
});

function formatSize(bytes) {
  if (bytes >= 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(2)} MB`;
  if (bytes >= 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${bytes} B`;
}

function formatDate(date) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function formatDateTime(date) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${formatDate(date)} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

// Mọi file thường dưới thư mục upload (gồm avatars/), bỏ qua thư mục cách ly
function listFiles(dir) {
  const result = [];
  if (!fs.existsSync(dir)) return result;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const absolutePath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (absolutePath === quarantineRoot) continue;
      result.push(...listFiles(absolutePath));
    } else if (entry.isFile()) {
      const stat = fs.statSync(absolutePath);
      result.push({ absolutePath, size: stat.size, mtime: stat.mtime });
    }
  }
  return result;
}

// Đường dẫn tuyệt đối dạng so sánh được (Windows không phân biệt hoa thường)
function key(absolutePath) {
  const resolved = path.resolve(absolutePath);
  return process.platform === 'win32' ? resolved.toLowerCase() : resolved;
}

// Tập đường dẫn đang được bản ghi trỏ tới, cộng số bản ghi trỏ ra ngoài thư mục / mất file
async function loadUsedPaths() {
  const [cvs, profiles] = await Promise.all([
    prisma.cV.findMany({ select: { id: true, filePath: true } }),
    prisma.candidateProfile.findMany({ where: { avatarPath: { not: null } }, select: { id: true, avatarPath: true } }),
  ]);
  const used = new Set();
  let outside = 0;
  let missing = 0;
  const records = [
    ...cvs.map((cv) => cv.filePath),
    ...profiles.map((profile) => profile.avatarPath),
  ];
  for (const recordPath of records) {
    if (!recordPath) continue;
    const absolutePath = path.resolve(process.cwd(), String(recordPath));
    used.add(key(absolutePath));
    if (!key(absolutePath).startsWith(key(uploadRoot) + path.sep)) outside += 1;
    else if (!fs.existsSync(absolutePath)) missing += 1;
  }
  return { used, cvCount: cvs.length, avatarCount: profiles.length, outside, missing };
}

function ask(question) {
  return new Promise((resolve) => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
    let answered = false;
    rl.question(question, (answer) => {
      answered = true;
      rl.close();
      resolve(answer.trim().toLowerCase());
    });
    // Không có bàn phím (stdin đóng): coi như trả lời N
    rl.on('close', () => {
      if (!answered) resolve('');
    });
  });
}

function printOwnerGuide() {
  console.log('\nHướng dẫn chạy trên DB thật (chủ dự án tự chạy, thư mục backend):');
  console.log('  1. Dừng "npm run dev" và sao lưu thư mục uploads (chép nguyên thư mục ra chỗ khác).');
  console.log('  2. Liệt kê:  node --env-file=.env scripts/find-orphan-uploads.js');
  console.log('     Kiểm dòng "DB" và "Thư mục upload" đúng là DB thật / thư mục uploads của DB thật.');
  console.log('  3. Cách ly: node --env-file=.env scripts/find-orphan-uploads.js --quarantine  (gõ y để chuyển)');
  console.log(`  4. Mở web kiểm CV / ảnh vẫn xem được. File đã cách ly nằm trong uploads/${QUARANTINE_DIR_NAME}/<ngày>/;`);
  console.log('     cần lấy lại thì chép về đúng chỗ cũ (giữ nguyên tên). Chắc chắn không cần nữa thì tự xóa thư mục đó.');
}

async function main() {
  console.log(`DB: ${database.name}${database.host ? ` @ ${database.host}` : ''}`);
  console.log(`Thư mục upload: ${uploadRoot}`);

  // DB test mà lại trỏ vào thư mục "uploads" (của DB thật): file của DB thật sẽ bị coi là mồ côi -> không cho cách ly
  const testDbOnRealDir = /_test/i.test(database.name) && path.basename(uploadRoot) === 'uploads';
  if (testDbOnRealDir) {
    console.log(
      '\nCẢNH BÁO: đang dùng DB test nhưng thư mục upload là "uploads" (thư mục của DB thật). ' +
        'Kết quả dưới đây sẽ coi file của DB thật là mồ côi. Sửa UPLOAD_DIR trong .env.test thành "uploads-test".'
    );
  }

  if (!fs.existsSync(uploadRoot)) {
    console.log('Thư mục upload chưa có, không có gì để kiểm.');
    printOwnerGuide();
    return;
  }

  const { used, cvCount, avatarCount, outside, missing } = await loadUsedPaths();
  const files = listFiles(uploadRoot);
  const now = Date.now();
  const orphans = [];
  let recentSkipped = 0;
  for (const file of files) {
    if (used.has(key(file.absolutePath))) continue;
    if (now - file.mtime.getTime() < RECENT_MS) {
      recentSkipped += 1;
      continue;
    }
    orphans.push(file);
  }
  orphans.sort((a, b) => a.mtime - b.mtime);

  const totalSize = orphans.reduce((sum, file) => sum + file.size, 0);
  const relative = (file) => path.relative(uploadRoot, file.absolutePath).split(path.sep).join('/');

  console.log(`\nBản ghi đang dùng: ${cvCount} CV, ${avatarCount} ảnh đại diện`);
  if (outside > 0) console.log(`  ${outside} bản ghi trỏ ra ngoài thư mục upload này (không xét).`);
  if (missing > 0) console.log(`  ${missing} bản ghi trỏ tới file không còn trên đĩa.`);
  console.log(`File trên đĩa: ${files.length} (không tính thư mục ${QUARANTINE_DIR_NAME}/)`);
  if (recentSkipped > 0) console.log(`Bỏ qua ${recentSkipped} file chưa có bản ghi nhưng mới sửa trong 60 phút.`);
  console.log(`File mồ côi: ${orphans.length}, tổng ${formatSize(totalSize)}`);
  if (orphans.length > 0) {
    const avatarOrphans = orphans.filter((file) => relative(file).startsWith('avatars/')).length;
    console.log(`  Trong đó ảnh đại diện (avatars/): ${avatarOrphans}`);
    const tempOrphans = orphans.filter((file) => file.absolutePath.toLowerCase().endsWith('.upload'));
    console.log(`  Trong đó file tạm tải lên dở (*.upload): ${tempOrphans.length}`);
    for (const file of tempOrphans.slice(0, OLDEST_SHOWN)) {
      console.log(`    ${formatDateTime(file.mtime)}  ${formatSize(file.size).padStart(10)}  ${relative(file)}`);
    }
    console.log(`\n${Math.min(OLDEST_SHOWN, orphans.length)} file mồ côi cũ nhất:`);
    for (const file of orphans.slice(0, OLDEST_SHOWN)) {
      console.log(`  ${formatDateTime(file.mtime)}  ${formatSize(file.size).padStart(10)}  ${relative(file)}`);
    }
  }

  if (!QUARANTINE) {
    console.log('\nChỉ liệt kê, không di chuyển file nào. Thêm --quarantine để chuyển file mồ côi vào thư mục cách ly.');
    printOwnerGuide();
    return;
  }

  if (testDbOnRealDir) {
    fail('\nKhông cách ly vì DB test đang trỏ vào thư mục upload của DB thật (xem cảnh báo ở trên).');
  }
  if (orphans.length === 0) {
    console.log('\nKhông có file mồ côi để cách ly.');
    return;
  }

  const targetDir = path.join(quarantineRoot, formatDate(new Date()));
  console.log(`\nSẽ CHUYỂN (không xóa) ${orphans.length} file sau vào ${targetDir}:`);
  for (const file of orphans) console.log(`  ${relative(file)}`);
  const answer = await ask(`Chuyển ${orphans.length} file? (y/N) `);
  if (answer !== 'y') {
    console.log('Đã hủy, không di chuyển file nào.');
    return;
  }

  // Đọc lại DB ngay trước khi chuyển: file vừa có bản ghi trong lúc chờ xác nhận thì giữ nguyên
  const { used: usedNow } = await loadUsedPaths();
  let moved = 0;
  let kept = 0;
  for (const file of orphans) {
    if (usedNow.has(key(file.absolutePath))) {
      kept += 1;
      continue;
    }
    const target = path.join(targetDir, path.relative(uploadRoot, file.absolutePath));
    if (fs.existsSync(target)) {
      console.log(`  Bỏ qua (đã có file cùng tên trong thư mục cách ly): ${relative(file)}`);
      kept += 1;
      continue;
    }
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.renameSync(file.absolutePath, target);
    moved += 1;
  }
  console.log(`Đã chuyển ${moved} file vào ${targetDir}.${kept > 0 ? ` Giữ nguyên ${kept} file.` : ''}`);
  printOwnerGuide();
}

main()
  .catch((err) => {
    console.error(`Lỗi: ${err.message}`);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
