// Gọi LLM cho parse CV (nlp.parser) và phân loại JD (requirement.classifier), O1.
// Hai cách gọi CÙNG model Gemini, chọn bằng LLM_PROVIDER trong .env:
//   - google:     gọi thẳng Gemini API (generateContent), giữ y như trước O1 (mặc định)
//   - openrouter: gọi qua OpenRouter (API kiểu OpenAI: /chat/completions), trả trước bằng credit
// Hai hàm callGoogle / callOpenRouter nhận cùng một yêu cầu và cùng trả về chuỗi văn bản model sinh ra;
// phần còn lại của pipeline (gỡ rào ```, JSON.parse, normalizeResult, llm-output.check) không biết provider nào.
// Thử lại vẫn do llm-retry quyết; hàm ở đây chỉ gắn httpStatus / transient / noRetry lên lỗi.
// KHÔNG ghi key ra log; KHÔNG ghi nội dung CV ra log.
const env = require('../../config/env');

const GOOGLE_API_BASE_URL = 'https://generativelanguage.googleapis.com/v1beta/models';
const OPENROUTER_URL = 'https://openrouter.ai/api/v1/chat/completions';
// Thời gian chờ mỗi lần gọi (ghi cứng như trước O1; EXTRACT_TIMEOUT_MS chỉ dùng cho bước đọc chữ từ file CV)
const TIMEOUT_MS = 60000;

// Cấu hình OpenRouter đã chủ dự án chốt ở O1 (không đặt qua .env):
// - Suy luận đặt rõ mức "medium" (gọi thẳng Google thì không đặt, để mặc định của Google như trước)
// - Chỉ gói thường (service_tier "default": không flex, không priority)
// - Chỉ nhà cung cấp hỗ trợ đủ mọi tham số đã gửi và không lưu / huấn luyện trên dữ liệu
const OPENROUTER_REASONING = { effort: 'medium' };
const OPENROUTER_SERVICE_TIER = 'default';
const OPENROUTER_PROVIDER_ROUTING = { require_parameters: true, data_collection: 'deny' };

function isOpenRouter() {
  return env.LLM_PROVIDER === 'openrouter';
}

// Tên model thực gọi theo provider
function llmModel() {
  return isOpenRouter() ? env.OPENROUTER_MODEL : env.GEMINI_MODEL;
}

// Tên biến key cần có theo provider (dùng trong log khi thiếu key)
function llmKeyName() {
  return isOpenRouter() ? 'OPENROUTER_API_KEY' : 'GEMINI_API_KEY';
}

// Có key của provider đang chọn hay không; thiếu thì parse CV / JD ở chế độ hybrid trả 503 như trước O1
function isLlmConfigured() {
  return Boolean(isOpenRouter() ? env.OPENROUTER_API_KEY : env.GEMINI_API_KEY);
}

// Mức suy luận để ghi log khởi động và run-info.json của bộ đo
function llmReasoningLabel() {
  return isOpenRouter() ? OPENROUTER_REASONING.effort : 'mặc định của Google (không đặt)';
}

// Một dòng mô tả cấu hình LLM cho log khởi động (không có key)
function describeLlm() {
  return `provider=${env.LLM_PROVIDER}, model=${llmModel()}, suy luận=${llmReasoningLabel()}`;
}

// ===== Đổi khuôn Gemini (OpenAPI rút gọn) sang JSON Schema chặt cho OpenRouter =====
// - Kiểu viết thường (STRING -> string ...), giữ enum.
// - nullable: true -> type ["string", "null"].
// - Object: additionalProperties false, MỌI trường nằm trong required; trường không bắt buộc ở khuôn Gemini thì cho
//   phép null (strict mode yêu cầu đủ required, nên "không bắt buộc" thành "bắt buộc nhưng được null").
// Một nguồn khuôn duy nhất (khuôn Gemini trong nlp.parser / requirement.classifier), không viết tay hai bản.
function toStrictJsonSchema(schema, allowNull = false) {
  if (!schema || typeof schema !== 'object') {
    return schema;
  }
  const baseType = String(schema.type || '').toLowerCase();
  const nullable = allowNull || schema.nullable === true;
  const out = { type: nullable ? [baseType, 'null'] : baseType };
  if (Array.isArray(schema.enum)) {
    out.enum = nullable ? [...schema.enum, null] : [...schema.enum];
  }
  if (baseType === 'object') {
    const properties = schema.properties || {};
    const required = new Set(schema.required || []);
    out.properties = {};
    for (const [name, child] of Object.entries(properties)) {
      out.properties[name] = toStrictJsonSchema(child, !required.has(name));
    }
    out.required = Object.keys(properties);
    out.additionalProperties = false;
  }
  if (baseType === 'array') {
    out.items = toStrictJsonSchema(schema.items);
  }
  return out;
}

