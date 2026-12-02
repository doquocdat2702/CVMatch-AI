require('dotenv').config();

// Các biến bắt buộc phải có khi khởi động server
const REQUIRED_VARS = ['DATABASE_URL', 'JWT_SECRET'];

const missing = REQUIRED_VARS.filter((name) => !process.env[name]);

if (missing.length > 0) {
  throw new Error(
    `Thiếu biến môi trường bắt buộc: ${missing.join(', ')}. ` +
      'Hãy tạo file .env dựa trên .env.example.'
  );
}

// Khóa ký JWT quá ngắn dễ bị dò, không cho server khởi động
const MIN_JWT_SECRET_LENGTH = 32;
if (process.env.JWT_SECRET.length < MIN_JWT_SECRET_LENGTH) {
  throw new Error(
    `JWT_SECRET phải có ít nhất ${MIN_JWT_SECRET_LENGTH} ký tự (hiện có ${process.env.JWT_SECRET.length}). ` +
      'Hãy đặt chuỗi ngẫu nhiên dài hơn trong .env.'
  );
}

// Chế độ phân tích CV / JD: hybrid = rule + Gemini (mặc định), rule = chỉ rule, không gọi Gemini.
// Sai giá trị thì không cho server khởi động, tránh âm thầm chạy sai chế độ.
const NLP_MODES = ['rule', 'hybrid'];
const nlpMode = (process.env.NLP_MODE || 'hybrid').trim().toLowerCase();
if (!NLP_MODES.includes(nlpMode)) {
  throw new Error(`NLP_MODE phải là ${NLP_MODES.join(' hoặc ')} (đang là "${process.env.NLP_MODE}").`);
}

// Cách gọi Gemini ở chế độ hybrid (O1): google = gọi thẳng Gemini API (mặc định, như trước), openrouter = gọi cùng model
// qua OpenRouter. Sai giá trị thì không cho server khởi động, như NLP_MODE
const LLM_PROVIDERS = ['google', 'openrouter'];
const llmProvider = (process.env.LLM_PROVIDER || 'google').trim().toLowerCase();
if (!LLM_PROVIDERS.includes(llmProvider)) {
  throw new Error(`LLM_PROVIDER phải là ${LLM_PROVIDERS.join(' hoặc ')} (đang là "${process.env.LLM_PROVIDER}").`);
}

// Hệ thống phục vụ MỘT công ty, tên cố định theo COMPANY_NAME (G7): server tạo / đồng bộ công ty khi khởi động.
// Thiếu, rỗng hoặc dài hơn cột Company.name (VarChar 255) thì không cho server khởi động
const COMPANY_NAME_MAX_LENGTH = 255;
const companyName = (process.env.COMPANY_NAME || '').trim();
if (!companyName) {
  throw new Error(
    'Thiếu biến môi trường bắt buộc: COMPANY_NAME (tên công ty duy nhất của hệ thống). ' +
      'Hãy thêm vào .env, ví dụ COMPANY_NAME="Công ty TNHH CVMatch".'
  );
}
if (companyName.length > COMPANY_NAME_MAX_LENGTH) {
  throw new Error(`COMPANY_NAME dài tối đa ${COMPANY_NAME_MAX_LENGTH} ký tự (hiện có ${companyName.length}).`);
}

// Địa chỉ frontend khi deploy (vd https://dmatch.duckdns.org). Dùng làm giá trị mặc định cho FRONTEND_URL và
// CORS_ORIGIN khi hai biến đó không đặt; local không đặt thì giữ http://localhost:5173 như cũ
const LOCAL_CLIENT_URL = 'http://localhost:5173';
const nodeEnv = process.env.NODE_ENV || 'development';
const clientUrl = (process.env.CLIENT_URL || '').trim().replace(/\/+$/, '');

function buildCorsOrigins() {
  const origins = (process.env.CORS_ORIGIN || clientUrl || LOCAL_CLIENT_URL)
    .split(',')
    .map((origin) => origin.trim().replace(/\/+$/, ''))
    .filter(Boolean);
  // Chạy development thì luôn cho phép frontend Vite ở máy
  if (nodeEnv === 'development' && !origins.includes(LOCAL_CLIENT_URL)) {
    origins.push(LOCAL_CLIENT_URL);
  }
  return origins;
}

const env = {
  NODE_ENV: nodeEnv,
  CLIENT_URL: clientUrl || null,
  PORT: Number(process.env.PORT) || 5000,
  // Địa chỉ nghe; không đặt thì nghe mọi địa chỉ như cũ. Production sau Nginx đặt 127.0.0.1
  HOST: (process.env.HOST || '').trim() || null,
  // Số tầng proxy tin cậy (QA-27): chỉ đặt khi chạy sau Nginx / proxy (deploy đặt 1). Không đặt / 0 thì không bật
  TRUST_PROXY: Number.isInteger(Number(process.env.TRUST_PROXY)) && Number(process.env.TRUST_PROXY) > 0
    ? Number(process.env.TRUST_PROXY)
    : 0,
  DATABASE_URL: process.env.DATABASE_URL,
  JWT_SECRET: process.env.JWT_SECRET,
  JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN || '1d',
  UPLOAD_DIR: process.env.UPLOAD_DIR || 'uploads',
  // Thời gian tối đa (ms) trích xuất text một file CV, quá thì CV chuyển FAILED; không bắt buộc
  EXTRACT_TIMEOUT_MS:
    Number(process.env.EXTRACT_TIMEOUT_MS) > 0 ? Number(process.env.EXTRACT_TIMEOUT_MS) : 15000,
  NLP_MODE: nlpMode,
  COMPANY_NAME: companyName,
  // Dùng cho bước NLP ở chế độ hybrid: thiếu key thì parse CV / JD trả 503.
  // Chế độ rule không dùng tới key này
  GEMINI_API_KEY: process.env.GEMINI_API_KEY || null,
  GEMINI_MODEL: process.env.GEMINI_MODEL || 'gemini-3.5-flash',
  // O1: chọn cách gọi Gemini; openrouter cần OPENROUTER_API_KEY (thiếu thì parse CV / JD hybrid trả 503 như thiếu
  // GEMINI_API_KEY). Key không bao giờ ghi ra log
  LLM_PROVIDER: llmProvider,
  OPENROUTER_API_KEY: (process.env.OPENROUTER_API_KEY || '').trim() || null,
  OPENROUTER_MODEL: (process.env.OPENROUTER_MODEL || '').trim() || 'google/gemini-3.5-flash',
  // Gửi thư quên mật khẩu qua Gmail, không bắt buộc:
  // thiếu thì forgot-password chỉ ghi log lỗi, vẫn trả câu chung
  MAIL_USER: process.env.MAIL_USER || null,
  // App Password Google hiển thị dạng "abcd efgh ijkl mnop", bỏ khoảng trắng
  MAIL_APP_PASSWORD: (process.env.MAIL_APP_PASSWORD || '').replace(/\s+/g, '') || null,
  MAIL_FROM_NAME: process.env.MAIL_FROM_NAME || 'CVMatch',
  // Địa chỉ frontend, dùng để tạo link đặt lại mật khẩu trong thư
  FRONTEND_URL: (process.env.FRONTEND_URL || clientUrl || LOCAL_CLIENT_URL).replace(/\/+$/, ''),
  // Origin được phép gọi API từ trình duyệt, nhiều origin cách nhau bởi dấu phẩy
  CORS_ORIGIN: buildCorsOrigins(),
};

module.exports = env;
