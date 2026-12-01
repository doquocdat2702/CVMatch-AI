// D2: bộ dữ liệu demo trên DB (tin tuyển dụng phân tích lại, ứng viên demo từ 10 CV hư cấu, đơn ứng tuyển).
// Mỗi bước là một lần chạy riêng, bước ghi chỉ chạy khi chủ dự án đã duyệt và đã sao lưu DB.
//
// Cách chạy (thư mục backend; DB theo backend/.env, thêm --env-file=.env.test để chạy trên DB test):
//   node scripts/seed-demo-candidates.js --list-jobs
//       CHỈ ĐỌC. In từng tin: mã, tiêu đề, HR, số yêu cầu hiện có, nguồn của tin (tin mẫu seed-demo-jobs hay không),
//       số yêu cầu nếu phân tích lại, số yêu cầu hiện có khác bản phân tích lại, số yêu cầu có câu gốc không nằm trong
//       mô tả. Không ghi gì (đếm số dòng các bảng trước / sau để chứng minh).
//   node scripts/seed-demo-candidates.js --check-model
//       CHỈ ĐỌC. In GEMINI_MODEL hệ thống đang dùng và so với model của cache bộ đo (evaluation/cache/).
//   node scripts/seed-demo-candidates.js --parse-jobs=<mã tin, cách nhau bởi dấu phẩy>
//       GHI. Phân tích lại JD của đúng các tin được liệt kê bằng service có sẵn (parseJobDescription, chế độ rule,
//       KHÔNG gọi Gemini). Ghi đè toàn bộ JobRequirement của các tin đó.
//   DEMO_PASSWORD=... node scripts/seed-demo-candidates.js --candidates
//       GHI. 10 tài khoản ứng viên demo, mỗi tài khoản 1 CV lấy từ evaluation/dataset/cv/ (CV hư cấu của bộ đánh giá,
//       KHÔNG dùng samples/). Email là email ghi trong chính CV (ground-truth.json, đuôi @example.com), họ tên là họ tên
//       Gemini đọc từ CV (phản hồi đã lưu trong cache). Phân tích CV ở chế độ hybrid bằng service có sẵn (createCv ->
//       extractCvText -> parseCvToProfile) nhưng lời gọi Gemini CHỈ đọc evaluation/cache/ (cùng khóa với run-eval.js):
//       0 lần gọi mạng, trượt cache thì dừng và báo tên CV. Chạy khô cả 10 CV trước (không ghi gì), đủ cache mới ghi.
//       Email đã có tài khoản thì bỏ qua CV đó (chạy lại không tạo trùng). Mật khẩu lấy từ biến DEMO_PASSWORD
//       (ít nhất 6 ký tự, thiếu thì dừng), không in ra, không ghi vào file nào.
//       Chạy từ thư mục backend (đường dẫn file CV lưu tương đối theo thư mục chạy, như server).
//   node scripts/seed-demo-candidates.js --coverage
//       CHỈ ĐỌC. Tỉ lệ có bằng chứng (matcher của hệ thống) của 10 ứng viên demo với mọi tin mẫu đang mở (tin có mô tả
//       trùng nguyên văn seed-demo-jobs; tin HR đã sửa mô tả không dùng). In bảng phân bố theo mức, 10 cặp cao nhất,
//       10 cặp thấp nhất. Mức: cao >= 70%, trung bình 30% đến dưới 70%, thấp < 30%.
//   node scripts/seed-demo-candidates.js --applications
//       GHI. 10 đơn ứng tuyển theo DEMO_APPLICATIONS (mỗi ứng viên demo 1 đơn, gắn đúng CV demo của họ qua
//       applyForJob), trạng thái đổi bằng updateApplicationStatus với tài khoản HR đăng tin (APPLIED -> REVIEWING ->
//       ACCEPTED / REJECTED, đúng luồng của giao diện). Trước khi ghi tính lại tỉ lệ của 10 cặp trên DB đang chạy:
//       mức khác dự kiến hoặc không còn đủ điều kiện (có cả 3 mức, có cặp lệch) thì DỪNG, không ghi gì.
//       Cặp đã có đơn thì bỏ qua (chạy lại không tạo trùng). In bảng kiểm từng đơn.
//
// Không in giá trị bí mật: chỉ in tên database, không in chuỗi kết nối, key hay mật khẩu.
'use strict';

const path = require('path');
const fs = require('fs');

const crypto = require('crypto');

const PHASES = ['--list-jobs', '--check-model', '--parse-jobs', '--candidates', '--coverage', '--applications'];
const argv = process.argv.slice(2);
const phase = PHASES.find((p) => argv.some((a) => a === p || a.startsWith(`${p}=`)));
if (!phase || argv.filter((a) => PHASES.some((p) => a === p || a.startsWith(`${p}=`))).length !== 1) {
  console.error(`Chọn đúng một bước: ${PHASES.join(' | ')}`);
  process.exit(1);
}