// ===== Gọi thẳng Gemini (giữ nguyên hành vi trước O1) =====
// request.mimeFirst: thứ tự khóa generationConfig của nơi gọi (CV: responseMimeType đứng đầu; JD: đứng sau
// temperature). Giữ đúng thứ tự để body gửi Google không đổi so với trước O1 (khóa cache của bộ đo tính trên body).
async function callGoogle(request) {
  const { label, systemPrompt, userPrompt, schema, maxTokens, mimeFirst } = request;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);

  let generationConfig;
  if (mimeFirst) {
    generationConfig = { responseMimeType: 'application/json', maxOutputTokens: maxTokens, temperature: 0 };
    if (schema) {
      generationConfig.responseSchema = schema;
    }
  } else {
    generationConfig = { maxOutputTokens: maxTokens, temperature: 0 };
    if (schema) {
      generationConfig.responseMimeType = 'application/json';
      generationConfig.responseSchema = schema;
    }
  }

  // Mỗi lần thật sự gửi request đều ghi một dòng, để kiểm tra chế độ rule không gọi Gemini
  console.log(`[GEMINI] Gửi request ${label}`);

  try {
    const response = await fetch(`${GOOGLE_API_BASE_URL}/${env.GEMINI_MODEL}:generateContent`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        // Đặt key ở header, không đưa vào URL
        'x-goog-api-key': env.GEMINI_API_KEY,
      },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemPrompt }] },
        contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
        generationConfig,
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      const detail = await response.text().catch(() => '');
      const err = new Error(`LLM trả về HTTP ${response.status}: ${detail.slice(0, 200)}`);
      // Để llm-retry phân biệt lỗi tạm thời (5xx) với lỗi không thử lại (429, 401, 403...)
      err.httpStatus = response.status;
      throw err;
    }

    const payload = await response.json();

    if (payload.promptFeedback && payload.promptFeedback.blockReason) {
      throw new Error(`LLM từ chối xử lý: ${payload.promptFeedback.blockReason}`);
    }

    const candidate = Array.isArray(payload.candidates) ? payload.candidates[0] : null;
    const parts = candidate && candidate.content ? candidate.content.parts : null;
    const text = Array.isArray(parts)
      ? parts
          .filter((part) => typeof part.text === 'string' && !part.thought)
          .map((part) => part.text)
          .join('')
      : '';

    if (!text.trim()) {
      throw new Error('LLM không trả về nội dung text');
    }

    return text;
  } finally {
    clearTimeout(timer);
  }
}

// ===== Gọi qua OpenRouter =====

// Câu lỗi theo mã HTTP của OpenRouter (docs Errors). Chỉ dùng để log, không trả ra giao diện (giao diện luôn 503)
const OPENROUTER_STATUS_TEXT = {
  400: 'yêu cầu không hợp lệ (vd khuôn JSON bị từ chối)',
  401: 'key sai hoặc đã bị vô hiệu',
  402: 'hết credit',
  403: 'bị chặn (kiểm duyệt / guardrail)',
  408: 'quá thời gian',
  429: 'bị giới hạn tần suất',
  502: 'model lỗi hoặc phản hồi không hợp lệ',
  503: 'không còn nhà cung cấp đáp ứng điều kiện định tuyến',
};

// Lỗi không thử lại: lỗi nằm trong phản hồi 200, hết token, nội dung rỗng (gọi lại cũng tốn tiền như cũ)
function noRetryError(message) {
  const err = new Error(message);
  err.noRetry = true;
  return err;
}

// Số token từ usage (không có nội dung CV), để log và báo cáo chi phí
function usageText(usage) {
  if (!usage || typeof usage !== 'object') {
    return 'không có usage';
  }
  const reasoning = usage.completion_tokens_details && usage.completion_tokens_details.reasoning_tokens;
  const parts = [`vào ${usage.prompt_tokens ?? '?'}`, `ra ${usage.completion_tokens ?? '?'}`];
  if (reasoning !== undefined && reasoning !== null) {
    parts.push(`trong đó suy luận ${reasoning}`);
  }
  if (usage.cost !== undefined && usage.cost !== null) {
    parts.push(`chi phí ${usage.cost} credit`);
  }
  return `token ${parts.join(', ')}`;
}

