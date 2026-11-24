const { MAX_DB_ID } = require('../../utils/ids');
const fs = require('fs');
const path = require('path');

const env = require('../../config/env');
const prisma = require('../../config/prisma');
const { extractText } = require('../ai/text-extraction');
const { parseCV } = require('../ai/cv-parser/hybrid.parser');
const { findObjective } = require('../ai/cv-parser/rule.parser');
const {
  normalizeSkillName,
  resolveSkillId,
  loadSkillIndex,
} = require('../ai/normalization/normalizer');

function createError(message, statusCode) {
  const err = new Error(message);
  err.statusCode = statusCode;
  return err;
}

// Hết thời gian thì reject; promise gốc vẫn chạy nốt ở nền nhưng kết quả bị bỏ qua
function withTimeout(promise, ms, message) {
  let timer;
  const timeout = new Promise((resolve, reject) => {
    timer = setTimeout(() => reject(createError(message, 400)), ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

// Xóa file vật lý, bỏ qua nếu file không còn tồn tại
async function removeFile(filePath) {
  try {
    await fs.promises.unlink(path.resolve(process.cwd(), filePath));
  } catch (err) {
    if (err.code !== 'ENOENT') {
      console.error(`[CV] Không xóa được file ${filePath}: ${err.message}`);
    }
  }
}

// CV gửi ra client (QA-31): KHÔNG trả filePath (đường dẫn trên máy chủ) và rawText (toàn văn CV, không màn hình
// nào dùng); chỉ trả số ký tự đọc được (textLength) để biết bước trích xuất có ra chữ hay không
function toCvView(cv) {
  const { filePath: _filePath, rawText, ...view } = cv;
  return { ...view, textLength: typeof rawText === 'string' ? rawText.length : 0 };
}

// Tên file gốc dài hơn cột fileName (VarChar 255): cắt phần tên, giữ đuôi .pdf / .docx (QA-02)
const FILE_NAME_MAX_LENGTH = 255;
function limitFileName(name) {
  const value = String(name || '');
  if (value.length <= FILE_NAME_MAX_LENGTH) return value;
  const ext = path.extname(value);
  return value.slice(0, FILE_NAME_MAX_LENGTH - ext.length) + ext;
}

async function getCandidateProfile(userId) {
  const profile = await prisma.candidateProfile.findUnique({ where: { userId } });
  if (!profile) {
    throw createError('Không tìm thấy hồ sơ ứng viên.', 404);
  }
  return profile;
}

async function createCv(userId, file, candidateProfileId) {
  if (!file) {
    throw createError('Vui lòng chọn file CV để tải lên.', 400);
  }

  const profileId = candidateProfileId || (await getCandidateProfile(userId)).id;
  // U1: loại file theo nội dung (upload.middleware.js: detectCvFileType), không theo đuôi tên file người dùng đặt
  const fileType = file.detectedType || (path.extname(file.originalname).toLowerCase() === '.pdf' ? 'PDF' : 'DOCX');
  const relativePath = path.relative(process.cwd(), file.path).split(path.sep).join('/');

  try {
    const cv = await prisma.cV.create({
      data: {
        candidateProfileId: profileId,
        fileName: limitFileName(file.originalname),
        filePath: relativePath,
        fileType,
        status: 'UPLOADED',
      },
    });
    return toCvView(cv);
  } catch (err) {
    // Ghi DB thất bại thì không để lại file rác
    await removeFile(file.path);
    throw err;
  }
}

async function listMyCvs(userId) {
  const profile = await getCandidateProfile(userId);

  // Không trả rawText, filePath ở danh sách (QA-31)
  const cvs = await prisma.cV.findMany({
    where: { candidateProfileId: profile.id },
    orderBy: { uploadedAt: 'desc' },
    select: {
      id: true,
      candidateProfileId: true,
      fileName: true,
      fileType: true,
      status: true,
      errorMessage: true,
      uploadedAt: true,
      parsedAt: true,
      _count: { select: { applications: true } },
    },
  });

  // applicationCount: số đơn đã gửi kèm CV này (T35g). Lớn hơn 0 thì không xóa được CV
  return cvs.map(({ _count, ...cv }) => ({ ...cv, applicationCount: _count.applications }));
}

// Lấy CV và kiểm tra quyền sở hữu
async function findOwnedCv(userId, cvId) {
  const id = Number(cvId);
  if (!Number.isInteger(id) || id <= 0 || id > MAX_DB_ID) {
    throw createError('Mã CV không hợp lệ.', 400);
  }

  const cv = await prisma.cV.findUnique({ where: { id } });
  if (!cv) {
    throw createError('Không tìm thấy CV.', 404);
  }

  const profile = await getCandidateProfile(userId);
  if (cv.candidateProfileId !== profile.id) {
    throw createError('Bạn chỉ xem được CV của chính mình.', 403);
  }

  return cv;
}

async function getCvDetail(userId, cvId) {
  return toCvView(await findOwnedCv(userId, cvId));
}

// Đường dẫn tuyệt đối của file CV nếu file còn trên đĩa và nằm trong thư mục upload, không thì null.
// filePath lạ (vd "../.env") coi như không có file. Dùng cho xem file và kiểm CV gửi kèm đơn (T35g)
async function resolveCvFilePath(filePath) {
  const uploadRoot = path.resolve(process.cwd(), env.UPLOAD_DIR);
  const absolutePath = path.resolve(process.cwd(), String(filePath || ''));
  if (!absolutePath.startsWith(uploadRoot + path.sep)) {
    return null;
  }
  try {
    await fs.promises.access(absolutePath, fs.constants.R_OK);
    return absolutePath;
  } catch {
    return null;
  }
}

// CV hiện tại của ứng viên: CV mới nhất đã phân tích (COMPLETED), không có thì null.
// Đơn nộp trước T35g (cvId null) hiển thị và cho xem CV này thay cho CV lúc nộp
async function findCurrentCv(candidateProfileId) {
  return prisma.cV.findFirst({
    where: { candidateProfileId, status: 'COMPLETED' },
    orderBy: [{ uploadedAt: 'desc' }, { id: 'desc' }],
    select: { id: true, fileName: true, fileType: true },
  });
}

// File CV gốc cho GET /cvs/:id/file (T35f, quyền đổi ở T35g). user = req.user { userId, role }.
// Được xem: chủ CV; RECRUITER / ADMIN khi CV này được gửi kèm ít nhất một đơn (Application.cvId).
// Đơn cũ chưa lưu CV (cvId null): HR / Admin xem được CV hiện tại của ứng viên đó, đúng CV trang Đơn đang hiện.
// Không đủ quyền cũng trả 404 như CV không tồn tại, để không lộ CV nào có thật
async function getCvFile(user, cvId) {
  const notFound = createError('Không tìm thấy CV.', 404);
  const id = Number(cvId);
  if (!Number.isInteger(id) || id <= 0 || id > MAX_DB_ID) {
    throw notFound;
  }

  const cv = await prisma.cV.findUnique({
    where: { id },
    select: {
      id: true,
      candidateProfileId: true,
      fileName: true,
      filePath: true,
      fileType: true,
      candidateProfile: { select: { userId: true } },
      _count: { select: { applications: true } },
    },
  });
  if (!cv) {
    throw notFound;
  }

  const isOwner = user.role === 'CANDIDATE' && cv.candidateProfile.userId === user.userId;
  const isStaff = user.role === 'RECRUITER' || user.role === 'ADMIN';
  if (!isOwner && !(isStaff && (await staffCanViewCv(cv)))) {
    throw notFound;
  }

  const absolutePath = await resolveCvFilePath(cv.filePath);
  if (!absolutePath) {
    throw createError('Không tìm thấy file CV.', 404);
  }

  return { absolutePath, fileName: cv.fileName, fileType: cv.fileType };
}

// HR / Admin: CV gửi kèm một đơn, hoặc CV hiện tại của ứng viên có đơn cũ chưa lưu CV
async function staffCanViewCv(cv) {
  if (cv._count.applications > 0) {
    return true;
  }
  const legacyCount = await prisma.application.count({
    where: { candidateProfileId: cv.candidateProfileId, cvId: null },
  });
  if (legacyCount === 0) {
    return false;
  }
  const current = await findCurrentCv(cv.candidateProfileId);
  return current !== null && current.id === cv.id;
}

const MESSAGE_CV_IN_USE = 'CV này đã được gửi kèm đơn ứng tuyển nên không thể xóa.';

async function deleteCv(userId, cvId) {
  const cv = await findOwnedCv(userId, cvId);

  // CV đã gửi kèm đơn ứng tuyển (T35g): nhà tuyển dụng cần xem lại đúng file này nên không cho xóa
  const applicationCount = await prisma.application.count({ where: { cvId: cv.id } });
  if (applicationCount > 0) {
    throw createError(MESSAGE_CV_IN_USE, 400);
  }

  try {
    await prisma.cV.delete({ where: { id: cv.id } });
  } catch (err) {
    // Đơn vừa được nộp kèm CV này giữa lúc kiểm tra và lúc xóa: khóa ngoại Restrict chặn lại
    if (err.code === 'P2003') {
      throw createError(MESSAGE_CV_IN_USE, 400);
    }
    throw err;
  }
  await removeFile(cv.filePath);

  return { id: cv.id };
}

// Trích xuất text từ file CV và cập nhật trạng thái xử lý.
// KHÔNG đụng parsedAt (QA-24, CLAUDE.md 4.4): parsedAt chỉ đặt khi PHÂN TÍCH thành công, trong cùng transaction với
// dữ liệu hồ sơ (parseAndSave). Đọc file xong hay lỗi đều giữ nguyên parsedAt cũ
async function extractCvText(userId, cvId) {
  const cv = await findOwnedCv(userId, cvId);

  if (cv.status === 'PROCESSING') {
    throw createError('CV đang được phân tích. Vui lòng chờ trong giây lát.', 400);
  }

  await prisma.cV.update({
    where: { id: cv.id },
    data: { status: 'PROCESSING', errorMessage: null },
  });

  const absolutePath = path.resolve(process.cwd(), cv.filePath);

  try {
    // File quá nặng hoặc cố tình làm treo parser: quá EXTRACT_TIMEOUT_MS (mặc định 15 giây) thì đánh dấu FAILED
    const rawText = await withTimeout(
      extractText(absolutePath, cv.fileType),
      env.EXTRACT_TIMEOUT_MS,
      'Đọc file quá lâu. Vui lòng thử lại hoặc chọn file khác.'
    );

    const updated = await prisma.cV.update({
      where: { id: cv.id },
      data: {
        rawText,
        status: 'COMPLETED',
        errorMessage: null,
      },
    });
    return toCvView(updated);
  } catch (err) {
    // Thất bại thì đánh dấu FAILED, giữ nguyên file vật lý. errorMessage hiện cho ứng viên nên lỗi bất ngờ
    // (không có statusCode) không ghi message kỹ thuật, chỉ ghi câu chung; log đủ ở errorMiddleware (QA-13)
    await prisma.cV.update({
      where: { id: cv.id },
      data: {
        status: 'FAILED',
        errorMessage: Number.isInteger(err.statusCode) ? err.message : 'Đã có lỗi xảy ra khi đọc file. Vui lòng thử lại.',
      },
    });
    throw err;
  }
}

// Kỹ năng do rule parser (từ điển bảng Skill) bóc ra
const SOURCE_RULE = 'RULE';

// Các cột dưới DB đang là NOT NULL, NLP không bóc được thì lưu chuỗi rỗng
function textOrEmpty(value) {
  return typeof value === 'string' && value.trim() ? value.trim() : '';
}

// Lỗi đã định nghĩa (có statusCode, vd 503 NLP) ghi đúng lý do; lỗi bất ngờ (Prisma...) không ghi
// chi tiết kỹ thuật vào CV vì errorMessage được trả thẳng cho ứng viên
function parseFailureMessage(err) {
  const reason = Number.isInteger(err.statusCode) ? err.message : 'Đã có lỗi xảy ra. Vui lòng thử lại sau.';
  return `Phân tích thất bại: ${reason}`;
}

// Parse lỗi thì CV chuyển FAILED kèm lý do; rawText, parsedAt và dữ liệu hồ sơ giữ nguyên
async function markParseFailed(cvId, err) {
  try {
    await prisma.cV.update({
      where: { id: cvId },
      data: { status: 'FAILED', errorMessage: parseFailureMessage(err) },
    });
  } catch (updateErr) {
    console.error(`[CV] Không ghi được trạng thái FAILED cho CV ${cvId}: ${updateErr.message}`);
  }
}

// Bóc tách CV đã trích xuất text và ghi kết quả xuống database
async function parseCvToProfile(userId, cvId) {
  const cv = await findOwnedCv(userId, cvId);

  // Chưa extract xong: chỉ báo lỗi, không đổi trạng thái CV
  if (cv.status !== 'COMPLETED') {
    throw createError(
      'Chưa đọc được nội dung CV. Vui lòng phân tích lại CV.',
      400
    );
  }

  try {
    return await parseAndSave(userId, cv);
  } catch (err) {
    await markParseFailed(cv.id, err);
    throw err;
  }
}

// Câu giải thích (cho log) khi lần phân tích không ra mục tiêu nghề nghiệp. Lý do lấy từ bộ tìm tiêu đề của rule
// (findObjective); hybrid thì Gemini cũng không trả mục tiêu. Ô đã có nội dung thì nói thêm vì dù tìm được cũng không điền
const OBJECTIVE_REASON_TEXT = {
  NO_TEXT: 'CV không có chữ',
  NO_HEADING: 'không thấy tiêu đề nào khớp danh sách tiêu đề mục tiêu',
  EMPTY_SECTION: 'có tiêu đề mục tiêu nhưng bên dưới không có nội dung (gặp ngay tiêu đề mục khác)',
};

function explainMissingObjective(rawText, mode, hasExisting) {
  const { reason } = findObjective(rawText);
  const parts = [OBJECTIVE_REASON_TEXT[reason] || 'không tìm thấy đoạn mục tiêu'];
  if (mode === 'hybrid') parts.push('Gemini cũng không trả mục tiêu');
  if (hasExisting) parts.push('ô mục tiêu trong hồ sơ đã có nội dung sẵn nên vẫn giữ nguyên');
  return parts.join('; ');
}

async function parseAndSave(userId, cv) {
  if (!cv.rawText || !cv.rawText.trim()) {
    throw createError('CV không có nội dung chữ để phân tích.', 400);
  }

  const profile = await getCandidateProfile(userId);
  const mode = env.NLP_MODE;

  // Nạp bảng Skill đúng một lần, dùng cho cả bóc kỹ năng bằng từ điển lẫn tra skillId
  const skillIndex = await loadSkillIndex();

  // Gọi parser trước, xong mới mở transaction để không giữ kết nối DB trong lúc chờ LLM
  const parsed = await parseCV(cv.rawText, { mode, skillIndex });

  // Chế độ hybrid: NLP hỏng hoặc thiếu key thì báo 503 và giữ nguyên dữ liệu cũ,
  // kể cả khi từ điển bóc được vài kỹ năng (không lưu kết quả nửa vời)
  if (mode === 'hybrid' && parsed.errors.nlp) {
    throw createError(
      'Phân tích bằng AI đang tạm gián đoạn. Hồ sơ của bạn được giữ nguyên, vui lòng thử lại sau.',
      503
    );
  }

  // Chuẩn hóa tên kỹ năng (T14); kỹ năng bóc bằng từ điển đã có sẵn skillId
  const normalizedSkills = [];
  for (const skill of parsed.skills) {
    const { canonical, matched } = normalizeSkillName(skill.rawName);
    const skillId =
      skill.skillId !== null && skill.skillId !== undefined
        ? skill.skillId
        : await resolveSkillId(canonical, skillIndex);
    normalizedSkills.push({ ...skill, canonical, matchedDictionary: matched, skillId });
  }

  // Lý do không điền mục tiêu nghề nghiệp (T35l): chỉ ghi log ở backend sau khi lưu xong, không trả ra giao diện
  let objectiveSkip = null;

  const result = await prisma.$transaction(async (tx) => {
    // 1. Chỉ xóa bản ghi chưa được người dùng xác nhận.
    // Chế độ rule chỉ thay kỹ năng do rule bóc (source RULE): giữ nguyên kỹ năng từ NLP,
    // và không bóc được kinh nghiệm / học vấn nên giữ nguyên bản ghi cũ của hai loại này
    const where = { candidateProfileId: profile.id, isConfirmed: false };
    if (mode === 'hybrid') {
      await tx.candidateSkill.deleteMany({ where });
      await tx.candidateExperience.deleteMany({ where });
      await tx.candidateEducation.deleteMany({ where });
    } else {
      await tx.candidateSkill.deleteMany({ where: { ...where, source: SOURCE_RULE } });
    }

    // Chế độ rule: kỹ năng đã có trong hồ sơ (NLP giữ lại, hoặc người dùng đã xác nhận) thì không ghi trùng
    let skillsToCreate = normalizedSkills;
    if (mode === 'rule') {
      const kept = await tx.candidateSkill.findMany({
        where: { candidateProfileId: profile.id, skillId: { not: null } },
        select: { skillId: true },
      });
      const keptIds = new Set(kept.map((skill) => skill.skillId));
      skillsToCreate = normalizedSkills.filter((skill) => skill.skillId === null || !keptIds.has(skill.skillId));
    }

    // 2. Ghi bản ghi mới, luôn ở trạng thái chưa xác nhận
    for (const skill of skillsToCreate) {
      await tx.candidateSkill.create({
        data: {
          candidateProfileId: profile.id,
          // Luôn giữ tên gốc trong CV, skillId chỉ gán khi khớp từ điển và bảng Skill
          rawName: skill.rawName,
          skillId: skill.skillId,
          evidence: skill.evidence,
          source: skill.source,
          isConfirmed: false,
        },
      });
    }

    for (const experience of parsed.experiences) {
      await tx.candidateExperience.create({
        data: {
          candidateProfileId: profile.id,
          position: textOrEmpty(experience.position),
          companyName: textOrEmpty(experience.companyName),
          startDate: experience.startDate,
          endDate: experience.endDate,
          description: experience.description,
          evidence: experience.evidence,
          source: experience.source,
          isConfirmed: false,
        },
      });
    }

    for (const education of parsed.educations) {
      await tx.candidateEducation.create({
        data: {
          candidateProfileId: profile.id,
          school: textOrEmpty(education.school),
          major: textOrEmpty(education.major),
          degree: textOrEmpty(education.degree),
          startDate: education.startDate,
          endDate: education.endDate,
          source: education.source,
          isConfirmed: false,
        },
      });
    }

    // 3. Chỉ điền vào hồ sơ những trường đang trống, không ghi đè dữ liệu người dùng tự nhập
    const profileData = {};
    if (!profile.fullName && parsed.fullName) {
      profileData.fullName = parsed.fullName;
    }
    if (!profile.phone && parsed.phone) {
      profileData.phone = parsed.phone;
    }
    if (!profile.headline && parsed.headline) {
      profileData.headline = parsed.headline;
    }

    if (Object.keys(profileData).length > 0) {
      await tx.candidateProfile.update({ where: { id: profile.id }, data: profileData });
    }

    // Mục tiêu nghề nghiệp (T35k): chỉ điền khi đang trống, không bao giờ ghi đè nội dung đã có (ứng viên tự nhập
    // hay lần phân tích trước điền). Điều kiện trống nằm ngay trong lệnh ghi nên ứng viên vừa lưu mục tiêu trong lúc
    // phân tích cũng không bị ghi đè. CV không có mục tiêu thì giữ nguyên giá trị cũ
    if (parsed.objective) {
      const { count } = await tx.candidateProfile.updateMany({
        where: { id: profile.id, OR: [{ objective: null }, { objective: '' }] },
        data: { objective: parsed.objective },
      });
      if (count === 0) objectiveSkip = 'ô mục tiêu trong hồ sơ đã có nội dung sẵn (không ghi đè)';
    } else {
      objectiveSkip = explainMissingObjective(cv.rawText, mode, Boolean(profile.objective && profile.objective.trim()));
    }

    // Không trả đường dẫn file ảnh đại diện ra ngoài
    const updatedProfile = await tx.candidateProfile.findUnique({
      where: { id: profile.id },
      omit: { avatarPath: true },
    });

    // 4. Parse thành công: CV ở COMPLETED, xóa lỗi cũ, ghi thời điểm phân tích.
    // Nằm trong cùng transaction nên chỉ ghi khi toàn bộ dữ liệu bóc tách đã lưu xong
    await tx.cV.update({
      where: { id: cv.id },
      data: { status: 'COMPLETED', errorMessage: null, parsedAt: new Date() },
    });

    const [skills, experiences, educations] = await Promise.all([
      tx.candidateSkill.findMany({
        where: { candidateProfileId: profile.id },
        include: { skill: true },
      }),
      tx.candidateExperience.findMany({ where: { candidateProfileId: profile.id } }),
      tx.candidateEducation.findMany({ where: { candidateProfileId: profile.id } }),
    ]);

    return {
      cvId: cv.id,
      mode,
      profile: updatedProfile,
      contact: { email: parsed.email, phone: parsed.phone, urls: parsed.urls },
      totalYears: parsed.totalYears,
      skills,
      experiences,
      educations,
      parserErrors: parsed.errors,
    };
  });

  // Không ghi nội dung CV ra log, chỉ mã CV và lý do
  if (objectiveSkip) {
    console.info(`[CV] CV ${cv.id}: không điền mục tiêu nghề nghiệp vì ${objectiveSkip}.`);
  }
  return result;
}

module.exports = {
  createCv,
  listMyCvs,
  resolveCvFilePath,
  findCurrentCv,
  getCvDetail,
  getCvFile,
  deleteCv,
  extractCvText,
  parseCvToProfile,
  removeFile,
};