// Đặt TRƯỚC khi nạp src/config/env.js: dotenv không ghi đè biến đã có.
// - Phân tích JD luôn ở chế độ rule (không gọi Gemini), dù .env đặt NLP_MODE=hybrid.
// - Bước --candidates chạy hybrid nhưng KHÔNG BAO GIỜ gọi mạng: key giả thay key thật của .env (key thật không được nạp
//   vào tiến trình này), mọi lệnh fetch đi qua lớp đọc cache bên dưới, lớp này không có đường gọi mạng thật.
const CACHE_KEY_PLACEHOLDER = 'chi-doc-cache-khong-goi-mang';
if (phase === '--candidates') {
  process.env.NLP_MODE = 'hybrid';
  process.env.GEMINI_API_KEY = CACHE_KEY_PLACEHOLDER;
} else {
  process.env.NLP_MODE = 'rule';
}

const prisma = require('../src/config/prisma');
const env = require('../src/config/env');
const { parseJobDescription } = require('../src/modules/job/job.requirement.service');
const { extractRequirements } = require('../src/modules/ai/jd-parser/requirement.extractor');
const { classifyBatch, REQUIREMENT_TYPES } = require('../src/modules/ai/jd-parser/requirement.classifier');
const { loadSkillIndex, expandSkillName } = require('../src/modules/ai/normalization/normalizer');
const { DEMO_JOBS, LEGACY_DEMO_TITLES } = require('./seed-demo-jobs');
const { extractText } = require('../src/modules/ai/text-extraction');
const { parseCV } = require('../src/modules/ai/cv-parser/hybrid.parser');
const { detectCvFileType } = require('../src/middleware/upload.middleware');
const { register } = require('../src/modules/auth/auth.service');
const { createCv, extractCvText, parseCvToProfile } = require('../src/modules/cv/cv.service');
const { matchJobWithCandidate } = require('../src/modules/ai/matching/matcher');
const { applyForJob, updateApplicationStatus } = require('../src/modules/application/application.service');

const BACKEND_DIR = path.resolve(__dirname, '..');
const EVALUATION_DIR = path.resolve(BACKEND_DIR, '..', 'evaluation');
const CACHE_DIR = path.join(EVALUATION_DIR, 'cache');
const DATASET_CV_DIR = path.join(EVALUATION_DIR, 'dataset', 'cv');
const MIN_PASSWORD_LENGTH = 6; // như auth.service.js
const MAX_NAME_LENGTH = 255; // như job.requirement.service.js
const COUNTED_TABLES = ['user', 'candidateProfile', 'cV', 'candidateSkill', 'candidateExperience', 'candidateEducation', 'skill', 'job', 'jobRequirement', 'application', 'notification'];

