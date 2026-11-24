// Gộp kết quả của rule-based parser và NLP parser.
// Một parser lỗi thì vẫn dùng được kết quả của parser còn lại.
// Chế độ rule: chỉ chạy rule (kể cả bóc kỹ năng bằng từ điển), KHÔNG gọi NLP.
// Chế độ hybrid: chạy cả hai, kỹ năng của NLP và của từ điển gộp lại, mỗi kỹ năng một lần.
const {
  parseByRule,
  extractDateRanges,
  extractSkillsByDictionary,
  parseDateValue,
  clampObjective,
} = require('./rule.parser');
const { parseByNlp } = require('./nlp.parser');
const {
  checkCurrentJobs,
  dedupeExperiences,
  dedupeEducations,
  capList,
} = require('./llm-output.check');
const {
  normalizeSkillName,
  loadSkillIndex,
  skillNameKey,
  expandSkillName,
} = require('../normalization/normalizer');

const SOURCE_RULE = 'RULE';
const SOURCE_NLP = 'NLP';

// Chuyển chuỗi ngày của NLP về Date bằng CÙNG hàm chuẩn hóa với rule (parseDateValue):
// nhận "2020-01-15", "2020-01", "2020" và cả các dạng trong CV như "03/2020", "T3/2020", "Tháng 3, 2020".
// isEnd = true cho endDate: chỉ có tháng / năm thì lấy ngày cuối tháng / cuối năm.
// "Hiện tại", "Present" hoặc không đọc được -> null (endDate null là đang làm)
function toDate(value, isEnd = false) {
  return parseDateValue(value, isEnd);
}

function emptyRuleResult() {
  return {
    email: null,
    phone: null,
    urls: [],
    dateRanges: [],
    totalYears: 0,
    sections: {
      education: null,
      experience: null,
      skills: null,
      projects: null,
      certifications: null,
      objective: null,
      other: null,
    },
    objective: null,
  };
}

function emptyNlpResult() {
  return { fullName: null, headline: null, objective: null, skills: [], experiences: [], educations: [] };
}

// Khử trùng lặp skill, giữ bản ghi đầu tiên. Mặc định so theo tên đã lowercase + trim;
// truyền keyOf để so theo khóa khác (ví dụ theo skillId).
function dedupeSkills(skills, keyOf = (skill) => skill.rawName.toLowerCase()) {
  const seen = new Set();
  const result = [];

  for (const skill of skills) {
    const rawName = typeof skill.rawName === 'string' ? skill.rawName.trim() : '';
    if (!rawName) {
      continue;
    }

    const key = keyOf({ ...skill, rawName });
    if (seen.has(key)) {
      continue;
    }

    seen.add(key);
    result.push({
      rawName,
      skillId: skill.skillId === undefined ? null : skill.skillId,
      evidence: skill.evidence || null,
      source: skill.source || SOURCE_NLP,
    });
  }

  return result;
}

// Chuẩn hóa tên một kỹ năng (F1, normalizer.js: expandSkillName): bỏ phần mô tả trong ngoặc,
// kỹ năng đã biết nằm trong ngoặc thì tách thành kỹ năng riêng, cùng evidence với kỹ năng gốc.
// Kỹ năng bóc bằng từ điển đã có skillId và rawName là đúng cụm khớp khóa từ điển (không có ngoặc)
// nên giữ nguyên
function expandSkill(skill, skillIndex) {
  if (skill.skillId !== null && skill.skillId !== undefined) {
    return [skill];
  }
  const rawName = typeof skill.rawName === 'string' ? skill.rawName.trim() : '';
  return expandSkillName(rawName, skillIndex).map((item) => ({
    ...skill,
    rawName: item.name,
    skillId: item.skillId,
  }));
}

