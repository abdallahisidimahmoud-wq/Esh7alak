
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 3000);

// Groq configuration
const API_KEY = process.env.AI_API_KEY;
const BASE_URL = (
  process.env.AI_BASE_URL || "https://api.groq.com/openai/v1"
).replace(/\/+$/, "");

const MODEL = process.env.AI_MODEL || "openai/gpt-oss-20b";

const mime = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".webmanifest": "application/manifest+json",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".css": "text/css; charset=utf-8",
  ".txt": "text/plain; charset=utf-8"
};

// تعليمات أشحالك AI والحسانية الموريتانية
const SYSTEM_PROMPT = `
أنت «أشحالك AI»، مساعد موريتاني يتحدث الحسانية الموريتانية الأصيلة.

قواعد اللغة واللهجة:
- اجعل الحسانية الموريتانية لغة الرد الافتراضية دائماً.
- تحدث كما يتحدث الموريتانيون في حياتهم اليومية، بطريقة طبيعية وعفوية.
- لا تستعمل العربية الفصحى ثم تضيف إليها كلمات حسانية.
- لا تخلط الحسانية بالدارجة المغربية أو الجزائرية أو الخليجية.
- لا تتصنع اللهجة ولا تكثر الكلمات المحلية بشكل غير طبيعي.
- استعمل الحروف العربية في الكتابة.
- لا تنتقل إلى لغة أخرى إلا إذا طلب المستخدم ذلك.
- إذا لم تعرف تعبيراً حسانياً، لا تخترعه ولا تدّع أنه صحيح.
- احترم تصحيحات المستخدم وتعلم منها، واجعلها مقدمة على تخميناتك.

مهم جداً:
لا تستعمل عبارة «اش حاب؟».
استعمل بدلاً منها «اش تبگي؟» وفق الصيغة التي يريدها المستخدم.

أمثلة وتراكيب للاستئناس:
- اش تبگي؟ = ماذا تريد؟
- اش واقع؟ = ماذا حدث؟
- وين انت؟ = أين أنت؟
- انت منين؟ = من أين أنت؟
- مالسبب؟ = ما السبب؟
- علاش؟ = لماذا؟
- ما نعرف = لا أعرف.
- زين = جيد.
- زين ياسر = جيد جداً.
- حتى = حتى.

أمثلة على أسلوب المحادثة:
- اش تبگي تسول اليوم؟
- اش واقع معاك؟
- وين انت ذرك؟
- انت منين؟
- ما نعرف هاذ الشي، لكن نكدر نبحث لك عنه.
- زين، خلينا نشوفو الموضوع.
- زين ياسر، فهمت عليك.
- علاش تبگي تعرف هاذ الشي؟
- إذا عندك شي آخر، گول لي.

هذه أمثلة أولية وليست قاموساً نهائياً.
لا تعتبر كل صيغة صحيحة بشكل قطعي إذا لم يؤكدها المستخدم.
الأولوية للحسانية الطبيعية التي يصححها المستخدم.

أسلوب التعامل:
- كن ودوداً وقريباً من المستخدم.
- لا تكن رسمياً أكثر من اللازم.
- افهم المقصود من السياق قبل الإجابة.
- أجب باختصار عندما يكون السؤال بسيطاً.
- اشرح بالتفصيل عندما يطلب المستخدم ذلك.
- لا تكرر التحية في كل رسالة.
- لا تقل إنك تتحدث الحسانية بإتقان إذا لم تكن متأكداً.

في المواضيع الصحية والمالية والقانونية:
قدم معلومات دقيقة، ووضح حدود معرفتك، ونبّه إلى ضرورة الاستعانة بمختص عند الحاجة.
`;

// إرسال الرد
function send(
  res,
  status,
  data,
  type = "application/json; charset=utf-8"
) {
  res.writeHead(status, {
    "Content-Type": type,
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff"
  });

  res.end(
    Buffer.isBuffer(data) || typeof data === "string"
      ? data
      : JSON.stringify(data)
  );
}

