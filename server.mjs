import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 3000);

// Groq API settings
const API_KEY = process.env.AI_API_KEY;
const BASE_URL = (
  process.env.AI_BASE_URL || "https://api.groq.com/openai/v1"
).replace(/\/+$/, "");

const MODEL = process.env.AI_MODEL || "llama-3.3-70b-versatile";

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

  // Health check
  if (req.method === "GET" && url.pathname === "/api/health") {
    return send(res, 200, {
      ok: true,
      configured: Boolean(API_KEY),
      provider: "Groq",
      model: MODEL
    });
  }

  // AI chat
  if (req.method === "POST" && url.pathname === "/api/chat") {
    if (!API_KEY) {
      return send(res, 503, {
        error: "الخادم غير مجهز بعد. أضف AI_API_KEY في إعدادات البيئة."
      });
    }

    try {
      const body = await readBody(req);

      if (!Array.isArray(body.messages) || !body.messages.length) {
        return send(res, 400, {
          error: "لا توجد رسالة"
        });
      }

      const messages = body.messages.slice(-16).map(m => ({
        role: ["system", "user", "assistant"].includes(m.role)
          ? m.role
          : "user",
        content: String(m.content ?? "").slice(0, 12000)
      }));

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
            temperature: 0.7
          })
        }
      );

      const data = await upstream.json().catch(() => ({}));

      if (!upstream.ok) {
        const msg =
          data?.error?.message ||
          `Groq returned status ${upstream.status}`;

        console.error("Groq API error:", upstream.status, msg);

        return send(res, 502, {
          error: msg
        });
      }

      const reply = data?.choices?.[0]?.message?.content;

      if (typeof reply !== "string" || !reply.trim()) {
        return send(res, 502, {
          error: "النموذج لم يرجع إجابة نصية"
        });
      }

      return send(res, 200, {
        reply: reply.trim()
      });

    } catch (err) {
      console.error("Chat server error:", err);

      return send(res, 500, {
        error: err.message || "Server error"
      });
    }
  }

  // Serve application files
  if (req.method === "GET") {
    let pathname = decodeURIComponent(url.pathname);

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
      const data = await fs.promises.readFile(target);

      return send(
        res,
        200,
        data,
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