// Nội dung trả về có thể là chuỗi hoặc mảng phần (docs: string | array | null)
function contentText(content) {
  if (typeof content === 'string') {
    return content;
  }
  if (Array.isArray(content)) {
    return content
      .map((part) => (part && typeof part.text === 'string' ? part.text : ''))
      .join('');
  }
  return '';
}

async function callOpenRouter(request) {
  const { label, systemPrompt, userPrompt, schema, schemaName, maxTokens } = request;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);

  const body = {
    model: env.OPENROUTER_MODEL,
    messages: [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userPrompt },
    ],
    temperature: 0,
    // max_tokens có trong supported_parameters của mọi endpoint Gemini 3.5 Flash (require_parameters so theo danh
    // sách đó). Token suy luận cũng tính vào giới hạn này
    max_tokens: maxTokens,
    reasoning: OPENROUTER_REASONING,
    service_tier: OPENROUTER_SERVICE_TIER,
    provider: OPENROUTER_PROVIDER_ROUTING,
  };
  if (schema) {
    body.response_format = {
      type: 'json_schema',
      json_schema: { name: schemaName, strict: true, schema: toStrictJsonSchema(schema) },
    };
  }

  // Cùng tiền tố [GEMINI] với gọi thẳng (model vẫn là Gemini): kiểm thử chế độ rule chỉ cần tìm một tiền tố
  console.log(`[GEMINI] Gửi request ${label} (qua OpenRouter, suy luận ${OPENROUTER_REASONING.effort})`);

  try {
    const response = await fetch(OPENROUTER_URL, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${env.OPENROUTER_API_KEY}`,
      },
      body: JSON.stringify(body),
      signal: controller.signal,
    });

    if (!response.ok) {
      const detail = await response.text().catch(() => '');
      const meaning = OPENROUTER_STATUS_TEXT[response.status];
      const err = new Error(
        `OpenRouter trả về HTTP ${response.status}${meaning ? ` (${meaning})` : ''}: ${detail.slice(0, 200)}`
      );
      err.httpStatus = response.status;
      // 408 (quá thời gian) cùng bản chất timeout: thử lại theo llm-retry
      if (response.status === 408) {
        err.transient = true;
      }
      throw err;
    }

    const payload = await response.json();

    // Lỗi có thể nằm trong phản hồi 200 (docs Errors): không dựa vào mã HTTP, không thử lại
    if (payload && payload.error) {
      throw noRetryError(`OpenRouter báo lỗi trong phản hồi 200: ${JSON.stringify(payload.error).slice(0, 200)}`);
    }
    const choice = payload && Array.isArray(payload.choices) ? payload.choices[0] : null;
    if (choice && choice.error) {
      throw noRetryError(`OpenRouter báo lỗi trong choices[0]: ${JSON.stringify(choice.error).slice(0, 200)}`);
    }

    // Gói thực sự phục vụ: khác "default" thì cảnh báo (không chặn, đã tính tiền rồi)
    if (payload && payload.service_tier && payload.service_tier !== OPENROUTER_SERVICE_TIER) {
      console.warn(`[NLP] OpenRouter phục vụ bằng gói "${payload.service_tier}", không phải gói thường`);
    }

    const usage = usageText(payload && payload.usage);
    const text = choice && choice.message ? contentText(choice.message.content) : '';

    // Suy luận ăn hết giới hạn token: nội dung rỗng / bị cắt dở nhưng vẫn tính tiền. Không thử lại
    if (choice && choice.finish_reason === 'length') {
      throw noRetryError(`OpenRouter dừng vì hết giới hạn ${maxTokens} token (${usage})`);
    }
    if (!text.trim()) {
      throw noRetryError(`OpenRouter không trả về nội dung text (${usage})`);
    }

    console.log(`[NLP] OpenRouter ${label}: ${usage}`);
    return text;
  } finally {
    clearTimeout(timer);
  }
}

// Gọi LLM theo provider đang chọn. request: { label, systemPrompt, userPrompt, schema (khuôn Gemini hoặc null),
// schemaName, maxTokens, mimeFirst }. Trả chuỗi văn bản; lỗi thì throw (llm-retry quyết có thử lại không)
function callLlm(request) {
  return isOpenRouter() ? callOpenRouter(request) : callGoogle(request);
}

module.exports = {
  TIMEOUT_MS,
  callLlm,
  callGoogle,
  callOpenRouter,
  toStrictJsonSchema,
  isOpenRouter,
  isLlmConfigured,
  llmKeyName,
  llmModel,
  llmReasoningLabel,
  describeLlm,
  OPENROUTER_REASONING,
  OPENROUTER_SERVICE_TIER,
  OPENROUTER_PROVIDER_ROUTING,
};
