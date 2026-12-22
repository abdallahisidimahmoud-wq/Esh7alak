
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

function send(res, status, data, type = "application/json; charset=utf-8") {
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
