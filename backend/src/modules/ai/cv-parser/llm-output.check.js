// Kiểm đầu ra của LLM khi phân tích CV (T37b). Chỉ chạy trên kết quả Gemini (chế độ hybrid), không gọi mạng,
// không thêm trường DB. Mỗi lần can thiệp ghi MỘT dòng log "[NLP] Kiểm đầu ra AI (<loại>): ..." (chỉ tên trường,
// vị trí mục và số lượng, không ghi nội dung CV) và thêm một mục vào mảng `checks` để bộ đo đếm được.
// Bốn loại can thiệp:
//   NGAY_RAC  ngày không đúng dạng YYYY / YYYY-MM / YYYY-MM-DD hoặc năm ngoài 1950..(năm nay + 1) -> null
//             (không cố vớt phần đầu của chuỗi)
//   NAM_UOC_LUONG  ngày chỉ có năm (YYYY): chuẩn hóa thành YYYY-01, ghi log vì tháng là do hệ thống suy ra
//   DANG_LAM  kinh nghiệm không có ngày kết thúc nhưng quanh mục không có chữ "nay" / "hiện tại" / "present" / "now"
//   TRUNG     kinh nghiệm trùng chức danh + công ty (gộp khoảng thời gian), học vấn trùng trường + bằng cấp
//   CAT       quá giới hạn số mục mỗi CV, cắt phần thừa
const { normalizeText } = require('../normalization/normalizer');

const LIMITS = { experiences: 30, educations: 30, skills: 100 };

const LIST_LABEL = { experiences: 'kinh nghiệm', educations: 'học vấn', skills: 'kỹ năng' };

function record(checks, type, message) {
  console.warn(`[NLP] Kiểm đầu ra AI (${type}): ${message}`);
  checks.push({ type, message });
}

// ===== 1. Ngày: chỉ nhận đúng "YYYY", "YYYY-MM" hoặc "YYYY-MM-DD" (cả chuỗi), là ngày có thật,
// năm trong khoảng 1950..(năm hiện tại + 1) =====
const DATE_FORM = /^(\d{4})(?:-(\d{2})(?:-(\d{2}))?)?$/;
const MIN_YEAR = 1950;

// Trả { year, month, day } (month / day undefined khi chuỗi không có) hoặc null khi sai dạng / ngoài khoảng
function readLlmDate(value) {
  const match = DATE_FORM.exec(value);
  if (!match) {
    return null;
  }
  const year = Number(match[1]);
  if (year < MIN_YEAR || year > new Date().getUTCFullYear() + 1) {
    return null;
  }
  if (match[2] === undefined) {
    return { year };
  }
  const month = Number(match[2]);
  if (month < 1 || month > 12) {
    return null;
  }
  if (match[3] === undefined) {
    return { year, month };
  }
  const day = Number(match[3]);
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return day >= 1 && day <= lastDay ? { year, month, day } : null;
}

function isIsoDate(value) {
  return readLlmDate(value) !== null;
}

// value đã cắt khoảng trắng hai đầu (hoặc null). Sai dạng -> null + log NGAY_RAC kèm tên trường.
// Chỉ có năm -> "YYYY-01" + log NAM_UOC_LUONG (không im lặng điền tháng)
function checkIsoDate(value, field, checks) {
  if (value === null || value === undefined) {
    return null;
  }
  const date = readLlmDate(value);
  if (!date) {
    record(
      checks,
      'NGAY_RAC',
      `${field} không đúng dạng YYYY, YYYY-MM hoặc YYYY-MM-DD với năm từ ${MIN_YEAR} tới ${new Date().getUTCFullYear() + 1} ` +
        `(${value.length} ký tự), đặt null`
    );
    return null;
  }
  if (date.month === undefined) {
    const normalized = `${value}-01`;
    record(checks, 'NAM_UOC_LUONG', `${field} chỉ có năm, chuẩn hóa thành ${normalized} (tháng 01 do hệ thống suy ra)`);
    return normalized;
  }
  return value;
}

// ===== 2. "Đang làm" phải có dấu hiệu rõ trong văn bản gốc quanh mục =====
// So trên chữ CÓ DẤU (NFC, chữ thường) để "nay" không khớp "này"; đứng riêng, không nằm trong từ khác ("ngay")
const CURRENT_SIGNAL = /(?<![\p{L}\p{N}])(?:nay|hiện tại|present|now)(?![\p{L}\p{N}])/u;

function hasCurrentSignal(text) {
  return typeof text === 'string' && CURRENT_SIGNAL.test(text.normalize('NFC').toLowerCase());
}

function nonEmptyLines(rawText) {
  return typeof rawText === 'string'
    ? rawText.split('\n').map((line) => line.trim()).filter(Boolean)
    : [];
}

