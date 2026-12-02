// Bộ đo đánh giá T36–T38: chấm bóc tách CV, tách yêu cầu JD và đối chiếu so với nhãn đúng (evaluation/ground-truth.json).
//
// Chạy (từ thư mục gốc repo):
//   node evaluation/run-eval.js                      chế độ rule, kết quả ở evaluation/results/rule/
//   node evaluation/run-eval.js --mode=rule --out=evaluation/results/rule
//   node evaluation/run-eval.js --mode=hybrid --allow-gemini --out=evaluation/results/hybrid   (T37, đọc cache trước)
//   node evaluation/run-eval.js --mode=nlp --cache-only --field-metrics --out=evaluation/results/t37c/nlp  (T37c)
//   --field-metrics (T37c): chỉ ghi metrics.json, errors.json, run-info.json (P/R/F1 theo trường + phân loại lỗi), không
//   ghi các file CSV / raw.json; không cho ghi vào evaluation/results/rule hay /hybrid (số liệu chính thức)
//   O1: provider đọc từ LLM_PROVIDER trong backend/.env.test (google | openrouter, mặc định google); --allow-llm là
//   tên mới của --allow-gemini (tên cũ vẫn nhận). Gọi thật qua OpenRouter cần OPENROUTER_API_KEY trong .env.test
//   thêm --refresh-cache để bỏ qua cache và gọi Gemini lại (tốn hạn mức); --cache-only để chỉ đọc cache, trượt cache thì
//   dừng chứ không gọi mạng
//
// Nguyên tắc:
// - Gọi TRỰC TIẾP tầng parser và matcher của backend (text-extraction, hybrid.parser, requirement.extractor,
//   requirement.classifier, normalizer, matcher.resolveEvidence, coverage). KHÔNG qua HTTP, KHÔNG qua tầng service ghi DB.
//   Hồ sơ ứng viên và yêu cầu của tin dựng trong bộ nhớ đúng như cv.service.js: parseAndSave và
//   job.requirement.service.js: parseJobDescription sẽ lưu.
// - Chỉ ĐỌC bảng Skill (từ điển) của DB test (backend/.env.test). Đếm số dòng các bảng trước và sau khi chạy để
//   chứng minh không ghi gì. DATABASE_URL không phải cv_matching_test thì dừng.
// - Chế độ rule: không gọi Gemini (GEMINI_API_KEY bị đặt rỗng, mọi lệnh fetch bị chặn và đếm).
//   Chế độ hybrid (T37) gọi Gemini nên phải thêm --allow-gemini; T36 không dùng.
// - Không sửa nhãn. Cách so khớp với nhãn ghi ở README đầu từng phần bên dưới và trong results/<mode>/ket-qua.md.
// - Chạy lại cho cùng kết quả (chế độ rule): raw.json và các file CSV không chứa thời gian chạy; thời gian ghi riêng ở
//   run-info.json.
'use strict';

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const BACKEND = path.join(ROOT, 'backend');
const DATASET = path.join(__dirname, 'dataset');
const TEST_DB_NAME = 'cv_matching_test';
const JD_MARKER = /^---\s*Dán phần dưới đây.*---\s*$/m;
const STATUSES = ['SUPPORTED', 'UNCERTAIN', 'NOT_FOUND'];

// ===== Tham số =====
function parseArgs(argv) {
  const args = { mode: 'rule', out: null, allowGemini: false, refreshCache: false, cacheOnly: false, fieldMetrics: false };
  for (const arg of argv) {
    if (arg.startsWith('--mode=')) args.mode = arg.slice(7).trim().toLowerCase();
    else if (arg.startsWith('--out=')) args.out = arg.slice(6).trim();
    else if (arg === '--allow-gemini' || arg === '--allow-llm') args.allowGemini = true;
    else if (arg === '--refresh-cache') args.refreshCache = true;
    else if (arg === '--cache-only') args.cacheOnly = true;
    else if (arg === '--field-metrics') args.fieldMetrics = true;
    else throw new Error(`Tham số không hiểu: ${arg}`);
  }
  if (!['rule', 'hybrid', 'nlp'].includes(args.mode)) throw new Error('--mode chỉ nhận rule, hybrid hoặc nlp.');
  args.out = path.resolve(ROOT, args.out || path.join('evaluation', 'results', args.mode === 'nlp' ? 't37c/nlp' : args.mode));
  return args;
}

const args = parseArgs(process.argv.slice(2));
if (args.mode === 'hybrid' && !args.allowGemini) {
  console.error('Chế độ hybrid gọi Gemini (tốn hạn mức / credit). Thêm --allow-llm (hoặc --allow-gemini) nếu thật sự muốn chạy (T37).');
  process.exit(1);
}
// Chế độ nlp (T37c) chỉ có trong bộ đo: kết quả Gemini KHÔNG gộp với rule. Bắt buộc --cache-only (đọc lại phản hồi đã lưu ở
// evaluation/cache/, 0 lần gọi mạng); thiếu cache cho CV nào thì dừng và báo tên file
if (args.mode === 'nlp' && (!args.cacheOnly || !args.fieldMetrics)) {
  console.error('Chế độ nlp chỉ chạy với --cache-only (đọc evaluation/cache/, không gọi mạng) và --field-metrics.');
  process.exit(1);
}
const OFFICIAL_DIRS = ['rule', 'hybrid'].map((m) => path.resolve(ROOT, 'evaluation', 'results', m));
if (args.fieldMetrics && OFFICIAL_DIRS.includes(args.out)) {
  console.error('--field-metrics không được ghi vào evaluation/results/rule hay /hybrid (số liệu chính thức). Dùng evaluation/results/t37c/<chế độ>.');
  process.exit(1);
}
// Hạn chế của chế độ nlp, ghi vào metrics.json và run-info.json
// Email, số điện thoại ở chế độ nlp: prompt không hỏi hai trường này, ghi kèm để không bị hiểu là LLM đọc sai
const NLP_SCOPE_NOTE = 'prompt gửi Gemini (nlp.parser.js: SYSTEM_PROMPT, RESPONSE_SCHEMA) KHÔNG yêu cầu email và số điện thoại; trong hệ thống hai trường này do rule bóc. Con số 0 ở chế độ nlp là do phạm vi của prompt, KHÔNG phải do LLM đọc sai';
const NLP_OUT_OF_SCOPE = ['email', 'phone'];
const NLP_MODE_NOTE = 'chế độ nlp không phải nlp thuần, vẫn dùng rule để dựng prompt (parseByNlp nhận các phần CV do rule tách sẵn, đúng như hybrid, để đọc được cache); kết quả rule không được gộp vào hồ sơ';