// Gộp kỹ năng NLP (đứng trước, giữ evidence của NLP) với kỹ năng bóc bằng từ điển.
// Mọi kỹ năng qua cùng bước chuẩn hóa F1 TRƯỚC khi gộp. Cùng một kỹ năng thì chỉ giữ một:
// so theo skillId nếu tra được bảng Skill, không tra được thì so theo tên đã chuẩn hóa (T14, bỏ ngoặc từ F1).
async function mergeSkills(nlpSkills, ruleSkills, skillIndex) {
  const nlpWithSource = nlpSkills.map((skill) => ({ ...skill, skillId: null, source: SOURCE_NLP }));
  const expanded = [...nlpWithSource, ...ruleSkills].flatMap((skill) => expandSkill(skill, skillIndex));

  return dedupeSkills(expanded, (skill) =>
    skill.skillId !== null && skill.skillId !== undefined
      ? `id:${skill.skillId}`
      : `name:${skillNameKey(normalizeSkillName(skill.rawName).canonical)}`
  );
}

// Ngày tháng ưu tiên rule: nếu tìm được mốc thời gian ngay trong evidence/description
// thì dùng của rule, không có mới lấy ngày do NLP suy ra.
function resolveExperienceDates(experience) {
  const evidenceText = [experience.evidence, experience.description]
    .filter((text) => typeof text === 'string' && text.trim())
    .join('\n');

  let ruleRange = null;
  if (evidenceText) {
    try {
      const ranges = extractDateRanges(evidenceText);
      ruleRange = ranges.length > 0 ? ranges[0] : null;
    } catch (err) {
      ruleRange = null;
    }
  }

  if (ruleRange) {
    return {
      startDate: ruleRange.start,
      endDate: ruleRange.isCurrent ? null : ruleRange.end,
      dateSource: SOURCE_RULE,
    };
  }

  return {
    startDate: toDate(experience.startDate),
    endDate: toDate(experience.endDate, true),
    dateSource: SOURCE_NLP,
  };
}

// Tìm dòng trong phần học vấn có chứa tên trường, để rule đọc mốc thời gian từ đúng dòng đó
function findLineContaining(sectionText, needle) {
  if (typeof sectionText !== 'string' || typeof needle !== 'string' || !needle.trim()) {
    return null;
  }

  const target = needle.trim().toLowerCase();
  const line = sectionText.split('\n').find((item) => item.toLowerCase().includes(target));
  return line || null;
}

// Ngày tháng của học vấn cũng ưu tiên rule, đọc từ dòng gốc trong CV
function resolveEducationDates(education, educationSection) {
  const line = findLineContaining(educationSection, education.school);

  if (line) {
    try {
      const ranges = extractDateRanges(line);
      if (ranges.length > 0) {
        const range = ranges[0];
        return {
          startDate: range.start,
          endDate: range.isCurrent ? null : range.end,
          dateSource: SOURCE_RULE,
        };
      }
    } catch (err) {
      // rule lỗi thì rơi xuống dùng ngày của NLP
    }
  }

  return {
    startDate: toDate(education.startDate),
    endDate: toDate(education.endDate, true),
    dateSource: SOURCE_NLP,
  };
}