// Văn bản quanh mục: evidence, description của Gemini và, trong văn bản CV, mỗi dòng có tên công ty
// (không có thì dòng có chức danh) cùng 1 dòng trước, 2 dòng sau (CV hay để ngày cùng dòng chức danh,
// ngay dưới hoặc ngay trên dòng công ty)
function contextOf(experience, lines) {
  const parts = [experience.evidence, experience.description];
  const anchors = [experience.companyName, experience.position]
    .filter((text) => typeof text === 'string' && text.trim())
    .map((text) => text.trim().normalize('NFC').toLowerCase());

  for (const anchor of anchors) {
    const hits = [];
    lines.forEach((line, index) => {
      if (line.normalize('NFC').toLowerCase().includes(anchor)) {
        hits.push(index);
      }
    });
    if (hits.length > 0) {
      for (const index of hits) {
        parts.push(...lines.slice(Math.max(0, index - 1), index + 3));
      }
      break;
    }
  }
  return parts.filter((text) => typeof text === 'string' && text.trim()).join('\n');
}

// Chỉ xét mục lấy ngày của Gemini (dateSource NLP): mục lấy ngày bằng rule đã có chữ "nay" / "present" trong
// evidence thì rule mới để endDate null. Có ngày bắt đầu, không ngày kết thúc, không dấu hiệu -> bỏ luôn ngày
// bắt đầu: hệ thống (đối chiếu số năm, trang Hồ sơ) hiểu "có bắt đầu, không kết thúc" là đang làm, và không có
// trường DB nào ghi "đã nghỉ, chưa rõ ngày nghỉ".
function checkCurrentJobs(experiences, rawText, checks) {
  const lines = nonEmptyLines(rawText);
  return experiences.map((experience, index) => {
    if (experience.dateSource === 'RULE' || !experience.startDate || experience.endDate) {
      return experience;
    }
    if (hasCurrentSignal(contextOf(experience, lines))) {
      return experience;
    }
    record(
      checks,
      'DANG_LAM',
      `experiences[${index}] không có ngày kết thúc và quanh mục không có "nay" / "hiện tại" / "present" / "now", ` +
        'bỏ ngày bắt đầu để không bị tính là đang làm'
    );
    return { ...experience, startDate: null };
  });
}

// ===== 3. Trùng lặp =====
function earliest(a, b) {
  if (!a) return b;
  if (!b) return a;
  return a <= b ? a : b;
}

function latest(a, b) {
  if (!a) return b;
  if (!b) return a;
  return a >= b ? a : b;
}

// Kinh nghiệm trùng chức danh + công ty (đã chuẩn hóa): giữ mục đầu, gộp khoảng thời gian
// (bắt đầu sớm nhất; kết thúc muộn nhất, một mục đang làm thì bản gộp đang làm)
function dedupeExperiences(experiences, checks) {
  const result = [];
  const keys = [];
  experiences.forEach((experience, index) => {
    const key = `${normalizeText(experience.position || '')}|${normalizeText(experience.companyName || '')}`;
    const at = keys.indexOf(key);
    if (at === -1) {
      keys.push(key);
      result.push({ ...experience, _index: index });
      return;
    }
    const kept = result[at];
    const keptCurrent = Boolean(kept.startDate) && !kept.endDate;
    const thisCurrent = Boolean(experience.startDate) && !experience.endDate;
    kept.startDate = earliest(kept.startDate, experience.startDate);
    kept.endDate = keptCurrent || thisCurrent ? null : latest(kept.endDate, experience.endDate);
    record(checks, 'TRUNG', `experiences[${index}] trùng chức danh + công ty với experiences[${kept._index}], gộp khoảng thời gian`);
  });
  return result.map(({ _index, ...experience }) => experience);
}

// Học vấn trùng trường + bằng cấp (đã chuẩn hóa): giữ mục đầu
function dedupeEducations(educations, checks) {
  const result = [];
  const keys = [];
  educations.forEach((education, index) => {
    const key = `${normalizeText(education.school || '')}|${normalizeText(education.degree || '')}`;
    const at = keys.indexOf(key);
    if (at === -1) {
      keys.push(key);
      result.push(education);
      return;
    }
    record(checks, 'TRUNG', `educations[${index}] trùng trường + bằng cấp với mục học vấn thứ ${at + 1}, bỏ mục trùng`);
  });
  return result;
}

// ===== 4. Giới hạn số mục mỗi CV =====
function capList(list, name, checks) {
  const limit = LIMITS[name];
  if (list.length <= limit) {
    return list;
  }
  record(checks, 'CAT', `${list.length} ${LIST_LABEL[name]}, giữ ${limit}, cắt ${list.length - limit}`);
  return list.slice(0, limit);
}

module.exports = {
  LIMITS,
  isIsoDate,
  checkIsoDate,
  hasCurrentSignal,
  checkCurrentJobs,
  dedupeExperiences,
  dedupeEducations,
  capList,
};
