const env = require('./config/env');
const app = require('./app');
const prisma = require('./config/prisma');
const { ensureSingleCompany, companySyncMessage } = require('./modules/company/company.service');
const { describeLlm } = require('./modules/ai/llm-client');

const NLP_MODE_DESCRIPTIONS = {
  hybrid: 'rule + Gemini',
  rule: 'chỉ rule, không gọi Gemini',
};

// Kết nối DB và đồng bộ công ty duy nhất theo COMPANY_NAME TRƯỚC khi nhận request (G7):
// tạo công ty nếu chưa có, đổi tên theo COMPANY_NAME, gán HR chưa có công ty.
// Lỗi (không kết nối được DB...) thì dừng hẳn, không chạy server khi chưa chắc có công ty
async function start() {
  try {
    await prisma.$connect();
    const result = await ensureSingleCompany(env.COMPANY_NAME);
    const message = companySyncMessage(result);
    if (result.status === 'multiple') {
      console.warn(message);
    } else {
      console.log(message);
    }
  } catch (err) {
    console.error(`Không khởi động được server: ${err.message}`);
    await prisma.$disconnect().catch(() => {});
    process.exit(1);
  }

  const onListening = () => {
    console.log(`Server is running at http://${env.HOST || 'localhost'}:${env.PORT}`);
    console.log(`NLP_MODE=${env.NLP_MODE}: phân tích CV / JD bằng ${NLP_MODE_DESCRIPTIONS[env.NLP_MODE]}`);
    // O1: provider, model, mức suy luận (không ghi key). Chế độ rule không gọi LLM nhưng vẫn ghi để biết cấu hình
    console.log(`LLM: ${describeLlm()}${env.NLP_MODE === 'rule' ? ' (chế độ rule không dùng)' : ''}`);
  };

  // HOST không đặt thì nghe mọi địa chỉ như trước
  if (env.HOST) {
    app.listen(env.PORT, env.HOST, onListening);
  } else {
    app.listen(env.PORT, onListening);
  }
}

start();