// ===== Môi trường: chỉ DB test =====
// Nạp backend/.env.test trước khi require backend (env.js đọc biến lúc require). dotenv trong env.js chỉ bù biến còn
// thiếu từ .env của thư mục đang đứng; chạy từ gốc repo thì không có file đó
process.loadEnvFile(path.join(BACKEND, '.env.test'));
const dbName = decodeURIComponent(new URL(process.env.DATABASE_URL).pathname.replace(/^\//, ''));
if (dbName !== TEST_DB_NAME) {
  console.error(`Từ chối chạy: DATABASE_URL trỏ tới "${dbName}", chỉ được chạy trên ${TEST_DB_NAME}.`);
  process.exit(1);
}
// NLP_MODE của hệ thống chỉ nhận rule | hybrid (env.js, CLAUDE.md 4.4); chế độ nlp của bộ đo chạy với hybrid
process.env.NLP_MODE = args.mode === 'nlp' ? 'hybrid' : args.mode;
if (args.mode === 'rule') {
  // Bảo đảm không gọi Gemini dù code nào đó lỡ gọi (cả gọi thẳng lẫn qua OpenRouter, O1)
  process.env.GEMINI_API_KEY = '';
  process.env.OPENROUTER_API_KEY = '';
}

// ===== Lớp bọc fetch: chặn mạng (rule), cache lời gọi Gemini (hybrid, T37) =====
// Chỉ bọc trong tiến trình bộ đo, KHÔNG đụng luồng chạy thật của hệ thống (nlp.parser / classifier vẫn gọi fetch như cũ).
// - Rule: mọi lệnh fetch bị chặn và đếm.
// - Hybrid: lời gọi tới Gemini đọc evaluation/cache/<khóa>.json trước; có thì trả phản hồi đã lưu, KHÔNG gọi mạng.
//   Khóa = SHA-256 của (body gửi đi + tên model + phiên bản prompt). Body chứa nguyên system prompt, văn bản CV, schema
//   và cấu hình sinh, nên đổi prompt / CV / model thì khóa đổi. Phiên bản prompt = 12 ký tự đầu SHA-256 của system prompt
//   + generationConfig (ghi vào file cache để người đọc biết bản prompt nào).
// - Không có cache (hoặc --refresh-cache): gọi mạng thật, tối đa MAX_NETWORK_CALLS lần cả lượt chạy; gặp 429 thì dừng
//   ngay, không thử lại, không gọi thêm lần nào. Chỉ lưu cache phản hồi 200 và 400 (400 là lỗi cố định, vd model không
//   nhận schema); 429 / 5xx / 401 / 403 không lưu.
// - O1: gọi qua OpenRouter (openrouter.ai) dùng khóa riêng = SHA-256 của { provider: 'openrouter', body, model, suy luận,
//   phiên bản prompt }; model và mức suy luận lấy từ body. Khóa gọi thẳng Google GIỮ NGUYÊN công thức cũ (không có trường
//   provider) để cache T37 vẫn đọc được; hai loại khóa không bao giờ trùng nhau. Không xóa cache cũ.
//   Token: Google đọc usageMetadata, OpenRouter đọc usage (prompt_tokens, completion_tokens, reasoning_tokens, cost).
// - File cache: khóa, thời điểm gọi, model, phiên bản prompt, mã CV / JD, mã HTTP, thời gian gọi, phản hồi THÔ. Không lưu
//   API key (key chỉ nằm ở header của request, không bao giờ ghi ra file hay in ra màn hình).
const crypto = require('crypto');
const CACHE_DIR = path.join(__dirname, 'cache');
const MAX_NETWORK_CALLS = 12;
const network = {
  calls: 0,
  blocked: 0,
  cacheHits: 0,
  cacheWrites: 0,
  statuses: {},
  durationsMs: [],
  quotaHit: false,
  capHit: false,
  cacheMiss: null, // --cache-only mà trượt cache: mã CV / JD đang xử lý
  // Token do Gemini báo trong usageMetadata (cộng cả phản hồi đọc từ cache: là chi phí của lần gọi gốc)
  tokens: { prompt: 0, output: 0, thoughts: 0, total: 0 },
  // O1: chi phí OpenRouter báo trong usage.cost (credit, USD); Google không báo
  costUsd: 0,
};
function addUsage(text) {
  try {
    const payload = JSON.parse(text);
    if (payload.usageMetadata) {
      const usage = payload.usageMetadata;
      network.tokens.prompt += usage.promptTokenCount || 0;
      network.tokens.output += usage.candidatesTokenCount || 0;
      network.tokens.thoughts += usage.thoughtsTokenCount || 0;
      network.tokens.total += usage.totalTokenCount || 0;
    } else if (payload.usage) {
      // OpenRouter: completion_tokens đã gồm token suy luận; "output" giữ đúng nghĩa của Google (không gồm suy luận)
      const usage = payload.usage;
      const reasoning = (usage.completion_tokens_details && usage.completion_tokens_details.reasoning_tokens) || 0;
      network.tokens.prompt += usage.prompt_tokens || 0;
      network.tokens.output += Math.max((usage.completion_tokens || 0) - reasoning, 0);
      network.tokens.thoughts += reasoning;
      network.tokens.total += usage.total_tokens || 0;
      network.costUsd += Number(usage.cost) || 0;
    }
  } catch {
    // phản hồi không phải JSON (lỗi): không có token
  }
}
let currentSubject = null; // mã CV / JD đang xử lý, ghi vào file cache để lần ra được
const realFetch = globalThis.fetch;
const sha256 = (text) => crypto.createHash('sha256').update(text).digest('hex');

globalThis.fetch = async (url, init = {}) => {
  if (args.mode === 'rule') {
    network.calls += 1;
    network.blocked += 1;
    throw new Error('run-eval: chế độ rule không được gọi mạng');
  }
  const href = String(url);
  const viaOpenRouter = /^https:\/\/openrouter\.ai\//.test(href);
  if (!/generativelanguage\.googleapis\.com/.test(href) && !viaOpenRouter) {
    network.blocked += 1;
    throw new Error(`run-eval: chỉ cho phép gọi Gemini (thẳng hoặc qua OpenRouter), chặn ${new URL(href).host}`);
  }
  const body = typeof init.body === 'string' ? init.body : '';
  let model = 'unknown';
  let promptVersion = 'unknown';
  let reasoning = null;
  let key;
  if (viaOpenRouter) {
    // O1: phiên bản prompt = system prompt + khuôn JSON + cấu hình sinh (temperature, max_tokens, suy luận, gói, định tuyến)
    try {
      const parsedBody = JSON.parse(body);
      model = parsedBody.model || 'unknown';
      reasoning = parsedBody.reasoning || null;
      const system = (parsedBody.messages || []).find((m) => m.role === 'system') || null;
      const config = {
        temperature: parsedBody.temperature,
        max_tokens: parsedBody.max_tokens,
        reasoning,
        service_tier: parsedBody.service_tier,
        provider: parsedBody.provider,
      };
      promptVersion = sha256(JSON.stringify([system, parsedBody.response_format || null, config])).slice(0, 12);
    } catch {
      promptVersion = 'unparsed';
    }
    key = sha256(JSON.stringify({ provider: 'openrouter', body, model, reasoning, promptVersion }));
  } else {
    model = (href.match(/models\/([^:/?]+)/) || [])[1] || 'unknown';
    try {
      const parsedBody = JSON.parse(body);
      promptVersion = sha256(JSON.stringify([parsedBody.systemInstruction || null, parsedBody.generationConfig || null])).slice(0, 12);
    } catch {
      promptVersion = 'unparsed';
    }
    // Công thức khóa trước O1, giữ nguyên để đọc được cache T37 (provider google, suy luận mặc định của Google)
    key = sha256(JSON.stringify({ body, model, promptVersion }));
  }
  const provider = viaOpenRouter ? 'openrouter' : 'google';
  const cacheFile = path.join(CACHE_DIR, `${key}.json`);

  if (!args.refreshCache && fs.existsSync(cacheFile)) {
    const cached = JSON.parse(fs.readFileSync(cacheFile, 'utf8'));
    network.cacheHits += 1;
    addUsage(cached.response);
    return new Response(cached.response, { status: cached.httpStatus, headers: { 'content-type': 'application/json' } });
  }

  if (args.cacheOnly) {
    // --cache-only: kiểm lần chạy lại chỉ đọc cache; trượt cache thì báo lỗi, KHÔNG gọi mạng
    network.blocked += 1;
    network.capHit = true;
    network.cacheMiss = currentSubject;
    throw new Error('run-eval: --cache-only mà không có cache cho lời gọi này');
  }
  if (network.quotaHit) {
    throw new Error('run-eval: đã gặp 429, dừng, không gọi thêm');
  }
  if (network.calls >= MAX_NETWORK_CALLS) {
    network.capHit = true;
    throw new Error(`run-eval: đã gọi mạng ${MAX_NETWORK_CALLS} lần, dừng theo giới hạn của bộ đo`);
  }
  network.calls += 1;
  const started = Date.now();
  const res = await realFetch(url, init);
  const text = await res.text();
  const durationMs = Date.now() - started;
  network.durationsMs.push(durationMs);
  network.statuses[res.status] = (network.statuses[res.status] || 0) + 1;
  console.log(`[run-eval] Gọi Gemini thật lần ${network.calls} qua ${provider} (${currentSubject}): HTTP ${res.status}, ${durationMs} ms`);
  addUsage(text);
  // 402 (OpenRouter hết credit) dừng như 429: gọi tiếp cũng bị từ chối
  if (res.status === 429 || res.status === 402) {
    network.quotaHit = true;
  } else if (res.status === 200 || res.status === 400) {
    fs.mkdirSync(CACHE_DIR, { recursive: true });
    fs.writeFileSync(
      cacheFile,
      `${JSON.stringify({ key, subject: currentSubject, calledAt: new Date().toISOString(), provider, model, reasoning, promptVersion, httpStatus: res.status, durationMs, response: text }, null, 2)}\n`,
      'utf8',
    );
    network.cacheWrites += 1;
  }
  return new Response(text, { status: res.status, headers: { 'content-type': 'application/json' } });
};

const backend = (p) => require(path.join(BACKEND, 'src', p));
// O1: provider / model / mức suy luận ghi vào run-info.json (chế độ rule không gọi LLM nên để null)
const llmClient = backend('modules/ai/llm-client');
function llmRunInfo() {
  if (args.mode === 'rule') return { provider: null, model: null, reasoning: null };
  return {
    provider: (process.env.LLM_PROVIDER || 'google').trim().toLowerCase(),
    model: llmClient.llmModel(),
    reasoning: llmClient.llmReasoningLabel(),
  };
}
const prisma = backend('config/prisma');
const { extractText } = backend('modules/ai/text-extraction');
const { parseCV, dedupeSkills } = backend('modules/ai/cv-parser/hybrid.parser');
const { findObjective, parseByRule, parseDateValue, clampObjective } = backend('modules/ai/cv-parser/rule.parser');
const { parseByNlp } = backend('modules/ai/cv-parser/nlp.parser');
const { checkCurrentJobs, dedupeExperiences, dedupeEducations, capList } = backend('modules/ai/cv-parser/llm-output.check');
const { extractRequirements } = backend('modules/ai/jd-parser/requirement.extractor');
const { classifyBatch, REQUIREMENT_TYPES } = backend('modules/ai/jd-parser/requirement.classifier');
const {
  loadSkillIndex,
  normalizeSkillName,
  resolveSkillId,
  expandSkillName,
  lookupSkillId,
  normalizeText,
  skillNameKey,
} = backend('modules/ai/normalization/normalizer');
const { resolveEvidence, toStatus } = backend('modules/ai/matching/matcher');
const { calculateCoverage } = backend('modules/ai/matching/coverage');

// ===== Tiện ích =====
const round = (value, digits = 4) => (value === null ? null : Math.round(value * 10 ** digits) / 10 ** digits);
const ratio = (a, b) => (b === 0 ? null : a / b);
function prf(tp, fp, fn) {
  const precision = ratio(tp, tp + fp);
  const recall = ratio(tp, tp + fn);
  const f1 = precision === null || recall === null || precision + recall === 0 ? (tp === 0 ? 0 : null) : (2 * precision * recall) / (precision + recall);
  return { precision: round(precision), recall: round(recall), f1: round(f1) };
}
const mean = (values) => {
  const list = values.filter((v) => v !== null);
  return list.length ? round(list.reduce((a, b) => a + b, 0) / list.length) : null;
};
const pct = (value) => (value === null ? '' : (value * 100).toFixed(1));

function csvCell(value) {
  if (value === null || value === undefined) return '';
  const text = Array.isArray(value) ? value.join('; ') : String(value);
  return /[",\n;]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}
function writeCsv(file, header, rows) {
  const lines = [header.map(csvCell).join(','), ...rows.map((row) => row.map(csvCell).join(','))];
  // BOM để Excel đọc đúng tiếng Việt
  fs.writeFileSync(file, `﻿${lines.join('\r\n')}\r\n`, 'utf8');
}

// Đếm số dòng các bảng (chỉ đọc) để chứng minh bộ đo không ghi DB
const COUNTED_TABLES = ['user', 'candidateProfile', 'cV', 'candidateSkill', 'candidateExperience', 'candidateEducation', 'skill', 'job', 'jobRequirement', 'application', 'notification'];
async function countTables() {
  const result = {};
  for (const table of COUNTED_TABLES) result[table] = await prisma[table].count();
  return result;
}

// ===== Chế độ nlp (T37c): chỉ kết quả Gemini, không gộp rule =====
// - Gọi parseByNlp với đúng tham số như hybrid.parser.parseCV (văn bản CV + các phần rule đã tách để dựng prompt), nên body
//   request trùng của hybrid và đọc được cache của T37. Phần rule CHỈ dùng để dựng prompt, không lấy kết quả nào của rule.
// - Không gộp kỹ năng từ điển, không lấy ngày rule đọc trong evidence / dòng học vấn, không có email / số điện thoại
//   (Gemini không trả hai trường này).
// - Tên kỹ năng qua cùng bước chuẩn hóa expandSkillName + khử trùng như mergeSkills (tra bảng Skill, không phải rule).
// - Đi qua lớp kiểm đầu ra LLM như hybrid: ngày (nlp.parser), đang làm, trùng, cắt (llm-output.check.js).
async function parseNlpOnly(rawText, skillIndex) {
  let sections = null;
  try {
    sections = parseByRule(rawText).sections;
  } catch {
    sections = null;
  }
  const nlp = await parseByNlp(rawText, sections);
  const checks = [...(nlp.checks || [])];
  const expanded = (nlp.skills || []).flatMap((skill) =>
    expandSkillName(skill.rawName.trim(), skillIndex).map((item) => ({ rawName: item.name, skillId: item.skillId, evidence: skill.evidence, source: 'NLP' })),
  );
  const deduped = dedupeSkills(expanded, (skill) =>
    skill.skillId !== null && skill.skillId !== undefined ? `id:${skill.skillId}` : `name:${skillNameKey(normalizeSkillName(skill.rawName).canonical)}`,
  );
  const experiences = (nlp.experiences || []).map((item) => ({
    position: item.position || null,
    companyName: item.companyName || null,
    startDate: parseDateValue(item.startDate),
    endDate: parseDateValue(item.endDate, true),
    description: item.description || null,
    evidence: item.evidence || null,
    source: 'NLP',
    dateSource: 'NLP',
  }));
  const educations = (nlp.educations || []).map((item) => ({
    school: item.school || null,
    major: item.major || null,
    degree: item.degree || null,
    startDate: parseDateValue(item.startDate),
    endDate: parseDateValue(item.endDate, true),
    source: 'NLP',
    dateSource: 'NLP',
  }));
  return {
    mode: 'nlp',
    email: null,
    phone: null,
    fullName: nlp.fullName,
    headline: nlp.headline,
    objective: clampObjective(nlp.objective) || null,
    skills: capList(deduped, 'skills', checks),
    experiences: capList(dedupeExperiences(checkCurrentJobs(experiences, rawText, checks), checks), 'experiences', checks),
    educations: capList(dedupeEducations(educations, checks), 'educations', checks),
    errors: { rule: null, nlp: nlp.failed ? 'Không gọi được dịch vụ NLP' : null },
    checks,
  };
}

// ===== Kiểm nhãn: tổng phải khớp, lệch thì dừng =====
function validateGroundTruth(gt) {
  const sum = (list, key) => list.reduce((acc, item) => acc + item[key], 0);
  const actual = {
    skills: gt.cvs.reduce((acc, cv) => acc + cv.skills.length, 0),
    experiences: sum(gt.cvs, 'experienceCount'),
    educations: sum(gt.cvs, 'educationCount'),
    cvsWithObjective: gt.cvs.filter((cv) => cv.hasObjective).length,
    labeledPairs: gt.pairs.length,
    jdRequirements: gt.jds.reduce((acc, jd) => acc + jd.required.length + jd.preferred.length, 0),
  };
  const problems = Object.keys(gt.totals).filter((key) => actual[key] !== gt.totals[key]).map((key) => `${key}: nhãn ghi ${gt.totals[key]}, đếm được ${actual[key]}`);
  for (const pair of gt.pairs) {
    const jd = gt.jds.find((item) => item.id === pair.jd);
    const [num, den] = pair.expectedCoverage.split('/').map(Number);
    const supported = pair.requirements.filter((r) => r.expected === 'SUPPORTED').length;
    if (pair.requirements.length !== den || den !== jd.required.length + jd.preferred.length || supported !== num) {
      problems.push(`cặp JD ${pair.jd} x CV ${pair.cv}: ${pair.requirements.length} yêu cầu, ${supported} có bằng chứng, kỳ vọng ${pair.expectedCoverage}`);
    }
  }
  if (problems.length) {
    console.error(`DỪNG: số liệu nhãn lệch:\n- ${problems.join('\n- ')}`);
    process.exit(1);
  }
  return actual;
}

// ===== B1: bóc kỹ năng =====
// So theo DANH TÍNH Skill: nhãn tra ra Skill bằng lookupSkillId (name / alias), kỹ năng hệ thống dùng skillId đã lưu.
// Cùng Skill -> đúng. Bên nào không tra ra Skill thì so tên đã chuẩn hóa (normalizeText, bỏ phần trong ngoặc).
// Ghép MỘT-MỘT: một kỹ năng hệ thống chỉ khớp một nhãn (hai nhãn cùng một Skill thì nhãn thứ hai tính thiếu).
function matchSkills(labels, systemSkills, skillIndex) {
  const labelItems = labels.map((name) => ({ name, id: lookupSkillId(name, skillIndex), key: normalizeText(name) }));
  const used = new Set();
  const tp = [];
  const fn = [];
  for (const label of labelItems) {
    const hit = systemSkills.findIndex(
      (sys, i) => !used.has(i) && ((label.id && sys.skillId === label.id) || sys.key === label.key || sys.rawKey === label.key),
    );
    if (hit >= 0) {
      used.add(hit);
      tp.push({ label: label.name, system: systemSkills[hit].name });
    } else {
      fn.push(label.name);
    }
  }
  const fp = systemSkills.filter((_, i) => !used.has(i)).map((sys) => sys.name);
  const fpItems = systemSkills.filter((_, i) => !used.has(i));
  return { tp, fp, fn, fpItems, labelSkillNames: labelItems.map((l) => ({ label: l.name, skillId: l.id })) };
}

// ===== B4 / B5: ghép yêu cầu nhãn với yêu cầu hệ thống tách được =====
// 1) Nhãn có số năm ghép với yêu cầu hệ thống có minYears bằng đúng số đó (câu "Tối thiểu N năm ...").
// 2) Nhãn còn lại ghép theo Skill (lookupSkillId của tên nhãn = skillId hệ thống) hoặc tên đã chuẩn hóa trùng nhau,
//    ưu tiên yêu cầu không kèm số năm. Một-một. Yêu cầu hệ thống không ghép được là "thừa".
function alignRequirements(labelReqs, sysReqs, skillIndex) {
  const used = new Set();
  const links = labelReqs.map(() => -1);
  labelReqs.forEach((label, li) => {
    if (!label.years) return;
    const hit = sysReqs.findIndex((sys, si) => !used.has(si) && sys.minYears === label.years);
    if (hit >= 0) {
      used.add(hit);
      links[li] = hit;
    }
  });
  labelReqs.forEach((label, li) => {
    if (links[li] >= 0) return;
    const id = lookupSkillId(label.name, skillIndex);
    const key = normalizeText(label.name);
    const same = (sys) => (id && sys.skillId === id) || normalizeText(sys.normalizedName) === key;
    let hit = sysReqs.findIndex((sys, si) => !used.has(si) && !sys.minYears && same(sys));
    if (hit < 0) hit = sysReqs.findIndex((sys, si) => !used.has(si) && same(sys));
    if (hit >= 0) {
      used.add(hit);
      links[li] = hit;
    }
  });
  // 3) Nhãn vẫn chưa ghép: tên hệ thống và tên nhãn (đã chuẩn hóa) chứa nhau, vd hệ thống gọt "Có chứng chỉ Kế toán
  //    trưởng" thành "Kế toán trưởng" trong khi nhãn ghi "Chứng chỉ Kế toán trưởng". Chỉ xét yêu cầu chưa gắn Skill
  //    khác với Skill của nhãn
  labelReqs.forEach((label, li) => {
    if (links[li] >= 0) return;
    const id = lookupSkillId(label.name, skillIndex);
    const key = normalizeText(label.name);
    const hit = sysReqs.findIndex((sys, si) => {
      if (used.has(si) || (sys.skillId && id && sys.skillId !== id)) return false;
      const sysKey = normalizeText(sys.normalizedName);
      return sysKey.length >= 3 && key.length >= 3 && (key.includes(sysKey) || sysKey.includes(key));
    });
    if (hit >= 0) {
      used.add(hit);
      links[li] = hit;
    }
  });
  const extra = sysReqs.map((_, si) => si).filter((si) => !used.has(si));
  return { links, extra };
}

// ===== C1, C2 (T37): chấm kinh nghiệm, học vấn theo bảng tham chiếu evaluation/reference-details.json =====
// Bảng tham chiếu chép nguyên văn từ CV, CHƯA phải nhãn chính thức (nhãn chính thức chỉ có số lượng 18 / 10).
// Ghép một-một: mục tham chiếu ghép với mục hệ thống trùng tên công ty (đã chuẩn hóa, cho phép chứa nhau), không có thì
// trùng chức danh. Ngày so theo năm-tháng (UTC); tham chiếu chỉ có năm thì so năm; end null = đang làm.
const reference = JSON.parse(fs.readFileSync(path.join(__dirname, 'reference-details.json'), 'utf8'));
const sameText = (a, b) => Boolean(a) && Boolean(b) && normalizeText(a) === normalizeText(b);
const looseText = (a, b) => {
  if (!a || !b) return false;
  const x = normalizeText(a);
  const y = normalizeText(b);
  return x === y || x.includes(y) || y.includes(x);
};
function ymOf(value) {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}`;
}
function sameDate(refValue, sysValue) {
  if (refValue === null) return sysValue === null;
  const ym = ymOf(sysValue);
  if (!ym) return false;
  return refValue.length === 4 ? ym.startsWith(refValue) : ym === refValue;
}
function pairOneToOne(refs, items, primary, secondary) {
  const used = new Set();
  return refs.map((ref) => {
    let hit = items.findIndex((item, i) => !used.has(i) && primary(ref, item));
    if (hit < 0) hit = items.findIndex((item, i) => !used.has(i) && secondary(ref, item));
    if (hit >= 0) used.add(hit);
    return hit >= 0 ? items[hit] : null;
  });
}
function gradeExperiences(refs, items) {
  const matched = pairOneToOne(refs, items, (r, it) => looseText(r.company, it.companyName), (r, it) => looseText(r.position, it.position));
  return refs.map((ref, i) => {
    const sys = matched[i];
    return {
      ref,
      system: sys ? { position: sys.position, companyName: sys.companyName, start: ymOf(sys.startDate), end: ymOf(sys.endDate), dateSource: sys.dateSource || null } : null,
      found: Boolean(sys),
      positionOk: Boolean(sys) && sameText(ref.position, sys.position),
      companyOk: Boolean(sys) && sameText(ref.company, sys.companyName),
      startOk: Boolean(sys) && sameDate(ref.start, sys.startDate),
      endOk: Boolean(sys) && sameDate(ref.end, sys.endDate),
      isCurrent: ref.end === null,
    };
  }).concat(
    items.filter((it) => !matched.includes(it)).map((it) => ({ ref: null, system: { position: it.position, companyName: it.companyName, start: ymOf(it.startDate), end: ymOf(it.endDate) }, extra: true })),
  );
}
function gradeEducations(refs, items) {
  const matched = pairOneToOne(refs, items, (r, it) => looseText(r.school, it.school), (r, it) => looseText(r.major, it.major));
  return refs.map((ref, i) => {
    const sys = matched[i];
    return {
      ref,
      system: sys ? { school: sys.school, major: sys.major, degree: sys.degree, start: ymOf(sys.startDate), end: ymOf(sys.endDate) } : null,
      found: Boolean(sys),
      schoolOk: Boolean(sys) && sameText(ref.school, sys.school),
      majorOk: Boolean(sys) && sameText(ref.major, sys.major),
    };
  }).concat(items.filter((it) => !matched.includes(it)).map((it) => ({ ref: null, system: { school: it.school, major: it.major }, extra: true })));
}

// ===== T37c: P / R / F1 theo từng trường, phân loại lỗi =====
// Nhãn: cvs[].email, cvs[].phone (T37c), cvs[].skills; cvs[].experiences [{ position, companyName }], cvs[].educations
// [{ school }] nếu có. Trường không có nhãn ở mọi CV thì ghi "không có nhãn", không tính là sai.
// So khớp (chủ dự án duyệt): bỏ qua hoa thường và khoảng trắng dư (fold). Email: không phân biệt hoa thường. Số điện
// thoại: so phần chữ số. Kỹ năng: đúng như B1 (matchSkills). Kinh nghiệm: cặp position + companyName. Học vấn: school.
const ERROR_TYPES = ['MISSING_INFORMATION', 'FALSE_NEGATIVE', 'FALSE_POSITIVE', 'INCORRECT_NORMALIZATION', 'SEMANTIC_AMBIGUITY'];
const FIELDS = ['email', 'phone', 'skills', 'experiences', 'educations'];
const fold = (text) => (typeof text === 'string' ? text.normalize('NFC').toLowerCase().replace(/\s+/g, ' ').trim() : '');
const digits = (text) => (typeof text === 'string' ? text.replace(/\D/g, '') : '');

// Tìm chuỗi trong rawText theo từng dòng. kind: 'text' (fold, chứa chuỗi), 'digits' (phần chữ số), 'skill' (normalizeText,
// đứng riêng thành từ). Trả { found, matched, quote } với quote là dòng nguyên văn chứa chuỗi
function searchRaw(rawText, candidates, kind) {
  const lines = rawText.split('\n').map((line) => line.trim()).filter(Boolean);
  for (const candidate of candidates) {
    if (typeof candidate !== 'string' || !candidate.trim()) continue;
    for (const line of lines) {
      let hit = false;
      if (kind === 'digits') {
        const d = digits(candidate);
        hit = d.length > 0 && digits(line).includes(d);
      } else if (kind === 'skill') {
        const key = normalizeText(candidate);
        hit = key.length > 0 && ` ${normalizeText(line)} `.includes(` ${key} `);
      } else {
        const key = fold(candidate);
        hit = key.length > 0 && fold(line).includes(key);
      }
      if (hit) return { found: true, matched: candidate, quote: line };
    }
  }
  return { found: false, matched: null, quote: null };
}

function errorRow(fileName, field, systemValue, expectedValue, errorType, search) {
  return { fileName, field, systemValue, expectedValue, errorType, matchedString: search ? search.matched : null, rawTextQuote: search ? search.quote : null };
}

// Nhãn có, hệ thống không ra: tìm chuỗi nhãn trong rawText
function classifyMissing(fileName, field, expectedValue, rawText, candidates, kind) {
  const search = searchRaw(rawText, candidates, kind);
  return errorRow(fileName, field, null, expectedValue, search.found ? 'FALSE_NEGATIVE' : 'MISSING_INFORMATION', search);
}

// Hệ thống ra, không khớp nhãn: không có trong rawText -> FALSE_POSITIVE; có -> SEMANTIC_AMBIGUITY kèm câu trích
function classifyExtra(fileName, field, systemValue, rawText, candidates, kind) {
  const search = searchRaw(rawText, candidates, kind);
  return errorRow(fileName, field, systemValue, null, search.found ? 'SEMANTIC_AMBIGUITY' : 'FALSE_POSITIVE', search);
}

// Kỹ năng thừa và kỹ năng thiếu "cùng gốc tên": tên đã chuẩn hóa của bên này chứa trọn tên bên kia thành từ
// (vd "react" và "react native"), khác Skill
function sameRoot(a, b) {
  const x = normalizeText(a);
  const y = normalizeText(b);
  if (!x || !y || x === y) return false;
  return ` ${x} `.includes(` ${y} `) || ` ${y} `.includes(` ${x} `);
}

function countPrf(tp, fp, fn) {
  return { tp, fp, fn, ...prf(tp, fp, fn) };
}

// Ghép một-một theo khóa, trả số khớp và danh sách còn lại hai bên
function pairByKey(labels, items, keyOf) {
  const used = new Set();
  const missing = [];
  let tp = 0;
  for (const label of labels) {
    const key = keyOf(label);
    const hit = items.findIndex((item, i) => !used.has(i) && keyOf(item) === key);
    if (hit >= 0) {
      used.add(hit);
      tp += 1;
    } else {
      missing.push(label);
    }
  }
  return { tp, missing, extra: items.filter((_, i) => !used.has(i)) };
}

function computeFieldMetrics(inputs, skillTerms, outOfScope = []) {
  const errors = [];
  const totals = Object.fromEntries(FIELDS.map((f) => [f, { tp: 0, fp: 0, fn: 0, labeled: 0 }]));
  const perCv = [];
  for (const { cv, rawText, parsed, systemSkills, match } of inputs) {
    const row = { id: cv.id, file: cv.file };
    const add = (field, tp, fp, fn) => {
      totals[field].tp += tp;
      totals[field].fp += fp;
      totals[field].fn += fn;
      totals[field].labeled += 1;
      row[field] = { tp, fp, fn };
    };

    // email, phone: mỗi CV tối đa một giá trị nhãn, một giá trị hệ thống
    const single = (field, label, system, same, kind) => {
      if (label === undefined) {
        row[field] = 'không có nhãn';
        return;
      }
      const hasLabel = label !== null && String(label).trim() !== '';
      const hasSystem = system !== null && system !== undefined && String(system).trim() !== '';
      const ok = hasLabel && hasSystem && same(label, system);
      add(field, ok ? 1 : 0, hasSystem && !ok ? 1 : 0, hasLabel && !ok ? 1 : 0);
      if (hasLabel && !ok) errors.push(classifyMissing(cv.file, field, label, rawText, [label], kind));
      if (hasSystem && !ok) errors.push(classifyExtra(cv.file, field, system, rawText, [system], kind));
    };
    single('email', cv.email, parsed.email, (a, b) => fold(a) === fold(b), 'text');
    single('phone', cv.phone, parsed.phone, (a, b) => digits(a) === digits(b), 'digits');

    // skills: đúng cách chấm của B1
    add('skills', match.tp.length, match.fp.length, match.fn.length);
    const fnLeft = [...match.fn];
    for (const sys of match.fpItems) {
      const at = fnLeft.findIndex((label) => sameRoot(sys.name, label) || sameRoot(sys.rawName, label));
      if (at >= 0) {
        const label = fnLeft.splice(at, 1)[0];
        const search = searchRaw(rawText, [sys.rawName, sys.name], 'skill');
        errors.push(errorRow(cv.file, 'skills', sys.name, label, 'INCORRECT_NORMALIZATION', search));
        continue;
      }
      errors.push(classifyExtra(cv.file, 'skills', sys.name, rawText, [sys.rawName, sys.name], 'skill'));
    }
    for (const label of fnLeft) {
      errors.push(classifyMissing(cv.file, 'skills', label, rawText, skillTerms(label), 'skill'));
    }

    // experiences: cặp position + companyName
    if (Array.isArray(cv.experiences)) {
      const keyOf = (e) => `${fold(e.position)}|${fold(e.companyName)}`;
      const result = pairByKey(cv.experiences, parsed.experiences || [], keyOf);
      add('experiences', result.tp, result.extra.length, result.missing.length);
      for (const label of result.missing) {
        const pos = searchRaw(rawText, [label.position], 'text');
        const com = searchRaw(rawText, [label.companyName], 'text');
        const found = pos.found && com.found;
        errors.push(errorRow(cv.file, 'experiences', null, { position: label.position, companyName: label.companyName }, found ? 'FALSE_NEGATIVE' : 'MISSING_INFORMATION', found ? com : pos.found ? pos : com));
      }
      for (const item of result.extra) {
        const pos = searchRaw(rawText, [item.position], 'text');
        const com = searchRaw(rawText, [item.companyName], 'text');
        const found = pos.found && com.found;
        errors.push(errorRow(cv.file, 'experiences', { position: item.position, companyName: item.companyName }, null, found ? 'SEMANTIC_AMBIGUITY' : 'FALSE_POSITIVE', found ? com : pos.found ? com : pos));
      }
    } else {
      row.experiences = 'không có nhãn';
    }

    // educations: school
    if (Array.isArray(cv.educations)) {
      const keyOf = (e) => fold(e.school);
      const result = pairByKey(cv.educations, parsed.educations || [], keyOf);
      add('educations', result.tp, result.extra.length, result.missing.length);
      for (const label of result.missing) errors.push(classifyMissing(cv.file, 'educations', label.school, rawText, [label.school], 'text'));
      for (const item of result.extra) errors.push(classifyExtra(cv.file, 'educations', item.school, rawText, [item.school], 'text'));
    } else {
      row.educations = 'không có nhãn';
    }
    perCv.push(row);
  }

  const fields = {};
  for (const field of FIELDS) {
    const t = totals[field];
    fields[field] = t.labeled === 0 ? { status: 'không có nhãn' } : { ...countPrf(t.tp, t.fp, t.fn), cvsLabeled: t.labeled };
  }
  for (const field of outOfScope) if (!fields[field].status) fields[field].note = NLP_SCOPE_NOTE;
  for (const row of errors) if (outOfScope.includes(row.field)) row.note = NLP_SCOPE_NOTE;
  const labeledFields = FIELDS.filter((f) => !fields[f].status);
  // precision null khi hệ thống không trả giá trị nào cho trường đó (TP + FP = 0): không đưa vào trung bình precision
  const macro = {
    fields: labeledFields,
    precisionFields: labeledFields.filter((f) => fields[f].precision !== null),
    precision: mean(labeledFields.map((f) => fields[f].precision)),
    recall: mean(labeledFields.map((f) => fields[f].recall)),
    f1: mean(labeledFields.map((f) => fields[f].f1)),
  };
  const errorCounts = Object.fromEntries(ERROR_TYPES.map((type) => [type, errors.filter((e) => e.errorType === type).length]));
  const errorCountsByField = Object.fromEntries(
    FIELDS.map((field) => [field, Object.fromEntries(ERROR_TYPES.map((type) => [type, errors.filter((e) => e.field === field && e.errorType === type).length]))]),
  );
  return { fields, macro, errorCounts, errorCountsByField, perCv, errors };
}

// JSON mỗi phần tử một dòng, để so bằng git diff
function writeJsonLines(fileName, list) {
  const body = list.length ? `[\n${list.map((item) => `  ${JSON.stringify(item)}`).join(',\n')}\n]\n` : '[]\n';
  fs.writeFileSync(fileName, body, 'utf8');
}

// Bảng so sánh 3 chế độ từ evaluation/results/t37c/<chế độ>/metrics.json (chế độ nào chưa chạy thì để trống)
function printModeComparison() {
  const base = path.join(ROOT, 'evaluation', 'results', 't37c');
  const modes = ['rule', 'nlp', 'hybrid'];
  const data = Object.fromEntries(modes.map((m) => {
    const f = path.join(base, m, 'metrics.json');
    return [m, fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : null];
  }));
  const cell = (m, field, key) => {
    const d = data[m];
    if (!d) return '(chưa chạy)';
    const v = field === 'macro' ? d.macro : d.fields[field];
    if (!v || v.status) return 'không có nhãn';
    const p = (x) => (x === null || x === undefined ? 'không xác định' : pct(x));
    return key === 'counts' ? `${v.tp}/${v.fp}/${v.fn}` : `${p(v.precision)} / ${p(v.recall)} / ${p(v.f1)}`;
  };
  console.log('\n=== T37c: P / R / F1 (%) theo trường; TP/FP/FN ===');
  console.log(['Trường', ...modes].join(' | '));
  for (const field of [...FIELDS, 'macro']) {
    console.log([field, ...modes.map((m) => cell(m, field, 'prf') + (field === 'macro' ? '' : ` (${cell(m, field, 'counts')})`))].join(' | '));
  }
  console.log('\n=== T37c: số lỗi theo nhóm ===');
  console.log(['Nhóm lỗi', ...modes].join(' | '));
  for (const type of ERROR_TYPES) {
    console.log([type, ...modes.map((m) => (data[m] ? data[m].errorCounts[type] : '(chưa chạy)'))].join(' | '));
  }
}

// ===== Chạy =====
(async () => {
  const started = Date.now();
  const gt = JSON.parse(fs.readFileSync(path.join(__dirname, 'ground-truth.json'), 'utf8'));
  const gtTotals = validateGroundTruth(gt);
  const countsBefore = await countTables();

  const skillIndex = await loadSkillIndex();
  const skillRows = await prisma.skill.findMany({ select: { id: true, name: true } });
  // T37c: tên + alias của Skill, để tìm chuỗi của nhãn kỹ năng trong rawText khi phân loại lỗi
  const fieldInputs = [];
  const skillTermRows = args.fieldMetrics ? await prisma.skill.findMany({ select: { id: true, name: true, aliases: true } }) : [];
  const skillTerms = (label) => {
    const id = lookupSkillId(label, skillIndex);
    const row = skillTermRows.find((r) => r.id === id);
    return [label, ...(row ? [row.name, ...String(row.aliases || '').split(',').map((a) => a.trim())] : [])];
  };
  const skillNameById = new Map(skillRows.map((row) => [row.id, row.name]));

  // ----- CV: trích chữ + phân tích, dựng hồ sơ trong bộ nhớ như parseAndSave -----
  const cvResults = [];
  const profiles = new Map();
  // Các lần lớp kiểm đầu ra LLM can thiệp (T37b, hybrid.parser.js: checks), chỉ ghi vào run-info.json
  const llmChecks = [];
  const CHECK_TYPES = ['NGAY_RAC', 'NAM_UOC_LUONG', 'DANG_LAM', 'TRUNG', 'CAT'];
  for (const cv of gt.cvs) {
    const file = path.join(DATASET, 'cv', cv.file);
    const fileType = path.extname(file).slice(1).toUpperCase();
    const rawText = await extractText(file, fileType);
    currentSubject = `CV ${cv.id}`;
    const parsed = args.mode === 'nlp' ? await parseNlpOnly(rawText, skillIndex) : await parseCV(rawText, { mode: args.mode, skillIndex });
    for (const check of parsed.checks || []) {
      llmChecks.push({ cv: cv.id, type: check.type, message: check.message });
    }

    // Hybrid mà NLP lỗi: hệ thống thật trả 503 và KHÔNG lưu gì (cv.service.js: parseAndSave), nên hồ sơ coi như rỗng
    const nlpFailed = args.mode !== 'rule' && Boolean(parsed.errors && parsed.errors.nlp);
    if (nlpFailed) {
      console.error(`[run-eval] CV ${cv.id}: NLP lỗi (${parsed.errors.nlp}), hệ thống sẽ trả 503 và không lưu hồ sơ`);
      parsed.skills = [];
      parsed.experiences = [];
      parsed.educations = [];
      parsed.objective = null;
    }

    const skills = [];
    for (const skill of parsed.skills) {
      const { canonical } = normalizeSkillName(skill.rawName);
      const skillId = skill.skillId !== null && skill.skillId !== undefined ? skill.skillId : await resolveSkillId(canonical, skillIndex);
      skills.push({ rawName: skill.rawName, skillId, evidence: skill.evidence, source: skill.source, isConfirmed: false, canonical });
    }
    profiles.set(cv.id, { id: Number(cv.id), fullName: parsed.fullName, skills, experiences: parsed.experiences, educations: parsed.educations });
    const experienceDetails = gradeExperiences(reference.experiences[cv.id] || [], parsed.experiences);
    const educationDetails = gradeEducations(reference.educations[cv.id] || [], parsed.educations);

    const systemSkills = skills.map((s) => {
      const name = s.skillId ? skillNameById.get(s.skillId) : s.canonical;
      return { name, rawName: s.rawName, skillId: s.skillId, evidence: s.evidence, key: normalizeText(name), rawKey: normalizeText(s.rawName) };
    });
    const match = matchSkills(cv.skills, systemSkills, skillIndex);
    if (args.fieldMetrics) fieldInputs.push({ cv, rawText, parsed, systemSkills, match });
    const objective = parsed.objective ? parsed.objective.trim() : '';
    cvResults.push({
      id: cv.id,
      file: cv.file,
      textLength: rawText.length,
      skills: {
        label: cv.skills,
        system: systemSkills.map((s) => ({ name: s.name, rawName: s.rawName, skillId: s.skillId, evidence: s.evidence })),
        tp: match.tp,
        fp: match.fp,
        fn: match.fn,
        counts: { tp: match.tp.length, fp: match.fp.length, fn: match.fn.length },
        ...prf(match.tp.length, match.fp.length, match.fn.length),
        labelSkillNames: match.labelSkillNames.map((l) => ({ label: l.label, skill: l.skillId ? skillNameById.get(l.skillId) : null })),
      },
      experiences: { label: cv.experienceCount, system: parsed.experiences.length, details: experienceDetails },
      educations: { label: cv.educationCount, system: parsed.educations.length, details: educationDetails },
      nlpFailed,
      objective: {
        label: cv.hasObjective,
        labelHeading: cv.objectiveHeading,
        system: Boolean(objective),
        correct: Boolean(objective) === cv.hasObjective,
        ruleReason: findObjective(rawText).reason,
        length: objective.length,
        text: objective,
      },
      parserErrors: parsed.errors,
    });

    // Gặp 429 hoặc chạm giới hạn số lần gọi mạng: dừng ngay, lưu phần đã chạy, không gọi thêm
    if (network.quotaHit || network.capHit) {
      const done = cvResults.filter((item) => !item.nlpFailed).map((item) => item.id);
      const reason = network.quotaHit
        ? 'Gemini trả 429 (hết hạn mức)'
        : network.cacheMiss
          ? `--cache-only: không có cache cho ${cv.file} (${network.cacheMiss}), không gọi mạng`
          : `đã gọi mạng ${MAX_NETWORK_CALLS} lần (giới hạn của bộ đo)`;
      fs.mkdirSync(args.out, { recursive: true });
      fs.writeFileSync(
        path.join(args.out, 'partial.json'),
        `${JSON.stringify({ stoppedAt: `CV ${cv.id}`, reason, completedCvs: done, cvs: cvResults, network: { ...network, durationsMs: undefined } }, null, 2)}\n`,
        'utf8',
      );
      console.error(`\nDỪNG ở CV ${cv.id}: ${reason}. CV phân tích xong: ${done.join(', ') || 'không có'}. Kết quả dở: ${path.relative(ROOT, path.join(args.out, 'partial.json'))}`);
      if (!network.cacheMiss) console.error('Chạy tiếp hôm sau bằng đúng lệnh cũ: CV đã có cache sẽ đọc từ cache, chỉ CV còn thiếu mới gọi Gemini.');
      await prisma.$disconnect();
      process.exit(2);
    }
  }

  // ----- JD: tách + phân loại + chuẩn hóa như parseJobDescription -----
  const jdResults = [];
  const jdRequirements = new Map();
  for (const jd of gt.jds) {
    const content = fs.readFileSync(path.join(DATASET, 'jd', jd.file), 'utf8');
    const marker = content.match(JD_MARKER);
    const description = (marker ? content.slice(marker.index + marker[0].length) : content).trim();
    const extracted = extractRequirements(description, { skillIndex });
    currentSubject = `JD ${jd.id}`;
    const { types, unresolvedCount } = await classifyBatch(extracted);
    const sysReqs = [];
    extracted.forEach((item, i) => {
      for (const expanded of expandSkillName(item.candidateName, skillIndex)) {
        const normalizedName = expanded.canonical.slice(0, 255);
        if (!normalizedName) continue;
        sysReqs.push({
          id: sysReqs.length + 1,
          rawText: item.rawText,
          normalizedName,
          skillId: expanded.skillId,
          skillName: expanded.skillId ? skillNameById.get(expanded.skillId) : null,
          type: REQUIREMENT_TYPES.includes(types[i]) ? types[i] : 'OPTIONAL',
          minYears: item.minYears,
        });
      }
    });
    jdRequirements.set(jd.id, sysReqs);

    const labelReqs = [...jd.required.map((r) => ({ ...r, type: 'REQUIRED' })), ...jd.preferred.map((r) => ({ ...r, type: 'PREFERRED' }))];
    const { links, extra } = alignRequirements(labelReqs, sysReqs, skillIndex);
    const aligned = labelReqs.map((label, li) => {
      const sys = links[li] >= 0 ? sysReqs[links[li]] : null;
      return {
        label: label.name,
        labelType: label.type,
        labelYears: label.years || null,
        system: sys ? sys.normalizedName : null,
        systemType: sys ? sys.type : null,
        systemYears: sys ? sys.minYears : null,
        systemSkill: sys ? sys.skillName : null,
        typeCorrect: sys ? sys.type === label.type : false,
        yearsCorrect: sys ? (sys.minYears || null) === (label.years || null) : false,
      };
    });
    const matched = aligned.filter((a) => a.system !== null);
    const checks = {};
    if (jd.id === '01') {
      const fromLine = sysReqs.filter((r) => /HTML, CSS, JavaScript/.test(r.rawText));
      checks.htmlCssJs = { names: fromLine.map((r) => r.normalizedName), pass: fromLine.length === 3 && ['HTML', 'CSS', 'JavaScript'].every((n) => fromLine.some((r) => r.normalizedName === n)) };
    }
    if (jd.id === '04') {
      const cicd = sysReqs.filter((r) => /ci\/cd/i.test(r.rawText) || /^(CI|CD|CI\/CD)$/i.test(r.normalizedName));
      checks.cicd = { names: cicd.map((r) => r.normalizedName), pass: sysReqs.filter((r) => r.normalizedName === 'CI/CD').length === 1 && !sysReqs.some((r) => /^(CI|CD)$/i.test(r.normalizedName)) };
    }
    jdResults.push({
      id: jd.id,
      file: jd.file,
      label: { total: labelReqs.length, required: jd.required.length, preferred: jd.preferred.length },
      system: {
        total: sysReqs.length,
        required: sysReqs.filter((r) => r.type === 'REQUIRED').length,
        preferred: sysReqs.filter((r) => r.type === 'PREFERRED').length,
        optional: sysReqs.filter((r) => r.type === 'OPTIONAL').length,
        withSkill: sysReqs.filter((r) => r.skillId).length,
        unresolvedCount,
      },
      matched: matched.length,
      missing: aligned.filter((a) => a.system === null).map((a) => a.label),
      extra: extra.map((si) => ({ name: sysReqs[si].normalizedName, type: sysReqs[si].type, rawText: sysReqs[si].rawText })),
      typeCorrect: matched.filter((a) => a.typeCorrect).length,
      yearsCorrect: aligned.filter((a) => a.labelYears && a.yearsCorrect).length,
      yearsLabeled: aligned.filter((a) => a.labelYears).length,
      aligned,
      requirements: sysReqs,
      checks,
    });
  }

  // ----- Đối chiếu một cặp: chạy resolveEvidence của matcher cho mọi yêu cầu hệ thống tách được -----
  function runPair(jdId, cvId) {
    const reqs = jdRequirements.get(jdId);
    const profile = profiles.get(cvId);
    const matrix = reqs.map((req) => {
      const { matchType, evidence } = resolveEvidence(req, profile, skillIndex);
      return { requirement: req, type: req.type, status: toStatus(matchType), evidence };
    });
    return { matrix, ...calculateCoverage(matrix) };
  }

  // ----- B5: 10 cặp có nhãn -----
  const confusion = {};
  for (const e of STATUSES) {
    confusion[e] = {};
    for (const s of [...STATUSES, 'MISSING']) confusion[e][s] = 0;
  }
  const pairResults = [];
  for (const pair of gt.pairs) {
    const result = runPair(pair.jd, pair.cv);
    const sysReqs = jdRequirements.get(pair.jd);
    const { links } = alignRequirements(pair.requirements, sysReqs, skillIndex);
    const rows = pair.requirements.map((label, li) => {
      const cell = links[li] >= 0 ? result.matrix[links[li]] : null;
      const status = cell ? cell.status : 'MISSING';
      confusion[label.expected][status] += 1;
      return {
        label: label.name,
        labelText: label.labelText,
        years: label.years || null,
        expected: label.expected,
        system: status,
        correct: status === label.expected,
        systemRequirement: cell ? cell.requirement.normalizedName : null,
        systemRawText: cell ? cell.requirement.rawText : null,
        evidence: cell && cell.evidence ? cell.evidence.text || null : null,
        evidenceSource: cell && cell.evidence ? cell.evidence.source || null : null,
        note: label.note || null,
      };
    });
    const [num, den] = pair.expectedCoverage.split('/').map(Number);
    const labeledSupported = rows.filter((r) => r.system === 'SUPPORTED').length;
    pairResults.push({
      jd: pair.jd,
      cv: pair.cv,
      expected: { supported: num, total: den, percent: round((num / den) * 100, 1) },
      system: { supported: result.supported, uncertain: result.uncertain, notFound: result.notFound, total: result.total, coverage: result.coverage },
      onLabeled: { supported: labeledSupported, total: den, percent: round((labeledSupported / den) * 100, 1) },
      correct: rows.filter((r) => r.correct).length,
      rows,
      extraRequirements: result.matrix.filter((_, i) => !links.includes(i)).map((cell) => ({ name: cell.requirement.normalizedName, status: cell.status })),
    });
  }

  // ----- B6: ma trận 8 JD x 10 CV -----
  const matrix = {};
  for (const jd of gt.jds) {
    matrix[jd.id] = {};
    for (const cv of gt.cvs) {
      const r = runPair(jd.id, cv.id);
      matrix[jd.id][cv.id] = { supported: r.supported, uncertain: r.uncertain, total: r.total, coverage: r.coverage };
    }
  }
  const diagonal = gt.jds.map((jd) => {
    const own = gt.expectedMatrix.matchingCv[jd.id];
    const row = matrix[jd.id];
    const others = Object.entries(row).filter(([cvId]) => cvId !== own).map(([, cell]) => cell.coverage);
    return {
      jd: jd.id,
      cv: own,
      coverage: row[own].coverage,
      maxOther: Math.max(...others),
      meanOther: round(others.reduce((a, b) => a + b, 0) / others.length, 1),
      isStrictMax: others.every((value) => row[own].coverage > value),
    };
  });

  // ----- Tổng hợp -----
  const sumOf = (key) => cvResults.reduce((acc, cv) => acc + cv.skills.counts[key], 0);
  const micro = { tp: sumOf('tp'), fp: sumOf('fp'), fn: sumOf('fn') };
  const totalLabeledReqs = pairResults.reduce((acc, p) => acc + p.rows.length, 0);
  const correctReqs = pairResults.reduce((acc, p) => acc + p.correct, 0);
  const matchedJdReqs = jdResults.reduce((acc, jd) => acc + jd.matched, 0);
  const summary = {
    mode: args.mode,
    skills: {
      micro: { ...micro, ...prf(micro.tp, micro.fp, micro.fn) },
      macro: {
        precision: mean(cvResults.map((cv) => cv.skills.precision)),
        recall: mean(cvResults.map((cv) => cv.skills.recall)),
        f1: mean(cvResults.map((cv) => cv.skills.f1)),
      },
      systemTotal: micro.tp + micro.fp,
      labelTotal: gtTotals.skills,
    },
    experiences: (() => {
      const rows = cvResults.flatMap((cv) => cv.experiences.details.filter((d) => !d.extra));
      const count = (key) => rows.filter((d) => d[key]).length;
      return {
        label: gtTotals.experiences,
        system: cvResults.reduce((acc, cv) => acc + cv.experiences.system, 0),
        found: count('found'),
        positionOk: count('positionOk'),
        companyOk: count('companyOk'),
        startOk: count('startOk'),
        endOk: count('endOk'),
        allFieldsOk: rows.filter((d) => d.positionOk && d.companyOk && d.startOk && d.endOk).length,
        currentTotal: rows.filter((d) => d.isCurrent).length,
        currentOk: rows.filter((d) => d.isCurrent && d.endOk).length,
        extra: cvResults.reduce((acc, cv) => acc + cv.experiences.details.filter((d) => d.extra).length, 0),
      };
    })(),
    educations: (() => {
      const rows = cvResults.flatMap((cv) => cv.educations.details.filter((d) => !d.extra));
      return {
        label: gtTotals.educations,
        system: cvResults.reduce((acc, cv) => acc + cv.educations.system, 0),
        found: rows.filter((d) => d.found).length,
        schoolOk: rows.filter((d) => d.schoolOk).length,
        majorOk: rows.filter((d) => d.majorOk).length,
        extra: cvResults.reduce((acc, cv) => acc + cv.educations.details.filter((d) => d.extra).length, 0),
      };
    })(),
    nlpFailedCvs: cvResults.filter((cv) => cv.nlpFailed).map((cv) => cv.id),
    objective: {
      correct: cvResults.filter((cv) => cv.objective.correct).length,
      total: cvResults.length,
      found: cvResults.filter((cv) => cv.objective.system).length,
      labelHas: gtTotals.cvsWithObjective,
    },
    jd: {
      labelTotal: gtTotals.jdRequirements,
      systemTotal: jdResults.reduce((acc, jd) => acc + jd.system.total, 0),
      matched: matchedJdReqs,
      missing: jdResults.reduce((acc, jd) => acc + jd.missing.length, 0),
      extra: jdResults.reduce((acc, jd) => acc + jd.extra.length, 0),
      typeCorrect: jdResults.reduce((acc, jd) => acc + jd.typeCorrect, 0),
      typeAccuracyOnMatched: round(ratio(jdResults.reduce((acc, jd) => acc + jd.typeCorrect, 0), matchedJdReqs)),
      withSkill: jdResults.reduce((acc, jd) => acc + jd.system.withSkill, 0),
      unresolved: jdResults.reduce((acc, jd) => acc + jd.system.unresolvedCount, 0),
      yearsCorrect: jdResults.reduce((acc, jd) => acc + jd.yearsCorrect, 0),
      checks: Object.assign({}, ...jdResults.map((jd) => jd.checks)),
    },
    pairs: {
      correct: correctReqs,
      total: totalLabeledReqs,
      accuracy: round(ratio(correctReqs, totalLabeledReqs)),
      confusion,
      coverageExactMatches: pairResults.filter((p) => p.onLabeled.supported === p.expected.supported).length,
      // C4 (T37): yêu cầu có số năm. React tối thiểu 1 năm (JD 01 x CV 01) nhãn Chưa chắc chắn, kiểm riêng
      years: (() => {
        const rows = pairResults.flatMap((p) => p.rows.map((r) => ({ ...r, jd: p.jd, cv: p.cv }))).filter((r) => r.years);
        const supportedRows = rows.filter((r) => r.expected === 'SUPPORTED');
        const react = rows.find((r) => r.jd === '01' && r.cv === '01');
        return {
          labeledSupported: supportedRows.length,
          correctOnSupported: supportedRows.filter((r) => r.correct).length,
          react0101: react ? { expected: react.expected, system: react.system, evidence: react.evidence } : null,
          all: rows.map((r) => ({ jd: r.jd, cv: r.cv, label: r.label, years: r.years, expected: r.expected, system: r.system, evidence: r.evidence })),
        };
      })(),
    },
    matrix: {
      diagonalStrictMaxRows: diagonal.filter((d) => d.isStrictMax).length,
      meanDiagonal: round(diagonal.reduce((a, d) => a + d.coverage, 0) / diagonal.length, 1),
      meanOffDiagonal: round(diagonal.reduce((a, d) => a + d.meanOther, 0) / diagonal.length, 1),
    },
  };

  // ----- T37c: chỉ ghi metrics.json, errors.json, run-info.json -----
  if (args.fieldMetrics) {
    const fm = computeFieldMetrics(fieldInputs, skillTerms, args.mode === 'nlp' ? NLP_OUT_OF_SCOPE : []);
    const countsAfterFm = await countTables();
    const dbUnchangedFm = COUNTED_TABLES.every((t) => countsBefore[t] === countsAfterFm[t]);
    const note = args.mode === 'nlp' ? NLP_MODE_NOTE : null;
    const labelSources = {
      email: 'ground-truth.json cvs[].email (T37c, chủ dự án duyệt)',
      phone: 'ground-truth.json cvs[].phone (T37c, chủ dự án duyệt)',
      skills: 'ground-truth.json cvs[].skills',
      experiences: gt.cvs.some((c) => Array.isArray(c.experiences)) ? 'ground-truth.json cvs[].experiences' : 'không có nhãn',
      educations: gt.cvs.some((c) => Array.isArray(c.educations)) ? 'ground-truth.json cvs[].educations' : 'không có nhãn',
    };
    fs.mkdirSync(args.out, { recursive: true });
    fs.writeFileSync(
      path.join(args.out, 'metrics.json'),
      `${JSON.stringify({ mode: args.mode, note, labelSources, fields: fm.fields, macro: fm.macro, errorCounts: fm.errorCounts, errorCountsByField: fm.errorCountsByField, perCv: fm.perCv }, null, 2)}\n`,
      'utf8',
    );
    writeJsonLines(path.join(args.out, 'errors.json'), fm.errors);
    fs.writeFileSync(
      path.join(args.out, 'run-info.json'),
      `${JSON.stringify({
        mode: args.mode,
        note,
        database: dbName,
        // O1: provider, model, mức suy luận theo llm-client (đọc LLM_PROVIDER của .env.test)
        ...llmRunInfo(),
        cacheOnly: args.cacheOnly,
        ranAt: new Date().toISOString(),
        durationMs: Date.now() - started,
        node: process.version,
        network: { realCalls: args.mode === 'rule' ? 0 : network.calls, blocked: network.blocked, cacheHits: network.cacheHits, cacheWrites: network.cacheWrites, statuses: network.statuses },
        dbUnchanged: dbUnchangedFm,
        llmOutputChecks: {
          total: llmChecks.length,
          byType: Object.fromEntries(CHECK_TYPES.map((type) => [type, llmChecks.filter((c) => c.type === type).length])),
        },
      }, null, 2)}\n`,
      'utf8',
    );
    console.log(`\n=== T37c (${args.mode}) -> ${path.relative(ROOT, args.out)} ===`);
    console.log(`Gọi mạng thật: ${args.mode === 'rule' ? 0 : network.calls}; đọc cache: ${network.cacheHits}; DB không đổi: ${dbUnchangedFm ? 'đúng' : 'SAI'}`);
    printModeComparison();
    await prisma.$disconnect();
    return;
  }

  // ----- Ghi file -----
  fs.mkdirSync(args.out, { recursive: true });
  writeCsv(
    path.join(args.out, 'skills.csv'),
    ['CV', 'File', 'Nhãn', 'Hệ thống', 'TP', 'FP', 'FN', 'Precision', 'Recall', 'F1', 'Thừa (FP)', 'Thiếu (FN)', 'Kinh nghiệm nhãn', 'Kinh nghiệm hệ thống', 'Học vấn nhãn', 'Học vấn hệ thống', 'Mục tiêu nhãn', 'Mục tiêu hệ thống', 'Mục tiêu đúng'],
    cvResults.map((cv) => [
      cv.id, cv.file, cv.skills.label.length, cv.skills.system.length, cv.skills.counts.tp, cv.skills.counts.fp, cv.skills.counts.fn,
      cv.skills.precision, cv.skills.recall, cv.skills.f1, cv.skills.fp, cv.skills.fn,
      cv.experiences.label, cv.experiences.system, cv.educations.label, cv.educations.system,
      cv.objective.label ? 'Có' : 'Không', cv.objective.system ? 'Có' : 'Không', cv.objective.correct ? 'Đúng' : 'Sai',
    ]),
  );
  writeCsv(
    path.join(args.out, 'requirements.csv'),
    ['JD', 'File', 'Nhãn tổng', 'Nhãn bắt buộc', 'Nhãn ưu tiên', 'Hệ thống tổng', 'Hệ thống bắt buộc', 'Hệ thống ưu tiên', 'Hệ thống không bắt buộc', 'Ghép được với nhãn', 'Thiếu so với nhãn', 'Thừa so với nhãn', 'Phân loại đúng (trên số ghép được)', 'Gắn được Skill', 'Rule không phân loại được', 'Số năm đúng', 'Yêu cầu thiếu', 'Yêu cầu thừa'],
    jdResults.map((jd) => [
      jd.id, jd.file, jd.label.total, jd.label.required, jd.label.preferred, jd.system.total, jd.system.required, jd.system.preferred, jd.system.optional,
      jd.matched, jd.missing.length, jd.extra.length, `${jd.typeCorrect}/${jd.matched}`, `${jd.system.withSkill}/${jd.system.total}`, jd.system.unresolvedCount,
      `${jd.yearsCorrect}/${jd.yearsLabeled}`, jd.missing, jd.extra.map((e) => e.name),
    ]),
  );
  writeCsv(
    path.join(args.out, 'pairs.csv'),
    ['JD', 'CV', 'Yêu cầu (nhãn)', 'Dòng trong bảng nhãn', 'Số năm', 'Nhãn đúng', 'Hệ thống trả về', 'Khớp', 'Yêu cầu hệ thống ghép được', 'Câu gốc trong JD', 'Nguồn bằng chứng', 'Bằng chứng', 'Ghi chú của nhãn'],
    pairResults.flatMap((p) =>
      p.rows.map((r) => [p.jd, p.cv, r.label, r.labelText, r.years, r.expected, r.system, r.correct ? 'Đúng' : 'Sai', r.systemRequirement, r.systemRawText, r.evidenceSource, r.evidence, r.note]),
    ),
  );
  writeCsv(
    path.join(args.out, 'matrix.csv'),
    ['JD \\ CV', ...gt.cvs.map((cv) => `CV ${cv.id}`)],
    gt.jds.map((jd) => [`JD ${jd.id}`, ...gt.cvs.map((cv) => {
      const c = matrix[jd.id][cv.id];
      return `${c.supported}/${c.total} (${c.coverage}%)`;
    })]),
  );
  const yn = (value) => (value ? 'Đúng' : 'Sai');
  writeCsv(
    path.join(args.out, 'experiences.csv'),
    ['CV', 'Chức danh (tham chiếu)', 'Công ty (tham chiếu)', 'Ngày trong CV', 'Bắt đầu (tham chiếu)', 'Kết thúc (tham chiếu)', 'Hệ thống: chức danh', 'Hệ thống: công ty', 'Hệ thống: bắt đầu', 'Hệ thống: kết thúc', 'Nguồn ngày', 'Bóc được', 'Chức danh', 'Công ty', 'Bắt đầu', 'Kết thúc', 'Ghi chú'],
    cvResults.flatMap((cv) =>
      cv.experiences.details.map((d) =>
        d.extra
          ? [cv.id, '', '', '', '', '', d.system.position, d.system.companyName, d.system.start, d.system.end, '', '', '', '', '', '', 'Mục thừa (không có trong tham chiếu)']
          : [cv.id, d.ref.position, d.ref.company, d.ref.text, d.ref.start, d.ref.end === null ? 'nay' : d.ref.end,
              d.system ? d.system.position : '', d.system ? d.system.companyName : '', d.system ? d.system.start : '',
              d.system ? (d.system.end === null ? 'nay (null)' : d.system.end) : '', d.system ? d.system.dateSource : '',
              d.found ? 'Có' : 'Không', d.found ? yn(d.positionOk) : '', d.found ? yn(d.companyOk) : '', d.found ? yn(d.startOk) : '', d.found ? yn(d.endOk) : '', ''],
      ),
    ),
  );
  writeCsv(
    path.join(args.out, 'educations.csv'),
    ['CV', 'Trường (tham chiếu)', 'Ngành (tham chiếu)', 'Hệ thống: trường', 'Hệ thống: ngành', 'Hệ thống: bằng', 'Bóc được', 'Trường', 'Ngành', 'Ghi chú'],
    cvResults.flatMap((cv) =>
      cv.educations.details.map((d) =>
        d.extra
          ? [cv.id, '', '', d.system.school, d.system.major, '', '', '', '', 'Mục thừa']
          : [cv.id, d.ref.school, d.ref.major, d.system ? d.system.school : '', d.system ? d.system.major : '', d.system ? d.system.degree : '',
              d.found ? 'Có' : 'Không', d.found ? yn(d.schoolOk) : '', d.found ? yn(d.majorOk) : '', ''],
      ),
    ),
  );
  const raw = { summary, cvs: cvResults, jds: jdResults, pairs: pairResults, matrix, diagonal, expectedMatrix: gt.expectedMatrix };
  fs.writeFileSync(path.join(args.out, 'raw.json'), `${JSON.stringify(raw, null, 2)}\n`, 'utf8');

  const countsAfter = await countTables();
  const dbUnchanged = COUNTED_TABLES.every((t) => countsBefore[t] === countsAfter[t]);
  const durationMs = Date.now() - started;
  fs.writeFileSync(
    path.join(args.out, 'run-info.json'),
    `${JSON.stringify({
      mode: args.mode,
      database: dbName,
      // O1: provider, model, mức suy luận theo llm-client (đọc LLM_PROVIDER của .env.test)
        ...llmRunInfo(),
      refreshCache: args.refreshCache,
      ranAt: new Date().toISOString(),
      durationMs,
      node: process.version,
      network: { ...network, avgCallMs: network.durationsMs.length ? Math.round(network.durationsMs.reduce((a, b) => a + b, 0) / network.durationsMs.length) : null },
      dbCountsBefore: countsBefore,
      dbCountsAfter: countsAfter,
      dbUnchanged,
      llmOutputChecks: {
        total: llmChecks.length,
        byType: Object.fromEntries(CHECK_TYPES.map((type) => [type, llmChecks.filter((c) => c.type === type).length])),
        byCv: llmChecks.reduce((acc, c) => {
          acc[c.cv] = acc[c.cv] || {};
          acc[c.cv][c.type] = (acc[c.cv][c.type] || 0) + 1;
          return acc;
        }, {}),
        items: llmChecks,
      },
    }, null, 2)}\n`,
    'utf8',
  );
  await prisma.$disconnect();

  // ----- In tóm tắt -----
  const s = summary;
  console.log(`\n=== KẾT QUẢ (${args.mode}) -> ${path.relative(ROOT, args.out)} ===`);
  console.log(`Kiểm đầu ra LLM: ${llmChecks.length} lần can thiệp; ${CHECK_TYPES.map((type) => `${type} ${llmChecks.filter((c) => c.type === type).length}`).join(', ')}`);
  console.log(`B1 Kỹ năng: micro P=${pct(s.skills.micro.precision)}% R=${pct(s.skills.micro.recall)}% F1=${pct(s.skills.micro.f1)}% (TP ${micro.tp}, FP ${micro.fp}, FN ${micro.fn}); macro P=${pct(s.skills.macro.precision)}% R=${pct(s.skills.macro.recall)}% F1=${pct(s.skills.macro.f1)}%`);
  console.log(`B2 Kinh nghiệm ${s.experiences.system}/${s.experiences.label} (khớp tham chiếu ${s.experiences.found}, chức danh đúng ${s.experiences.positionOk}, công ty ${s.experiences.companyOk}, bắt đầu ${s.experiences.startOk}, kết thúc ${s.experiences.endOk}, "nay" ${s.experiences.currentOk}/${s.experiences.currentTotal}, thừa ${s.experiences.extra}); học vấn ${s.educations.system}/${s.educations.label} (trường đúng ${s.educations.schoolOk}, ngành ${s.educations.majorOk})`);
  console.log(`C4 Yêu cầu có số năm (nhãn Có bằng chứng): đúng ${s.pairs.years.correctOnSupported}/${s.pairs.years.labeledSupported}; React JD 01 x CV 01: nhãn ${s.pairs.years.react0101 && s.pairs.years.react0101.expected}, hệ thống ${s.pairs.years.react0101 && s.pairs.years.react0101.system}`);
  console.log(`B3 Mục tiêu đúng ${s.objective.correct}/${s.objective.total} (lấy được ${s.objective.found}, nhãn có ${s.objective.labelHas})`);
  console.log(`B4 Yêu cầu: hệ thống ${s.jd.systemTotal}, nhãn ${s.jd.labelTotal}, ghép được ${s.jd.matched}, thiếu ${s.jd.missing}, thừa ${s.jd.extra}; phân loại đúng ${s.jd.typeCorrect}/${s.jd.matched}; gắn Skill ${s.jd.withSkill}/${s.jd.systemTotal}; HTML/CSS/JS=${JSON.stringify(s.jd.checks.htmlCssJs)} CI/CD=${JSON.stringify(s.jd.checks.cicd)}`);
  console.log(`B5 Đối chiếu: đúng ${s.pairs.correct}/${s.pairs.total} (${pct(s.pairs.accuracy)}%)`);
  for (const e of STATUSES) console.log(`   nhãn ${e.padEnd(9)} -> ${[...STATUSES, 'MISSING'].map((x) => `${x} ${confusion[e][x]}`).join(', ')}`);
  console.log(`B6 Ma trận: đường chéo cao nhất hàng ${s.matrix.diagonalStrictMaxRows}/8; TB đường chéo ${s.matrix.meanDiagonal}%, TB ô khác ${s.matrix.meanOffDiagonal}%`);
  console.log(`Gọi mạng thật: ${network.calls} (chặn ${network.blocked}); đọc cache: ${network.cacheHits}; ghi cache: ${network.cacheWrites}; token: ${JSON.stringify(network.tokens)}; NLP lỗi: ${s.nlpFailedCvs.join(', ') || 'không'}`);
  console.log(`DB không đổi: ${dbUnchanged ? 'đúng' : 'SAI'}; thời gian ${durationMs} ms`);
  if (!dbUnchanged) process.exitCode = 1;
})().catch(async (err) => {
  console.error(err);
  await prisma.$disconnect().catch(() => {});
  process.exit(1);
});
