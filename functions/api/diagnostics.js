import { authenticateStudent } from "../_lib/payments.js";

const ADMIN_EMAIL = "mkbaialsanibabu@gmail.com";
const json = (data, status = 200) => Response.json(data, {
  status,
  headers: { "Cache-Control": "no-store", "Pragma": "no-cache" }
});

async function probe(name, configured, run) {
  if (!configured) return { name, status: "not_configured" };
  const started = Date.now();
  try {
    const result = await run();
    return {
      name,
      status: result.ok ? "working" : "error",
      httpStatus: result.status,
      latencyMs: Date.now() - started
    };
  } catch (error) {
    return {
      name,
      status: "error",
      latencyMs: Date.now() - started,
      error: error?.name === "TimeoutError" ? "timeout" : "connection_failed"
    };
  }
}

export async function onRequestPost({ request, env }) {
  try {
    const user = await authenticateStudent(request);
    if ((user.email || "").toLowerCase() !== ADMIN_EMAIL) {
      return json({ error: "Administrator access required." }, 403);
    }

    const checks = await Promise.all([
      probe("Gemini", Boolean(env.GEMINI_API_KEY), async () => fetch(
        "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent?key=" + encodeURIComponent(env.GEMINI_API_KEY),
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ contents: [{ parts: [{ text: "Reply with OK." }] }], generationConfig: { maxOutputTokens: 8 } }),
          signal: AbortSignal.timeout(10000)
        }
      )),
      probe("Groq", Boolean(env.GROQ_API_KEY), async () => fetch("https://api.groq.com/openai/v1/chat/completions", {
        method: "POST",
        headers: { Authorization: "Bearer " + env.GROQ_API_KEY, "Content-Type": "application/json" },
        body: JSON.stringify({ model: "openai/gpt-oss-120b", messages: [{ role: "user", content: "Reply with OK." }], max_completion_tokens: 8, stream: false }),
        signal: AbortSignal.timeout(10000)
      })),
      probe("OpenRouter GLM", Boolean(env.OPENROUTER_API_KEY), async () => fetch("https://openrouter.ai/api/v1/chat/completions", {
        method: "POST",
        headers: { Authorization: "Bearer " + env.OPENROUTER_API_KEY, "Content-Type": "application/json", "HTTP-Referer": "https://damarun-academy.pages.dev", "X-Title": "DAMARUN AI diagnostics" },
        body: JSON.stringify({ model: "z-ai/glm-5.3:free", messages: [{ role: "user", content: "Reply with OK." }], max_tokens: 8, stream: false }),
        signal: AbortSignal.timeout(10000)
      })),
      probe("SambaNova", Boolean(env.SAMBANOVA_API_KEY), async () => fetch("https://api.sambanova.ai/v1/chat/completions", {
        method: "POST",
        headers: { Authorization: "Bearer " + env.SAMBANOVA_API_KEY, "Content-Type": "application/json" },
        body: JSON.stringify({ model: "gpt-oss-120b", messages: [{ role: "user", content: "Reply with OK." }], max_tokens: 8, stream: false }),
        signal: AbortSignal.timeout(10000)
      })),
      probe("Cloudflare Workers AI", Boolean(env.AI), async () => {
        await env.AI.run("@cf/meta/llama-4-scout-17b-16e-instruct", {
          messages: [{ role: "user", content: "Reply with OK." }],
          max_tokens: 8
        });
        return { ok: true, status: 200 };
      }),
      probe("Tavily Search", Boolean(env.TAVILY_API_KEY), async () => fetch("https://api.tavily.com/search", {
        method: "POST",
        headers: { Authorization: "Bearer " + env.TAVILY_API_KEY, "Content-Type": "application/json" },
        body: JSON.stringify({ query: "DAMARUN diagnostics test", topic: "general", search_depth: "basic", max_results: 1 }),
        signal: AbortSignal.timeout(10000)
      })),
      probe("Quran Foundation", Boolean(env.QF_CLIENT_ID && env.QF_CLIENT_SECRET), async () => {
        const basic = btoa(env.QF_CLIENT_ID + ":" + env.QF_CLIENT_SECRET);
        return fetch("https://oauth2.quran.foundation/oauth2/token", {
          method: "POST",
          headers: { Authorization: "Basic " + basic, "Content-Type": "application/x-www-form-urlencoded" },
          body: "grant_type=client_credentials&scope=content.quran.read",
          signal: AbortSignal.timeout(10000)
        });
      })
    ]);

    return json({
      ok: true,
      testedAt: new Date().toISOString(),
      note: "Only provider status and response time are returned. API keys and provider error bodies are never exposed.",
      checks
    });
  } catch (error) {
    const message = error?.message || "Diagnostics could not run.";
    return json({ error: /sign in|session|invalid/i.test(message) ? "Please sign in again." : "Administrator verification failed." }, 401);
  }
}
