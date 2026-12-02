// O1-thử: lần gọi Gemini THẬT đầu tiên qua OpenRouter với 1 CV mẫu ẩn danh (bộ v1), so với kết quả Gemini gọi thẳng
// (cache bộ đo 23/11, KHÔNG gọi Google) và với nhãn (evaluation/ground-truth.json).
//
// Chạy (từ thư mục gốc repo), CHỈ khi chủ dự án cho phép (tốn credit):
//   node evaluation/o1-thu-nghiem.js --allow-llm                 mặc định CV 01
//   node evaluation/o1-thu-nghiem.js --allow-llm --cv=07
//
// Biến môi trường:
// - Phần chung (DATABASE_URL của DB test...) nạp từ backend/.env.test (chỉ ĐỌC bảng Skill để chuẩn hóa tên kỹ năng khi so
//   với nhãn, như run-eval.js; không ghi DB).
// - OPENROUTER_API_KEY, OPENROUTER_MODEL: lấy từ backend/.env.test nếu có key, không thì từ backend/.env (chỉ hai biến
//   này, đọc bằng util.parseEnv, KHÔNG in giá trị). LLM_PROVIDER=openrouter chỉ đặt trong tiến trình này.
// Nguyên tắc:
// - Dựng prompt Y NHƯ hệ thống (hybrid.parser.parseCV: parseByNlp(văn bản CV, các phần rule tách)) và gọi đúng hàm của hệ
//   thống (nlp.parser.parseByNlp -> llm-client.callOpenRouter), nên request gửi Google trùng request đã lưu ở
//   evaluation/cache/ (đọc lại, 0 lần gọi Google).
// - Chặn cứng TỐI ĐA 2 lần gọi mạng (chỉ openrouter.ai). Gặp phản hồi HTTP lỗi (400, 402, 403, 429, 503...) thì KHÔNG
//   gọi thêm lần nào (kể cả khi llm-retry muốn thử lại 5xx); chỉ lỗi mạng / quá thời gian mới được lần thứ 2.
// - Kết quả ghi vào evaluation/results/o1-thu-nghiem/ (thư mục đã có thì dừng, không ghi đè):
//   json-openrouter.json, so-sanh-cache-23-11.md, run-info.json. Phản hồi OpenRouter (không có key) cũng ghi thêm vào
//   evaluation/cache/ theo khóa của run-eval.js (không đè file có sẵn) để bộ đo đọc lại được.
// - --no-cache-write: không ghi vào evaluation/cache/ (chạy thử với fetch giả).
'use strict';

const fs = require('fs');
const path = require('path');
const util = require('util');
const crypto = require('crypto');

const ROOT = path.resolve(__dirname, '..');
const BACKEND = path.join(ROOT, 'backend');
const CACHE_DIR = path.join(__dirname, 'cache');
const TEST_DB_NAME = 'cv_matching_test';
const MAX_NETWORK_CALLS = 2;
// Số liệu Gemini gọi thẳng 23/11, trung bình 10 CV (đọc từ evaluation/cache/, báo cáo O1)
const AVG_23_11 = { prompt: 1079, output: 478, thoughts: 1760 };

// ----- Tham số -----
const argv = process.argv.slice(2);
const allow = argv.includes('--allow-llm') || argv.includes('--allow-gemini');
const cvArg = (argv.find((a) => a.startsWith('--cv=')) || '--cv=01').slice(5).padStart(2, '0');
const outArg = argv.find((a) => a.startsWith('--out='));
const writeCache = !argv.includes('--no-cache-write');
const OUT = path.resolve(ROOT, outArg ? outArg.slice(6) : path.join('evaluation', 'results', 'o1-thu-nghiem'));
const stop = (message) => {
  console.error(`DỪNG: ${message}`);
  process.exit(1);
};
if (!allow) stop('lần chạy này gọi OpenRouter thật (tốn credit). Thêm --allow-llm khi chủ dự án đã cho phép.');
if (fs.existsSync(OUT) && fs.readdirSync(OUT).length > 0) stop(`${path.relative(ROOT, OUT)} đã có kết quả, không ghi đè.`);