function databaseName() {
  try {
    return decodeURIComponent(new URL(process.env.DATABASE_URL).pathname.replace(/^\//, '')) || '(không rõ)';
  } catch {
    return '(không đọc được DATABASE_URL)';
  }
}

async function countTables() {
  const result = {};
  for (const table of COUNTED_TABLES) result[table] = await prisma[table].count();
  return result;
}

const fold = (text) => (typeof text === 'string' ? text.normalize('NFC').toLowerCase().replace(/\s+/g, ' ').trim() : '');

// Các dòng yêu cầu mà parseJobDescription sẽ ghi nếu phân tích lại bây giờ (cùng các bước, không ghi DB)
async function previewParse(description, skillIndex) {
  const extracted = extractRequirements(description, { skillIndex });
  const { types } = await classifyBatch(extracted);
  const rows = [];
  extracted.forEach((item, i) => {
    for (const expanded of expandSkillName(item.candidateName, skillIndex)) {
      const normalizedName = expanded.canonical.slice(0, MAX_NAME_LENGTH);
      if (!normalizedName) continue;
      rows.push({
        rawText: item.rawText,
        normalizedName,
        type: REQUIREMENT_TYPES.includes(types[i]) ? types[i] : 'OPTIONAL',
        minYears: item.minYears === undefined ? null : item.minYears,
      });
    }
  });
  return rows;
}

// Nguồn của tin, so với dữ liệu của scripts/seed-demo-jobs.js
function sourceOf(job) {
  const demo = DEMO_JOBS.find((item) => item.title === job.title);
  if (demo) {
    return demo.description === job.description ? 'tin mẫu seed-demo-jobs (mô tả trùng nguyên văn)' : 'tiêu đề trùng tin mẫu, MÔ TẢ KHÁC';
  }
  if (LEGACY_DEMO_TITLES.includes(job.title)) return 'tiêu đề trùng tin mẫu bản cũ (LEGACY)';
  return 'không khớp tin mẫu nào';
}

async function listJobs() {
  const before = await countTables();
  const skillIndex = await loadSkillIndex();
  const jobs = await prisma.job.findMany({
    orderBy: { id: 'asc' },
    include: {
      recruiterProfile: { select: { fullName: true, user: { select: { email: true } } } },
      requirements: { select: { rawText: true, normalizedName: true, type: true, minYears: true } },
      _count: { select: { applications: true } },
    },
  });

  let totalNow = 0;
  let totalAfter = 0;
  console.log('Mã | Tiêu đề | HR (email) | Trạng thái | Số đơn | Nguồn của tin | Yêu cầu hiện có | Yêu cầu nếu phân tích lại | Hiện có khác bản phân tích lại | Câu gốc không có trong mô tả');
  for (const job of jobs) {
    const preview = await previewParse(job.description || '', skillIndex);
    const key = (r) => `${fold(r.rawText)}|${fold(r.normalizedName)}|${r.type}|${r.minYears === null || r.minYears === undefined ? '' : r.minYears}`;
    const previewKeys = preview.map(key);
    const differs = job.requirements.filter((r) => !previewKeys.includes(key(r))).length;
    const descLines = fold(job.description || '');
    const notInDescription = job.requirements.filter((r) => !descLines.includes(fold(r.rawText))).length;
    totalNow += job.requirements.length;
    totalAfter += preview.length;
    const hr = job.recruiterProfile ? `${job.recruiterProfile.fullName} (${job.recruiterProfile.user.email})` : '(không có)';
    console.log([
      job.id, job.title, hr, job.isOpen ? 'đang mở' : 'đã đóng', job._count.applications, sourceOf(job),
      job.requirements.length, preview.length, differs, notInDescription,
    ].join(' | '));
  }
  const after = await countTables();
  const unchanged = COUNTED_TABLES.every((t) => before[t] === after[t]);
  console.log('');
  console.log(`Tổng: ${jobs.length} tin | yêu cầu hiện có ${totalNow} | nếu phân tích lại tất cả: ${totalAfter}`);
  console.log(`Chỉ đọc: số dòng ${COUNTED_TABLES.length} bảng trước / sau ${unchanged ? 'giống hệt' : 'KHÁC (kiểm lại!)'}`);
}

// Model của các file cache bộ đo
function cacheModels() {
  if (!fs.existsSync(CACHE_DIR)) return [];
  return [...new Set(fs.readdirSync(CACHE_DIR).filter((f) => f.endsWith('.json')).map((f) => JSON.parse(fs.readFileSync(path.join(CACHE_DIR, f), 'utf8')).model))];
}

function checkModel() {
  const fromEnvFile = Boolean(process.env.GEMINI_MODEL);
  const models = cacheModels();
  console.log(`GEMINI_MODEL hệ thống dùng: ${env.GEMINI_MODEL} (${fromEnvFile ? 'đặt trong .env' : 'không đặt trong .env, dùng mặc định của env.js'})`);
  console.log(`Model của cache bộ đo (${CACHE_DIR}): ${models.join(', ') || '(không có file cache)'}`);
  const same = models.length === 1 && models[0] === env.GEMINI_MODEL;
  console.log(same ? 'TRÙNG: bước phân tích CV dùng được cache.' : 'KHÔNG TRÙNG: dừng, không dùng cache, không gọi mạng.');
  return same;
}

// ===== Bước --candidates =====

// Lớp bọc fetch CHỈ ĐỌC cache của bộ đo. Khóa tính đúng như evaluation/run-eval.js:
// sha256(JSON.stringify({ body, model, promptVersion })), promptVersion = 12 ký tự đầu sha256 của
// [systemInstruction, generationConfig]. Không có nhánh nào gọi realFetch: trượt cache, URL khác Gemini hay model lệch
// thì ném lỗi (nlp.parser coi là NLP lỗi, cv.service trả 503 và giữ nguyên hồ sơ).
const sha256 = (text) => crypto.createHash('sha256').update(text).digest('hex');
const cacheUse = { hits: 0, misses: [], blocked: 0, networkCalls: 0, subjects: [] };
let currentCv = null; // mã CV đang xử lý, để báo tên CV khi trượt cache và kiểm subject của file cache

globalThis.fetch = async (url, init = {}) => {
  const href = String(url);
  if (!/generativelanguage\.googleapis\.com/.test(href)) {
    cacheUse.blocked += 1;
    throw new Error('seed-demo-candidates: chặn mọi lệnh gọi mạng ngoài cache Gemini');
  }
  const body = typeof init.body === 'string' ? init.body : '';
  const model = (href.match(/models\/([^:/?]+)/) || [])[1] || 'unknown';
  let promptVersion = 'unknown';
  try {
    const parsedBody = JSON.parse(body);
    promptVersion = sha256(JSON.stringify([parsedBody.systemInstruction || null, parsedBody.generationConfig || null])).slice(0, 12);
  } catch {
    promptVersion = 'unparsed';
  }
  const key = sha256(JSON.stringify({ body, model, promptVersion }));
  const cacheFile = path.join(CACHE_DIR, `${key}.json`);
  if (!fs.existsSync(cacheFile)) {
    cacheUse.misses.push(currentCv ? currentCv.file : '(không rõ CV)');
    throw new Error('seed-demo-candidates: không có cache cho lời gọi này, không gọi mạng');
  }
  const cached = JSON.parse(fs.readFileSync(cacheFile, 'utf8'));
  cacheUse.hits += 1;
  cacheUse.subjects.push({ cv: currentCv ? currentCv.id : null, subject: cached.subject, model: cached.model, calledAt: cached.calledAt });
  return new Response(cached.response, { status: cached.httpStatus, headers: { 'content-type': 'application/json' } });
};

// Kết quả hybrid của bộ đo cho từng CV (evaluation/results/hybrid/raw.json), để đối chiếu với hồ sơ vừa lưu
function loadEvaluationResults() {
  const raw = JSON.parse(fs.readFileSync(path.join(EVALUATION_DIR, 'results', 'hybrid', 'raw.json'), 'utf8'));
  return new Map(raw.cvs.map((cv) => [cv.id, cv]));
}

const sortedNames = (names) => [...new Set(names.map((n) => fold(n)))].sort();

async function seedCandidates() {
  // 1. Điều kiện trước khi làm gì
  const password = process.env.DEMO_PASSWORD;
  if (typeof password !== 'string' || password.length < MIN_PASSWORD_LENGTH) {
    throw new Error(`Thiếu biến DEMO_PASSWORD hoặc ngắn hơn ${MIN_PASSWORD_LENGTH} ký tự. Không ghi gì.`);
  }
  if (path.resolve(process.cwd()) !== BACKEND_DIR) {
    throw new Error(`Chạy từ thư mục backend (${BACKEND_DIR}) để đường dẫn file CV đúng như server. Không ghi gì.`);
  }
  if (!checkModel()) {
    throw new Error('GEMINI_MODEL khác model của cache. Không ghi gì.');
  }

  const gt = JSON.parse(fs.readFileSync(path.join(EVALUATION_DIR, 'ground-truth.json'), 'utf8'));
  const evaluation = loadEvaluationResults();
  const skillIndex = await loadSkillIndex();
  const before = await countTables();

  // 2. Chạy khô: trích chữ + phân tích cả 10 CV chỉ bằng cache, KHÔNG ghi DB. Thiếu cache CV nào thì dừng trước khi ghi
  console.log('');
  console.log('Chạy khô (không ghi DB): trích chữ + phân tích 10 CV bằng cache');
  const plans = [];
  for (const cv of gt.cvs) {
    currentCv = cv;
    const file = path.join(DATASET_CV_DIR, cv.file);
    const buffer = fs.readFileSync(file);
    const detected = detectCvFileType(buffer);
    if (!detected || !detected.type) throw new Error(`${cv.file}: không nhận ra định dạng PDF / DOCX.`);
    const rawText = await extractText(file, detected.type);
    const parsed = await parseCV(rawText, { mode: 'hybrid', skillIndex });
    if (cacheUse.misses.length > 0) {
      throw new Error(`Trượt cache ở CV ${cacheUse.misses.join(', ')}. Dừng trước khi ghi, 0 lần gọi mạng.`);
    }
    if (parsed.errors && parsed.errors.nlp) throw new Error(`${cv.file}: phân tích NLP lỗi khi chạy khô (${parsed.errors.nlp}). Dừng.`);
    const fullName = typeof parsed.fullName === 'string' ? parsed.fullName.trim() : '';
    if (!fullName) throw new Error(`${cv.file}: Gemini không trả họ tên, không đăng ký được. Dừng.`);
    plans.push({ cv, file, detected, rawText, fullName });
    console.log(`  CV ${cv.id} ${cv.file}: đọc cache được, họ tên ${fullName}`);
  }
  const dryHits = cacheUse.hits;

  // 3. Ghi: mỗi CV một tài khoản, gọi đúng các service của hệ thống
  console.log('');
  console.log('Ghi: tạo tài khoản, lưu file CV, trích chữ, phân tích (hybrid, cache)');
  const uploadRoot = path.resolve(process.cwd(), env.UPLOAD_DIR);
  fs.mkdirSync(uploadRoot, { recursive: true });
  const rows = [];
  for (const plan of plans) {
    const { cv } = plan;
    currentCv = cv;
    const email = String(cv.email || '').trim().toLowerCase();
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      rows.push({ cv, email, skipped: 'email đã có tài khoản, bỏ qua (không sửa gì)' });
      continue;
    }

    const user = await register({ email, password, fullName: plan.fullName });
    const extension = plan.detected.type === 'PDF' ? '.pdf' : '.docx';
    const target = path.join(uploadRoot, `${crypto.randomUUID()}${extension}`);
    fs.copyFileSync(plan.file, target);
    const created = await createCv(user.id, { originalname: cv.file, path: target, detectedType: plan.detected.type });
    await extractCvText(user.id, created.id);
    const stored = await prisma.cV.findUnique({ where: { id: created.id }, select: { rawText: true } });
    const sameText = stored.rawText === plan.rawText;
    const hitsBefore = cacheUse.hits;
    await parseCvToProfile(user.id, created.id);
    if (cacheUse.misses.length > 0) throw new Error(`Trượt cache ở CV ${cacheUse.misses.join(', ')} khi ghi. Dừng.`);

    const profile = await prisma.candidateProfile.findUnique({
      where: { userId: user.id },
      include: {
        skills: { include: { skill: { select: { name: true } } } },
        experiences: { select: { id: true } },
        educations: { select: { id: true } },
        cvs: { select: { id: true, status: true, parsedAt: true } },
      },
    });
    const savedSkillNames = profile.skills.map((s) => (s.skill ? s.skill.name : s.rawName));
    const evalCv = evaluation.get(cv.id);
    const evalSkillNames = evalCv ? evalCv.skills.system.map((s) => s.name) : [];
    const savedKeys = sortedNames(savedSkillNames);
    const evalKeys = sortedNames(evalSkillNames);
    rows.push({
      cv,
      email,
      fullName: profile.fullName,
      userId: user.id,
      cvId: created.id,
      cvStatus: profile.cvs[0].status,
      cacheHits: cacheUse.hits - hitsBefore,
      sameText,
      skills: profile.skills.length,
      skillsUnlinked: profile.skills.filter((s) => !s.skillId).length,
      experiences: profile.experiences.length,
      educations: profile.educations.length,
      objective: Boolean(profile.objective && profile.objective.trim()),
      evalSkills: evalSkillNames.length,
      evalExperiences: evalCv ? evalCv.experiences.system : null,
      evalEducations: evalCv ? evalCv.educations.system : null,
      evalObjective: evalCv ? evalCv.objective.system : null,
      onlySaved: savedKeys.filter((k) => !evalKeys.includes(k)),
      onlyEval: evalKeys.filter((k) => !savedKeys.includes(k)),
    });
  }
  currentCv = null;
  const after = await countTables();

  // 4. Báo cáo
  console.log('');
  console.log('CV | email | họ tên | userId | cvId | trạng thái CV | đọc cache khi ghi | rawText = chạy khô | kỹ năng (chưa gắn Skill) / bộ đo | kinh nghiệm / bộ đo | học vấn / bộ đo | mục tiêu / bộ đo | kỹ năng lệch bộ đo');
  for (const r of rows) {
    if (r.skipped) {
      console.log(`${r.cv.id} | ${r.email} | ${r.skipped}`);
      continue;
    }
    const diff = r.onlySaved.length || r.onlyEval.length
      ? `chỉ hồ sơ: [${r.onlySaved.join(', ')}] chỉ bộ đo: [${r.onlyEval.join(', ')}]`
      : 'không lệch';
    console.log([
      r.cv.id, r.email, r.fullName, r.userId, r.cvId, r.cvStatus, r.cacheHits, r.sameText ? 'giống' : 'KHÁC',
      `${r.skills} (${r.skillsUnlinked}) / ${r.evalSkills}`, `${r.experiences} / ${r.evalExperiences}`,
      `${r.educations} / ${r.evalEducations}`, `${r.objective ? 'có' : 'không'} / ${r.evalObjective ? 'có' : 'không'}`, diff,
    ].join(' | '));
  }
  const created = rows.filter((r) => !r.skipped);
  const subjectsOk = cacheUse.subjects.every((s) => s.subject === `CV ${s.cv}`);
  console.log('');
  console.log(`Tạo mới ${created.length} tài khoản, bỏ qua ${rows.length - created.length}.`);
  console.log(`Gọi mạng thật: ${cacheUse.networkCalls} | đọc cache: ${cacheUse.hits} (chạy khô ${dryHits}, khi ghi ${cacheUse.hits - dryHits}) | chặn: ${cacheUse.blocked} | trượt cache: ${cacheUse.misses.length}`);
  console.log(`File cache đọc đúng CV (subject "CV <mã>" khớp CV đang xử lý): ${subjectsOk ? 'đúng cả' : 'CÓ LỆCH'}; model cache: ${[...new Set(cacheUse.subjects.map((s) => s.model))].join(', ')}; ngày gọi gốc: ${[...new Set(cacheUse.subjects.map((s) => String(s.calledAt).slice(0, 10)))].join(', ')}`);
  console.log('Số dòng thay đổi theo bảng:');
  for (const table of COUNTED_TABLES) {
    if (after[table] !== before[table]) console.log(`  ${table}: ${before[table]} -> ${after[table]} (+${after[table] - before[table]})`);
  }
}

async function parseJobs(idsText) {
  const ids = String(idsText || '').split(',').map((s) => Number(s.trim())).filter((n) => Number.isInteger(n) && n > 0);
  if (ids.length === 0) throw new Error('Thiếu --parse-jobs=<mã tin, cách nhau bởi dấu phẩy>.');
  // Phân tích bằng tài khoản quản trị viên đang hoạt động: assertCanManageJob cho ADMIN đi qua với mọi tin (QA-01)
  const admin = await prisma.user.findFirst({ where: { isActive: true, role: { name: 'ADMIN' } }, orderBy: { id: 'asc' } });
  if (!admin) throw new Error('Không có tài khoản quản trị viên đang hoạt động để phân tích JD.');
  let total = 0;
  let done = 0;
  for (const id of ids) {
    try {
      const result = await parseJobDescription({ userId: admin.id, role: 'ADMIN' }, id);
      const counts = { REQUIRED: 0, PREFERRED: 0, OPTIONAL: 0 };
      result.requirements.forEach((item) => { counts[item.type] += 1; });
      total += result.requirements.length;
      done += 1;
      console.log(`Tin ${id}: ${result.requirements.length} yêu cầu (${counts.REQUIRED} bắt buộc, ${counts.PREFERRED} ưu tiên, ${counts.OPTIONAL} không bắt buộc), mode ${result.mode}`);
    } catch (err) {
      console.error(`Tin ${id}: LỖI ${err.message}`);
    }
  }
  console.log('');
  console.log(`Đã phân tích lại ${done}/${ids.length} tin, tổng ${total} yêu cầu.`);
}

// ===== Bước --coverage (chỉ đọc) =====

const LEVEL_HIGH = 70;
const LEVEL_LOW = 30;
function levelOf(coverage) {
  if (coverage >= LEVEL_HIGH) return 'cao';
  if (coverage >= LEVEL_LOW) return 'trung bình';
  return 'thấp';
}

// 10 ứng viên demo: tìm theo email trong ground-truth.json (email ghi trong CV hư cấu)
async function findDemoCandidates() {
  const gt = JSON.parse(fs.readFileSync(path.join(EVALUATION_DIR, 'ground-truth.json'), 'utf8'));
  const result = [];
  for (const cv of gt.cvs) {
    const email = String(cv.email || '').trim().toLowerCase();
    const user = await prisma.user.findUnique({
      where: { email },
      include: {
        candidateProfile: {
          include: { cvs: { where: { status: 'COMPLETED' }, orderBy: { id: 'asc' }, select: { id: true, fileName: true } } },
        },
      },
    });
    if (!user || !user.candidateProfile) throw new Error(`Chưa có tài khoản ứng viên demo ${email} (CV ${cv.id}). Chạy --candidates trước.`);
    result.push({ cvKey: cv.id, email, userId: user.id, profile: user.candidateProfile });
  }
  return result;
}

// Tin mẫu đang mở: tiêu đề + mô tả trùng nguyên văn seed-demo-jobs, cùng tiêu đề thì lấy mã nhỏ nhất.
// Chọn theo tiêu đề (không theo mã) để DB test và DB thật dùng cùng một bộ tin
async function findDemoJobs() {
  const jobs = await prisma.job.findMany({
    where: { isOpen: true },
    orderBy: { id: 'asc' },
    select: { id: true, title: true, description: true, recruiterProfile: { select: { userId: true } } },
  });
  const byTitle = new Map();
  for (const job of jobs) {
    const demo = DEMO_JOBS.find((item) => item.title === job.title);
    if (demo && demo.description === job.description && !byTitle.has(job.title)) byTitle.set(job.title, job);
  }
  return [...byTitle.values()];
}

async function computePairs() {
  const candidates = await findDemoCandidates();
  const jobs = await findDemoJobs();
  const skillIndex = await loadSkillIndex();
  const pairs = [];
  for (const candidate of candidates) {
    for (const job of jobs) {
      const match = await matchJobWithCandidate(job.id, candidate.profile.id, { skillIndex });
      if (match.total === 0) continue;
      pairs.push({
        candidate,
        job,
        coverage: match.coverage,
        supported: match.supported,
        uncertain: match.uncertain,
        notFound: match.notFound,
        total: match.total,
        level: levelOf(match.coverage),
      });
    }
  }
  return { candidates, jobs, pairs };
}

const pairLine = (p) =>
  `CV ${p.candidate.cvKey} ${p.candidate.profile.fullName} x ${p.job.title} (tin ${p.job.id}) | ${p.supported}/${p.total} yêu cầu có bằng chứng (${p.coverage}%) | có bằng chứng ${p.supported}, chưa chắc chắn ${p.uncertain}, không tìm thấy ${p.notFound} | ${p.level}`;

async function showCoverage() {
  const before = await countTables();
  const { candidates, jobs, pairs } = await computePairs();
  const after = await countTables();
  console.log(`${candidates.length} ứng viên demo x ${jobs.length} tin mẫu đang mở = ${pairs.length} cặp (tin chưa có yêu cầu thì bỏ)`);
  console.log(`Mức: cao >= ${LEVEL_HIGH}%, trung bình ${LEVEL_LOW}% đến dưới ${LEVEL_HIGH}%, thấp < ${LEVEL_LOW}%`);
  console.log('');
  console.log('Phân bố:');
  for (const level of ['cao', 'trung bình', 'thấp']) {
    const n = pairs.filter((p) => p.level === level).length;
    console.log(`  ${level}: ${n} cặp`);
  }
  const zero = pairs.filter((p) => p.supported === 0).length;
  console.log(`  (trong đó 0 yêu cầu có bằng chứng: ${zero} cặp)`);
  const buckets = [0, 10, 20, 30, 40, 50, 60, 70, 80, 90];
  console.log('  Theo khoảng 10%: ' + buckets.map((b) => {
    const n = pairs.filter((p) => p.coverage >= b && (b === 90 ? p.coverage <= 100 : p.coverage < b + 10)).length;
    return `${b}-${b === 90 ? 100 : b + 9}%: ${n}`;
  }).join(' | '));
  const sorted = [...pairs].sort((a, b) => b.coverage - a.coverage || b.supported - a.supported);
  console.log('');
  console.log('10 cặp cao nhất:');
  sorted.slice(0, 10).forEach((p) => console.log(`  ${pairLine(p)}`));
  console.log('');
  console.log('10 cặp thấp nhất:');
  sorted.slice(-10).reverse().forEach((p) => console.log(`  ${pairLine(p)}`));
  // Cặp trung bình cao nhất / thấp nhất của từng ứng viên, để chọn cặp trung bình
  console.log('');
  console.log('Cặp mức trung bình (để chọn):');
  sorted.filter((p) => p.level === 'trung bình').forEach((p) => console.log(`  ${pairLine(p)}`));
  console.log('');
  console.log('Cặp mức thấp có ít nhất 1 yêu cầu có bằng chứng (để chọn):');
  sorted.filter((p) => p.level === 'thấp' && p.supported > 0).forEach((p) => console.log(`  ${pairLine(p)}`));
  const unchanged = COUNTED_TABLES.every((t) => before[t] === after[t]);
  console.log('');
  console.log(`Chỉ đọc: số dòng ${COUNTED_TABLES.length} bảng trước / sau ${unchanged ? 'giống hệt' : 'KHÁC (kiểm lại!)'}`);
}

// ===== Bước --applications =====

// Đơn ứng tuyển demo (D2 bước 4). Chọn từ bảng --coverage: có cả 3 mức tỉ lệ, trải đều 4 trạng thái.
// "deliberate": cặp LỆCH CÓ CHỦ Ý theo yêu cầu của chủ dự án: trạng thái đơn không đi theo tỉ lệ có bằng chứng, để dữ liệu
// demo cho thấy AI chỉ hỗ trợ đối chiếu, người tuyển dụng mới là người quyết định.
const DEMO_APPLICATIONS = [
  { cv: '04', job: 'Kỹ sư DevOps', level: 'cao', status: 'REVIEWING' },
  { cv: '06', job: 'Chuyên viên Phân tích nghiệp vụ (BA)', level: 'cao', status: 'ACCEPTED' },
  { cv: '09', job: 'Kế toán tổng hợp', level: 'cao', status: 'REJECTED', deliberate: 'tỉ lệ cao nhưng bị từ chối' },
  { cv: '03', job: 'Chuyên viên Kiểm thử phần mềm (Tester)', level: 'cao', status: 'APPLIED' },
  { cv: '01', job: 'Lập trình viên Frontend (React)', level: 'trung bình', status: 'ACCEPTED', deliberate: 'tỉ lệ trung bình nhưng được chấp nhận' },
  { cv: '08', job: 'Chuyên viên Tuyển dụng', level: 'trung bình', status: 'REVIEWING' },
  { cv: '10', job: 'Nhân viên Kinh doanh B2B', level: 'trung bình', status: 'REVIEWING' },
  { cv: '07', job: 'Lập trình viên Frontend (React)', level: 'trung bình', status: 'APPLIED' },
  { cv: '02', job: 'Lập trình viên Frontend (React)', level: 'thấp', status: 'REJECTED' },
  { cv: '05', job: 'Chuyên viên Phân tích nghiệp vụ (BA)', level: 'thấp', status: 'APPLIED' },
];

// Các bước đổi trạng thái theo đúng luồng của giao diện HR (STATUS_TRANSITIONS trong application.service.js)
const STATUS_STEPS = {
  APPLIED: [],
  REVIEWING: ['REVIEWING'],
  ACCEPTED: ['REVIEWING', 'ACCEPTED'],
  REJECTED: ['REVIEWING', 'REJECTED'],
};

async function seedApplications() {
  const candidates = await findDemoCandidates();
  const jobs = await findDemoJobs();
  const skillIndex = await loadSkillIndex();
  const before = await countTables();

  // 1. Kiểm trước khi ghi: tính lại từng cặp trên DB đang chạy
  const planned = [];
  for (const item of DEMO_APPLICATIONS) {
    const candidate = candidates.find((c) => c.cvKey === item.cv);
    const job = jobs.find((j) => j.title === item.job);
    if (!job) throw new Error(`Không có tin mẫu đang mở "${item.job}" (mô tả trùng seed-demo-jobs). Không ghi gì.`);
    if (candidate.profile.cvs.length !== 1) {
      throw new Error(`Ứng viên CV ${item.cv} có ${candidate.profile.cvs.length} CV đã phân tích, cần đúng 1 (CV demo). Không ghi gì.`);
    }
    const match = await matchJobWithCandidate(job.id, candidate.profile.id, { skillIndex });
    const level = levelOf(match.coverage);
    planned.push({ item, candidate, job, cv: candidate.profile.cvs[0], match, level });
  }
  const problems = [];
  planned.forEach((p) => {
    if (p.level !== p.item.level) problems.push(`CV ${p.item.cv} x ${p.item.job}: dự kiến ${p.item.level}, DB này ra ${p.level} (${p.match.coverage}%)`);
  });
  const levels = new Set(planned.map((p) => p.level));
  if (!['cao', 'trung bình', 'thấp'].every((l) => levels.has(l))) problems.push('không có đủ 3 mức cao / trung bình / thấp');
  if (!planned.some((p) => p.item.status === 'ACCEPTED' && p.level !== 'cao')) problems.push('không có đơn Đã chấp nhận ở mức trung bình hoặc thấp');
  if (!planned.some((p) => p.item.status === 'REJECTED' && p.level === 'cao')) problems.push('không có đơn Đã từ chối ở mức cao');
  if (problems.length > 0) {
    problems.forEach((msg) => console.error(`  ${msg}`));
    throw new Error('Các cặp đã chọn không còn đúng trên DB này. Không ghi gì, cần chọn lại cặp.');
  }

  // 2. Ghi: nộp đơn bằng tài khoản ứng viên, đổi trạng thái bằng tài khoản HR đăng tin
  const rows = [];
  for (const p of planned) {
    const existing = await prisma.application.findUnique({
      where: { candidateProfileId_jobId: { candidateProfileId: p.candidate.profile.id, jobId: p.job.id } },
    });
    if (existing) {
      rows.push({ ...p, applicationId: existing.id, skipped: `đã có đơn (trạng thái ${existing.status}), bỏ qua` });
      continue;
    }
    const applied = await applyForJob(p.candidate.userId, { jobId: p.job.id, cvId: p.cv.id });
    const recruiter = { userId: p.job.recruiterProfile.userId, role: 'RECRUITER' };
    for (const status of STATUS_STEPS[p.item.status]) {
      await updateApplicationStatus(recruiter, applied.id, { status });
    }
    rows.push({ ...p, applicationId: applied.id });
  }
  const after = await countTables();

  // 3. Bảng kiểm: đọc lại đơn từ DB
  console.log('');
  console.log('Đơn | CV | ứng viên | tin | cvId của đơn (= CV demo?) | coverage lưu lúc nộp | x/y (có bằng chứng / chưa chắc chắn / không tìm thấy) | mức | trạng thái | ghi chú');
  for (const r of rows) {
    const app = await prisma.application.findUnique({ where: { id: r.applicationId }, select: { cvId: true, coverage: true, status: true } });
    const m = r.match;
    console.log([
      r.applicationId, r.item.cv, r.candidate.profile.fullName, `${r.job.title} (tin ${r.job.id})`,
      `${app.cvId} (${app.cvId === r.cv.id ? 'đúng' : 'SAI'}, ${r.cv.fileName})`, app.coverage === null ? 'null' : `${app.coverage}%`,
      `${m.supported}/${m.total} (${m.coverage}%): ${m.supported} / ${m.uncertain} / ${m.notFound}`, r.level, app.status,
      [r.skipped, r.item.deliberate ? `LỆCH CÓ CHỦ Ý: ${r.item.deliberate}` : ''].filter(Boolean).join('; '),
    ].join(' | '));
  }
  const byStatus = {};
  const byLevel = {};
  for (const r of rows) {
    const app = await prisma.application.findUnique({ where: { id: r.applicationId }, select: { status: true } });
    byStatus[app.status] = (byStatus[app.status] || 0) + 1;
    byLevel[r.level] = (byLevel[r.level] || 0) + 1;
  }
  console.log('');
  console.log(`Theo trạng thái: ${['APPLIED', 'REVIEWING', 'ACCEPTED', 'REJECTED'].map((s) => `${s} ${byStatus[s] || 0}`).join(', ')}`);
  console.log(`Theo mức tỉ lệ: ${['cao', 'trung bình', 'thấp'].map((l) => `${l} ${byLevel[l] || 0}`).join(', ')}`);
  console.log(`Tạo mới ${rows.filter((r) => !r.skipped).length} đơn, bỏ qua ${rows.filter((r) => r.skipped).length}.`);
  console.log('Số dòng thay đổi theo bảng:');
  for (const table of COUNTED_TABLES) {
    if (after[table] !== before[table]) console.log(`  ${table}: ${before[table]} -> ${after[table]} (+${after[table] - before[table]})`);
  }
}

async function main() {
  console.log(`Database: ${databaseName()} | bước: ${phase}`);
  console.log('');
  if (phase === '--list-jobs') await listJobs();
  else if (phase === '--check-model') checkModel();
  else if (phase === '--parse-jobs') await parseJobs(argv.find((a) => a.startsWith('--parse-jobs=')).slice('--parse-jobs='.length));
  else if (phase === '--candidates') await seedCandidates();
  else if (phase === '--coverage') await showCoverage();
  else if (phase === '--applications') await seedApplications();
}

main()
  .catch((err) => {
    console.error(`Dừng: ${err.message}`);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