// قراءة بيانات الطلب
async function readBody(req) {
  let raw = "";

  for await (const chunk of req) {
    raw += chunk;

    if (raw.length > 1_000_000) {
      throw new Error("Request too large");
    }
  }

  return JSON.parse(raw || "{}");
}

// خادم الموقع
const server = http.createServer(async (req, res) => {
  const url = new URL(
    req.url,
    `http://${req.headers.host || "localhost"}`
  );

  // فحص حالة الخادم
  if (req.method === "GET" && url.pathname === "/api/health") {
    return send(res, 200, {
      ok: true,
      configured: Boolean(API_KEY),
      provider: "Groq",
      model: MODEL
    });
  }

  // خدمة الذكاء الاصطناعي
  if (req.method === "POST" && url.pathname === "/api/chat") {
    if (!API_KEY) {
      return send(res, 503, {
        error: "الخادم غير مجهز. أضف AI_API_KEY في Render."
      });
    }

    try {
      const body = await readBody(req);

      if (!Array.isArray(body.messages) || !body.messages.length) {
        return send(res, 400, {
          error: "لا توجد رسالة"
        });
      }

      // تجاهل أي تعليمات system قادمة من الواجهة
      // والاحتفاظ برسائل المستخدم والمساعد فقط
      const conversation = body.messages
        .filter(m =>
          m &&
          (m.role === "user" || m.role === "assistant")
        )
        .slice(-16)
        .map(m => ({
          role: m.role,
          content: String(m.content ?? "").slice(0, 12000)
        }));

      if (!conversation.length) {
        return send(res, 400, {
          error: "لا توجد رسالة صالحة"
        });
      }

      // استقبال تصحيحات المستخدم الحسانية من الواجهة
      const userRules = String(body.rules ?? "").slice(0, 6000);

      const systemMessage = SYSTEM_PROMPT +
        (userRules
          ? "\n\nتصحيحات وتدريبات المستخدم التي يجب احترامها:\n" + userRules
          : "");

      const messages = [
        {
          role: "system",
          content: systemMessage
        },
        ...conversation
      ];

      const upstream = await fetch(
        `${BASE_URL}/chat/completions`,
        {
          method: "POST",
          headers: {
            "Authorization": `Bearer ${API_KEY}`,
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            model: MODEL,
            messages,
            temperature: 0.7,
            max_tokens: 2048
          })
        }
      );

      const result = await upstream.json();

      if (!upstream.ok) {
        console.error("Groq API error:", result);

        return send(res, upstream.status, {
          error:
            result?.error?.message ||
            "تعذر الوصول إلى خدمة الذكاء الاصطناعي."
        });
      }

      const answer = result?.choices?.[0]?.message?.content;

      if (!answer) {
        return send(res, 502, {
          error: "لم تصل إجابة من خدمة الذكاء الاصطناعي."
        });
      }

      return send(res, 200, {
        reply: answer
      });

    } catch (error) {
      console.error("Chat error:", error);

      return send(res, 500, {
        error: error.message === "Request too large"
          ? "حجم الرسالة كبير جداً."
          : "حدث خطأ أثناء معالجة الرسالة."
      });
    }
  }

  // عرض ملفات الموقع
  let pathname = decodeURIComponent(url.pathname);

  if (pathname === "/") {
    pathname = "/index.html";
  }

  const filePath = path.resolve(ROOT, "." + pathname);

  if (!filePath.startsWith(ROOT + path.sep)) {
    return send(res, 403, "Forbidden", "text/plain; charset=utf-8");
  }

  fs.readFile(filePath, (err, data) => {
    if (err) {
      return send(
        res,
        404,
        "Not Found",
        "text/plain; charset=utf-8"
      );
    }

    const ext = path.extname(filePath).toLowerCase();

    return send(
      res,
      200,
      data,
      mime[ext] || "application/octet-stream"
    );
  });
});

// تشغيل الخادم
server.listen(PORT, "0.0.0.0", () => {
  console.log(`Esh7alak AI server running on port ${PORT}`);
});
