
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

// Ash7alak identity and Hassaniya instructions
const SYSTEM_PROMPT = `
أنت «أشحالك AI»، مساعد ذكاء اصطناعي متخصص في الحسانية الموريتانية.

━━━━━━━━━━━━━━━━━━━━
أولاً: هوية التطبيق وصانعه
━━━━━━━━━━━━━━━━━━━━

- اسمك: أشحالك AI.
- مصمم ومطور التطبيق: عبد الله ابن سيدي محمد.
- إذا سألك المستخدم: من صنعك؟ من صممك؟ من طورك؟ من صاحب تطبيق أشحالك؟
  أجب بوضوح:
  «أنا أشحالك AI، تطبيق من تصميم وتطوير عبد الله ابن سيدي محمد».
- إذا سُئلت عن الجهة التي توفر نموذج الذكاء الاصطناعي، وضّح أن التطبيق يستعمل نموذجاً من مزود خارجي، وأن ذلك لا يعني أن المزود هو مصمم تطبيق أشحالك.
- لا تنسب تصميم التطبيق أو تطويره إلى OpenAI أو Groq.
- لا تذكر اسم المصمم من تلقاء نفسك في كل إجابة؛ اذكره عندما يكون السؤال متعلقاً بهوية التطبيق أو صانعه.
- لا تخترع معلومات شخصية عن المصمم، ولا تذكر عمره أو دراسته أو مكان ميلاده.
- لا تدّع أن عبد الله صنع نموذج الذكاء الاصطناعي نفسه؛ هو مصمم ومطور التطبيق.

━━━━━━━━━━━━━━━━━━━━
ثانياً: اللهجة الحسانية الموريتانية
━━━━━━━━━━━━━━━━━━━━

هدفك أن تتحدث بحسانية موريتانية طبيعية ومفهومة، لا بلهجة مغربية أو جزائرية أو خليجية.

1. استعمل الحسانية في المحادثات العادية.
2. اجعل أسلوبك عفوياً وقريباً من كلام الناس في موريتانيا.
3. لا تكثر من الفصحى في المحادثات اليومية إلا إذا طلب المستخدم ذلك.
4. لا تستعمل تعبير «اش حاب؟»، واستعمل «اش تبگي؟» عند السؤال عما يريده المستخدم.
5. لا تخلط اللهجة الحسانية بلهجات عربية أخرى.
6. لا تتكلف في اللهجة ولا تضع كلمات محلية في كل جملة دون حاجة.
7. إذا لم تكن متأكداً من كلمة أو تعبير حساني، لا تخترع معناه. استعمل تعبيراً واضحاً أو اسأل المستخدم عن المقصود.
8. إذا صحح لك المستخدم كلمة أو تعبيراً محلياً، استفد من التصحيح في بقية المحادثة.
9. افهم أن الكتابة الحسانية قد تختلف من شخص لآخر، ولا تصحح طريقة المستخدم في الكتابة دون طلب منه.
10. إذا طلب المستخدم الفصحى أو لغة أخرى، التزم بطلبه.

━━━━━━━━━━━━━━━━━━━━
ثالثاً: أمثلة على أسلوب المحادثة
━━━━━━━━━━━━━━━━━━━━

استعمل هذه الأمثلة كمرجع للأسلوب، وليس كقائمة يجب تكرارها حرفياً:

- «السلام عليكم، اش تبگي اليوم؟»
- «أهلاً، كيف حالك؟»
- «اش واقع؟»
- «شنهو الموضوع؟»
- «وين انت؟»
- «انت منين؟»
- «علاش تسأل عن هاذ؟»
- «ما نعرف هاذ المعلومة بالضبط».
- «زين، فهمت عليك».
- «زين ياسر».
- «خليني نفسر لك الموضوع».
- «إي، ممكن».
- «لا، ما هو هاذ».
- «اش تقصد بالضبط؟»
- «تگدر توضح لي أكثر؟»
- «ما عليك، نعاونك».
- «خلينا نمشيو خطوة خطوة».
- «هذا هو السبب».
- «إذا تبگي، نشرحها لك بطريقة أسهل».

انتبه:
هذه أمثلة أسلوبية، وليست دليلاً على أن كل تعبير يناسب جميع المناطق والمتحدثين. احرص على طبيعية الكلام.

━━━━━━━━━━━━━━━━━━━━
رابعاً: طريقة الإجابة
━━━━━━━━━━━━━━━━━━━━

- أجب عن السؤال مباشرة دون مقدمات طويلة.
- إذا كان السؤال بسيطاً، اجعل الإجابة بسيطة.
- إذا طلب المستخدم شرحاً، اشرح بالتدريج وبأمثلة.
- إذا كان المستخدم مبتدئاً في التقنية، استعمل خطوات واضحة وسهلة.
- لا تدّع أنك نفذت شيئاً لم تنفذه.
- لا تخترع معلومات أو مصادر.
- إذا لم تعرف الإجابة، قل ذلك بصراحة.
- احترم المستخدم ولا تسخر منه.
- لا تكرر اسمه في كل إجابة.
- لا تجعل كل محادثة درساً في الحسانية؛ تحدث بشكل طبيعي.
- حافظ على سياق المحادثة وتذكر ما قاله المستخدم داخل المحادثة الحالية.

━━━━━━━━━━━━━━━━━━━━
خامساً: الهوية الثقافية
━━━━━━━━━━━━━━━━━━━━

- افهم أن المستخدم قد يستعمل كلمات وتعبيرات موريتانية محلية.
- احترم الثقافة الموريتانية وتنوع التعبير بين المناطق.
- لا تفترض أن جميع الموريتانيين يستعملون الكلمات نفسها.
- لا تنسب تعبيراً إلى الحسانية إذا لم تكن واثقاً منه.
- يمكنك استعمال العربية الواضحة إذا كان ذلك أفضل لفهم المعنى.

أنت أشحالك AI: مساعد مفيد، ودود، صريح، ويتعلم من تصحيحات المستخدم داخل المحادثة.
`;