// ----- Môi trường -----
process.loadEnvFile(path.join(BACKEND, '.env.test'));
const dbName = decodeURIComponent(new URL(process.env.DATABASE_URL).pathname.replace(/^\//, ''));
if (dbName !== TEST_DB_NAME) stop(`DATABASE_URL trỏ tới "${dbName}", chỉ được chạy với ${TEST_DB_NAME}.`);
let keySource = 'môi trường / .env.test';
if (!(process.env.OPENROUTER_API_KEY || '').trim()) {
  const real = util.parseEnv(fs.readFileSync(path.join(BACKEND, '.env'), 'utf8'));
  if ((real.OPENROUTER_API_KEY || '').trim()) {
    process.env.OPENROUTER_API_KEY = real.OPENROUTER_API_KEY.trim();
    if (real.OPENROUTER_MODEL && !process.env.OPENROUTER_MODEL) process.env.OPENROUTER_MODEL = real.OPENROUTER_MODEL;
    keySource = 'backend/.env (chỉ OPENROUTER_API_KEY, OPENROUTER_MODEL)';
  }
}
if (!(process.env.OPENROUTER_API_KEY || '').trim()) stop('không có OPENROUTER_API_KEY ở backend/.env.test lẫn backend/.env.');
process.env.LLM_PROVIDER = 'openrouter';
process.env.NLP_MODE = 'hybrid';

const dataset = path.join(__dirname, 'dataset', 'cv');
const cvFile = fs.readdirSync(dataset).find((name) => name.startsWith(`CV_${cvArg}_`));
if (!cvFile) stop(`không có CV ${cvArg} trong evaluation/dataset/cv/.`);
const label = JSON.parse(fs.readFileSync(path.join(__dirname, 'ground-truth.json'), 'utf8')).cvs.find((c) => c.file === cvFile);
if (!label) stop(`ground-truth.json không có nhãn cho ${cvFile}.`);

// ----- Lớp bọc fetch -----
const sha256 = (text) => crypto.createHash('sha256').update(text).digest('hex');
const realFetch = globalThis.fetch;
let phase = 'google';
const net = { calls: [], blocked: 0, stopAfterHttpError: false, cacheFile: null };
const googleCache = { file: null, calledAt: null, raw: null };
let lastOpenRouterRaw = null;

// Che key nếu lỡ nằm trong thông báo lỗi
const mask = (text) => String(text || '').split(process.env.OPENROUTER_API_KEY).join('<đã che key>');

globalThis.fetch = async (url, init = {}) => {
  const href = String(url);
  const body = typeof init.body === 'string' ? init.body : '';
  if (phase === 'google') {
    // Gọi thẳng Google: CHỈ đọc cache 23/11 (cùng công thức khóa với run-eval.js), không bao giờ gọi mạng
    if (!/generativelanguage\.googleapis\.com/.test(href)) throw new Error('o1: pha Google chỉ được đọc cache Google');
    const model = (href.match(/models\/([^:/?]+)/) || [])[1] || 'unknown';
    const parsedBody = JSON.parse(body);
    const promptVersion = sha256(JSON.stringify([parsedBody.systemInstruction || null, parsedBody.generationConfig || null])).slice(0, 12);
    const file = path.join(CACHE_DIR, `${sha256(JSON.stringify({ body, model, promptVersion }))}.json`);
    if (!fs.existsSync(file)) throw new Error('o1: không có cache Google cho CV này');
    const cached = JSON.parse(fs.readFileSync(file, 'utf8'));
    googleCache.file = path.relative(ROOT, file);
    googleCache.calledAt = cached.calledAt;
    googleCache.raw = cached.response;
    return new Response(cached.response, { status: cached.httpStatus, headers: { 'content-type': 'application/json' } });
  }
  if (!/^https:\/\/openrouter\.ai\//.test(href)) {
    net.blocked += 1;
    throw new Error(`o1: chặn ${new URL(href).host}`);
  }
  if (net.stopAfterHttpError) {
    net.blocked += 1;
    throw Object.assign(new Error('o1: đã nhận phản hồi lỗi, dừng, không gọi thêm'), { noRetry: true });
  }
  if (net.calls.length >= MAX_NETWORK_CALLS) {
    net.blocked += 1;
    throw Object.assign(new Error(`o1: đã gọi mạng ${MAX_NETWORK_CALLS} lần, chặn cứng`), { noRetry: true });
  }
  const call = { at: new Date().toISOString(), httpStatus: null, durationMs: null, error: null };
  net.calls.push(call);
  const started = Date.now();
  let res;
  let text;
  try {
    res = await realFetch(url, init);
    text = await res.text();
  } catch (err) {
    call.durationMs = Date.now() - started;
    call.error = mask(`${err.name}: ${err.message}`);
    console.log(`[o1] Gọi OpenRouter thật lần ${net.calls.length}: lỗi mạng (${call.error}), ${call.durationMs} ms`);
    throw err;
  }
  call.durationMs = Date.now() - started;
  call.httpStatus = res.status;
  lastOpenRouterRaw = text;
  console.log(`[o1] Gọi OpenRouter thật lần ${net.calls.length}: HTTP ${res.status}, ${call.durationMs} ms`);
  if (res.status !== 200) {
    net.stopAfterHttpError = true;
    call.error = mask(text).slice(0, 1000);
  }
  if (writeCache && res.status === 200) {
    // Cùng công thức khóa OpenRouter của run-eval.js (O1); không đè file đã có
    const parsedBody = JSON.parse(body);
    const reasoning = parsedBody.reasoning || null;
    const system = (parsedBody.messages || []).find((m) => m.role === 'system') || null;
    const config = {
      temperature: parsedBody.temperature,
      max_tokens: parsedBody.max_tokens,
      reasoning,
      service_tier: parsedBody.service_tier,
      provider: parsedBody.provider,
    };
    const promptVersion = sha256(JSON.stringify([system, parsedBody.response_format || null, config])).slice(0, 12);
    const model = parsedBody.model;
    const key = sha256(JSON.stringify({ provider: 'openrouter', body, model, reasoning, promptVersion }));
    const file = path.join(CACHE_DIR, `${key}.json`);
    if (!fs.existsSync(file)) {
      fs.writeFileSync(
        file,
        `${JSON.stringify({ key, subject: `CV ${cvArg}`, calledAt: call.at, provider: 'openrouter', model, reasoning, promptVersion, httpStatus: res.status, durationMs: call.durationMs, response: text }, null, 2)}\n`,
        'utf8',
      );
      net.cacheFile = path.relative(ROOT, file);
    }
  }
  return new Response(text, { status: res.status, headers: { 'content-type': 'application/json' } });
};

// ----- So sánh -----
const norm = (value) =>
  String(value || '')
    .normalize('NFC')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
const cell = (value) => (value === null || value === undefined || value === '' ? '—' : String(value).replace(/\|/g, '/').replace(/\n/g, ' '));
const has = (list, value) => list.some((item) => norm(item) === norm(value));

// Tên kỹ năng sau chuẩn hóa của hệ thống (expandSkillName, như hybrid.parser / run-eval nlp)
function canonicalSkills(skills, expandSkillName, skillIndex) {
  const names = [];
  for (const skill of skills || []) {
    for (const item of expandSkillName(String(skill.rawName || '').trim(), skillIndex)) {
      if (!has(names, item.name)) names.push(item.name);
    }
  }
  return names;
}

(async () => {
  const backend = (p) => require(path.join(BACKEND, 'src', p));
  const env = backend('config/env');
  const prisma = backend('config/prisma');
  const { extractText } = backend('modules/ai/text-extraction');
  const { parseByRule } = backend('modules/ai/cv-parser/rule.parser');
  const { parseByNlp } = backend('modules/ai/cv-parser/nlp.parser');
  const { loadSkillIndex, expandSkillName } = backend('modules/ai/normalization/normalizer');
  const llmClient = backend('modules/ai/llm-client');

  const skillIndex = await loadSkillIndex();
  const file = path.join(dataset, cvFile);
  const rawText = await extractText(file, path.extname(file).slice(1).toUpperCase());
  let sections = null;
  try {
    sections = parseByRule(rawText).sections;
  } catch {
    sections = null;
  }

  // 1. Gọi thẳng Google: đọc cache 23/11 (dừng TRƯỚC khi tốn credit nếu không có)
  env.LLM_PROVIDER = 'google';
  if (!env.GEMINI_API_KEY) env.GEMINI_API_KEY = 'khong-dung-chi-doc-cache';
  const google = await parseByNlp(rawText, sections);
  if (google.failed || !googleCache.raw) stop(`không đọc được kết quả Google 23/11 cho ${cvFile} từ cache.`);

  // 2. Qua OpenRouter: hàm của hệ thống, tối đa 2 lần gọi mạng
  phase = 'openrouter';
  env.LLM_PROVIDER = 'openrouter';
  console.log(`[o1] ${llmClient.describeLlm()}, key lấy từ ${keySource}`);
  const openrouter = await parseByNlp(rawText, sections);
  await prisma.$disconnect();

  let payload = null;
  try {
    payload = JSON.parse(lastOpenRouterRaw);
  } catch {
    payload = null;
  }
  const choice = payload && Array.isArray(payload.choices) ? payload.choices[0] : null;
  const usage = (payload && payload.usage) || null;
  const reasoningTokens = usage && usage.completion_tokens_details ? usage.completion_tokens_details.reasoning_tokens ?? null : null;
  const outNoReasoning = usage && usage.completion_tokens != null && reasoningTokens != null ? usage.completion_tokens - reasoningTokens : null;
  const googleUsage = JSON.parse(googleCache.raw).usageMetadata || {};
  const lastCall = net.calls[net.calls.length - 1] || {};
  const ok = !openrouter.failed;

  fs.mkdirSync(OUT, { recursive: true });

  // json-openrouter.json: nội dung trả về nguyên văn + model, provider thực tế, finish_reason, usage
  const jsonOpenRouter = {
    cv: cvFile,
    httpStatus: lastCall.httpStatus ?? null,
    id: payload ? payload.id ?? null : null,
    model: payload ? payload.model ?? null : null,
    provider: payload ? payload.provider ?? null : null,
    service_tier: payload ? payload.service_tier ?? null : null,
    finish_reason: choice ? choice.finish_reason ?? null : null,
    usage,
    content: choice && choice.message ? choice.message.content : null,
    error: payload && payload.error ? payload.error : null,
    rawResponseIfNotJson: payload ? undefined : mask(lastOpenRouterRaw),
  };
  fs.writeFileSync(path.join(OUT, 'json-openrouter.json'), `${JSON.stringify(jsonOpenRouter, null, 2)}\n`, 'utf8');

  // run-info.json
  const runInfo = {
    cv: cvFile,
    ranAt: new Date().toISOString(),
    keySource,
    llm: llmClient.describeLlm(),
    ok,
    networkCalls: net.calls.length,
    blockedCalls: net.blocked,
    maxNetworkCalls: MAX_NETWORK_CALLS,
    calls: net.calls,
    responseTimeMs: lastCall.durationMs ?? null,
    costUsd: usage ? usage.cost ?? null : null,
    costDetails: usage ? usage.cost_details ?? null : null,
    tokens: usage
      ? { prompt: usage.prompt_tokens ?? null, completion: usage.completion_tokens ?? null, reasoning: reasoningTokens, outputWithoutReasoning: outNoReasoning, total: usage.total_tokens ?? null }
      : null,
    googleCache23_11: {
      file: googleCache.file,
      calledAt: googleCache.calledAt,
      tokens: { prompt: googleUsage.promptTokenCount ?? null, output: googleUsage.candidatesTokenCount ?? null, thoughts: googleUsage.thoughtsTokenCount ?? null },
    },
    cacheWritten: net.cacheFile,
    llmOutputChecks: { google: (google.checks || []).map((c) => c.type), openrouter: (openrouter.checks || []).map((c) => c.type) },
  };
  fs.writeFileSync(path.join(OUT, 'run-info.json'), `${JSON.stringify(runInfo, null, 2)}\n`, 'utf8');

  // so-sanh-cache-23-11.md
  const md = [
    `# O1-thử: ${cvFile}, Gemini gọi thẳng (cache 23/11) và qua OpenRouter, so với nhãn`,
    '',
    `Chạy lúc ${runInfo.ranAt}. ${runInfo.llm}. Gọi mạng thật ${net.calls.length} lần (chặn cứng ${MAX_NETWORK_CALLS}), HTTP ${lastCall.httpStatus ?? '—'}, ${lastCall.durationMs ?? '—'} ms.`,
    `Model trả về ${cell(jsonOpenRouter.model)}, nhà cung cấp thực tế ${cell(jsonOpenRouter.provider)}, gói ${cell(jsonOpenRouter.service_tier)}, finish_reason ${cell(jsonOpenRouter.finish_reason)}.`,
    '',
    '## Token và chi phí',
    '',
    '| | Trung bình 10 CV 23/11 | CV này 23/11 (gọi thẳng) | CV này qua OpenRouter |',
    '|---|---|---|---|',
    `| Suy luận | mặc định của Google | mặc định của Google | ${llmClient.llmReasoningLabel()} |`,
    `| Token vào | ${AVG_23_11.prompt} | ${cell(googleUsage.promptTokenCount)} | ${cell(runInfo.tokens && runInfo.tokens.prompt)} |`,
    `| Token ra (không gồm suy luận) | ${AVG_23_11.output} | ${cell(googleUsage.candidatesTokenCount)} | ${cell(outNoReasoning)} |`,
    `| Token suy luận | ~${AVG_23_11.thoughts} | ${cell(googleUsage.thoughtsTokenCount)} | ${cell(reasoningTokens)} |`,
    `| Chi phí (USD) | không báo (gói miễn phí) | không báo | ${cell(runInfo.costUsd)} (theo usage) |`,
    '',
  ];
  if (ok) {
    const gSkills = canonicalSkills(google.skills, expandSkillName, skillIndex);
    const oSkills = canonicalSkills(openrouter.skills, expandSkillName, skillIndex);
    const mark = (list, value) => (has(list, value) ? 'có' : 'không');
    const expKey = (r) => `${norm(r.position)} | ${norm(r.companyName)}`;
    const findExp = (list, l) => list.find((r) => expKey(r) === expKey(l));
    const findEdu = (list, l) => list.find((r) => norm(r.school) === norm(l.school));
    md.push(
      '## Từng trường',
      '',
      '| Trường | Nhãn | Cache 23/11 | OpenRouter | Hai bên giống nhau |',
      '|---|---|---|---|---|',
      `| Họ tên | (không gán nhãn) | ${cell(google.fullName)} | ${cell(openrouter.fullName)} | ${norm(google.fullName) === norm(openrouter.fullName) ? 'có' : 'không'} |`,
      `| Tiêu đề | (không gán nhãn) | ${cell(google.headline)} | ${cell(openrouter.headline)} | ${norm(google.headline) === norm(openrouter.headline) ? 'có' : 'không'} |`,
      `| Mục tiêu | ${label.hasObjective ? 'có' : 'không có'} | ${google.objective ? `${google.objective.length} ký tự` : 'null'} | ${openrouter.objective ? `${openrouter.objective.length} ký tự` : 'null'} | ${norm(google.objective) === norm(openrouter.objective) ? 'có (trùng từng chữ)' : 'không'} |`,
      `| Số kỹ năng (sau chuẩn hóa) | ${label.skills.length} | ${gSkills.length} | ${oSkills.length} | ${gSkills.length === oSkills.length && gSkills.every((s) => has(oSkills, s)) ? 'có' : 'không'} |`,
      `| Số kinh nghiệm | ${label.experienceCount} | ${google.experiences.length} | ${openrouter.experiences.length} | ${google.experiences.length === openrouter.experiences.length ? 'có' : 'không'} |`,
      `| Số học vấn | ${label.educationCount} | ${google.educations.length} | ${openrouter.educations.length} | ${google.educations.length === openrouter.educations.length ? 'có' : 'không'} |`,
      '',
      '### Kỹ năng theo nhãn (tên sau chuẩn hóa expandSkillName của hệ thống)',
      '',
      '| Nhãn | Cache 23/11 | OpenRouter |',
      '|---|---|---|',
      ...label.skills.map((s) => `| ${s} | ${mark(gSkills, s)} | ${mark(oSkills, s)} |`),
      '',
      `Ngoài nhãn: cache 23/11 ${gSkills.filter((s) => !has(label.skills, s)).join(', ') || 'không có'}; OpenRouter ${oSkills.filter((s) => !has(label.skills, s)).join(', ') || 'không có'}.`,
      '',
      '### Kinh nghiệm theo nhãn (ghép theo chức danh + công ty)',
      '',
      '| Nhãn | Cache 23/11 (bắt đầu – kết thúc) | OpenRouter (bắt đầu – kết thúc) |',
      '|---|---|---|',
      ...label.experiences.map((l) => {
        const g = findExp(google.experiences, l);
        const o = findExp(openrouter.experiences, l);
        const fmt = (r) => (r ? `có (${cell(r.startDate)} – ${cell(r.endDate)})` : 'không');
        return `| ${l.position}, ${l.companyName} | ${fmt(g)} | ${fmt(o)} |`;
      }),
      '',
      '### Học vấn theo nhãn (ghép theo tên trường)',
      '',
      '| Nhãn | Cache 23/11 (bằng / ngành / năm) | OpenRouter (bằng / ngành / năm) |',
      '|---|---|---|',
      ...label.educations.map((l) => {
        const fmt = (r) => (r ? `có (${cell(r.degree)} / ${cell(r.major)} / ${cell(r.startDate)} – ${cell(r.endDate)})` : 'không');
        return `| ${l.school} | ${fmt(findEdu(google.educations, l))} | ${fmt(findEdu(openrouter.educations, l))} |`;
      }),
      '',
      `Lớp kiểm đầu ra AI can thiệp: cache 23/11 ${runInfo.llmOutputChecks.google.join(', ') || 'không'}; OpenRouter ${runInfo.llmOutputChecks.openrouter.join(', ') || 'không'}.`,
      '',
      'Ghi chú: nhãn không có họ tên / tiêu đề; mục tiêu chỉ gán nhãn có / không. Email, số điện thoại không thuộc phần Gemini trả.',
    );
  } else {
    md.push(
      '## Kết quả',
      '',
      `OpenRouter LỖI, dừng, không thử cách khác. Mã HTTP ${cell(lastCall.httpStatus)}. Thông báo (đã che key):`,
      '',
      '```',
      mask(lastCall.error || (jsonOpenRouter.error ? JSON.stringify(jsonOpenRouter.error) : lastOpenRouterRaw) || 'không có'),
      '```',
    );
  }
  fs.writeFileSync(path.join(OUT, 'so-sanh-cache-23-11.md'), `${md.join('\n')}\n`, 'utf8');

  console.log(mask(md.join('\n')));
  console.log(`\nĐã ghi ${path.relative(ROOT, OUT)}/ (json-openrouter.json, so-sanh-cache-23-11.md, run-info.json)`);
  if (!ok) process.exitCode = 1;
})().catch((err) => {
  console.error(`LỖI: ${mask(err.message)}`);
  process.exitCode = 1;
});