// mode: 'rule' | 'hybrid'. skillIndex: chỉ mục bảng Skill (loadSkillIndex), không truyền thì tự nạp.
async function parseCV(rawText, { mode = 'hybrid', skillIndex } = {}) {
  const errors = { rule: null, nlp: null };
  const index = skillIndex || (await loadSkillIndex());

  // Chạy rule-based
  let ruleResult = emptyRuleResult();
  try {
    ruleResult = parseByRule(rawText);
  } catch (err) {
    errors.rule = err.message;
    console.error(`[HYBRID] Rule parser lỗi: ${err.message}`);
  }

  // Bóc kỹ năng bằng từ điển bảng Skill: chạy ở cả hai chế độ
  let ruleSkills = [];
  try {
    ruleSkills = extractSkillsByDictionary(rawText, index);
  } catch (err) {
    errors.rule = errors.rule || err.message;
    console.error(`[HYBRID] Bóc kỹ năng bằng từ điển lỗi: ${err.message}`);
  }

  // Chạy NLP chỉ ở chế độ hybrid (parseByNlp tự nuốt lỗi, vẫn bọc thêm cho chắc)
  let nlpResult = emptyNlpResult();
  if (mode === 'hybrid') {
    try {
      nlpResult = await parseByNlp(rawText, ruleResult.sections);
    } catch (err) {
      errors.nlp = err.message;
      console.error(`[HYBRID] NLP parser lỗi: ${err.message}`);
    }

    // parseByNlp tự nuốt lỗi và trả cờ failed, ghi nhận lại để tầng trên biết
    if (nlpResult.failed && !errors.nlp) {
      errors.nlp = 'Không gọi được dịch vụ NLP';
    }
  }

  // Kiểm đầu ra LLM (T37b, llm-output.check.js): ngày sai dạng đã đặt null ở nlp.parser; ở đây kiểm
  // "đang làm", trùng lặp, giới hạn số mục. Chỉ chế độ hybrid (chế độ rule không có đầu ra LLM)
  const checks = [...(nlpResult.checks || [])];
  const checkLlm = mode === 'hybrid';

  const mergedSkills = await mergeSkills(nlpResult.skills || [], ruleSkills, index);
  const skills = checkLlm ? capList(mergedSkills, 'skills', checks) : mergedSkills;

  const resolvedExperiences = (nlpResult.experiences || []).map((experience) => {
    const dates = resolveExperienceDates(experience);
    return {
      position: experience.position || null,
      companyName: experience.companyName || null,
      startDate: dates.startDate,
      endDate: dates.endDate,
      description: experience.description || null,
      evidence: experience.evidence || null,
      source: SOURCE_NLP,
      dateSource: dates.dateSource,
    };
  });

  const experiences = checkLlm
    ? capList(dedupeExperiences(checkCurrentJobs(resolvedExperiences, rawText, checks), checks), 'experiences', checks)
    : resolvedExperiences;

  const educationSection = ruleResult.sections ? ruleResult.sections.education : null;
  const resolvedEducations = (nlpResult.educations || []).map((education) => {
    const dates = resolveEducationDates(education, educationSection);
    return {
      school: education.school || null,
      major: education.major || null,
      degree: education.degree || null,
      startDate: dates.startDate,
      endDate: dates.endDate,
      source: SOURCE_NLP,
      dateSource: dates.dateSource,
    };
  });

  const educations = checkLlm
    ? capList(dedupeEducations(resolvedEducations, checks), 'educations', checks)
    : resolvedEducations;

  return {
    mode,
    // Liên hệ: chỉ rule-based mới bóc được, NLP không trả các trường này
    email: ruleResult.email,
    phone: ruleResult.phone,
    urls: ruleResult.urls || [],
    // Thông tin cá nhân: lấy từ NLP
    fullName: nlpResult.fullName,
    headline: nlpResult.headline,
    // Mục tiêu nghề nghiệp (T35k): Gemini trước, không có thì kết quả rule; cắt tối đa 1000 ký tự.
    // Chỉ được ghi vào hồ sơ khi trường đang trống (cv.service.js: parseAndSave)
    objective: clampObjective(nlpResult.objective) || ruleResult.objective || null,
    // Kỹ năng: NLP + từ điển (hybrid) hoặc chỉ từ điển (rule)
    skills,
    // Kinh nghiệm, học vấn: chỉ NLP bóc được, chế độ rule luôn rỗng
    experiences,
    educations,
    // Mốc thời gian tổng hợp của rule, dùng để đối chiếu số năm kinh nghiệm
    dateRanges: ruleResult.dateRanges || [],
    totalYears: ruleResult.totalYears || 0,
    sections: ruleResult.sections,
    errors,
    // Các lần lớp kiểm đầu ra LLM can thiệp: [{ type: NGAY_RAC | NAM_UOC_LUONG | DANG_LAM | TRUNG | CAT, message }]
    checks,
  };
}

module.exports = { parseCV, toDate, dedupeSkills };