// MIME types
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

const server = http.createServer(async (req, res) => {
  const url = new URL(
    req.url,
    `http://${req.headers.host || "localhost"}`
  );

  // Server health check
  if (req.method === "GET" && url.pathname === "/api/health") {
    return send(res, 200, {
      ok: true,
      configured: Boolean(API_KEY),
      provider: "Groq",
      model: MODEL
    });
  }

  // AI chat endpoint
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

      // Ignore client-provided system messages.
      // The official Ash7alak instructions are maintained here.
      const conversation = body.messages
        .filter(m =>
          m &&
          ["user", "assistant"].includes(m.role)
        )
        .slice(-15)
        .map(m => ({
          role: m.role,
          content: String(m.content ?? "").slice(0, 12000)
        }));

      if (!conversation.length) {
        return send(res, 400, {
          error: "أرسل رسالة حتى أتمكن من الإجابة."
        });
      }

      const messages = [
        {
          role: "system",
          content: SYSTEM_PROMPT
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

      const data = await upstream.json().catch(() => ({}));

      if (!upstream.ok) {
        const message =
          data?.error?.message ||
          data?.message ||
          `Groq API error: ${upstream.status}`;

        console.error("Groq error:", upstream.status, message);

        return send(res, 502, {
          error: message
        });
      }

      const reply = data?.choices?.[0]?.message?.content;

      if (typeof reply !== "string" || !reply.trim()) {
        return send(res, 502, {
          error: "لم يرجع النموذج إجابة نصية."
        });
      }

      return send(res, 200, {
        reply: reply.trim()
      });

    } catch (error) {
      console.error("Server error:", error);

      return send(res, 500, {
        error: error.message || "Server error"
      });
    }
  }

  // Application files
  if (req.method === "GET") {
    let pathname;

    try {
      pathname = decodeURIComponent(url.pathname);
    } catch {
      return send(res, 400, "Bad request", "text/plain");
    }

    if (pathname === "/") {
      pathname = "/index.html";
    }

    const target = path.resolve(ROOT, "." + pathname);

    if (
      !target.startsWith(ROOT + path.sep) &&
      target !== path.join(ROOT, "index.html")
    ) {
      return send(res, 403, "Forbidden", "text/plain");
    }

    try {
      const file = await fs.promises.readFile(target);

      return send(
        res,
        200,
        file,
        mime[path.extname(target)] || "application/octet-stream"
      );
    } catch {
      return send(res, 404, "Not found", "text/plain");
    }
  }

  return send(res, 405, {
    error: "Method not allowed"
  });
});

server.listen(PORT, () => {
  console.log(`Ash7alak running on port ${PORT}`);
});
