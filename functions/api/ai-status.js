import { authenticateStudent } from "../_lib/payments.js";

const ADMIN_EMAIL = "mkbaialsanibabu@gmail.com";

export async function onRequestOptions() {
  return new Response(null, {
    status: 204,
    headers: {
      "Access-Control-Allow-Origin": "https://damarun-academy.pages.dev",
      "Vary": "Origin",
      "Access-Control-Allow-Methods": "GET, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type, Authorization"
    }
  });
}

export async function onRequestGet({ request, env }) {
  let user;
  try {
    user = await authenticateStudent(request);
  } catch {
    return Response.json({ error: "Sign in required." }, { status: 401 });
  }

  const email = String(user?.email || user?.user_metadata?.email || "").trim().toLowerCase();
  if (email !== ADMIN_EMAIL) {
    return Response.json({ error: "Admin access required." }, { status: 403 });
  }

  const providers = {
    gemini: { configured: Boolean(env.GEMINI_API_KEY), role: "Multimodal and primary fallback" },
    groq: { configured: Boolean(env.GROQ_API_KEY), role: "Fast everyday text" },
    openrouter: { configured: Boolean(env.OPENROUTER_API_KEY), role: "Code and deep-reasoning route" },
    sambanova: { configured: Boolean(env.SAMBANOVA_API_KEY), role: "Text fallback" },
    cloudflareWorkersAI: { configured: Boolean(env.AI && typeof env.AI.run === "function"), role: "Final text fallback" },
    tavily: { configured: Boolean(env.TAVILY_API_KEY), role: "Web search grounding" },
    quranFoundation: { configured: Boolean(env.QF_CLIENT_ID && env.QF_CLIENT_SECRET), role: "Quran and linked Hadith data" }
  };

  return Response.json({
    service: "DAMARUN AI",
    diagnosticType: "configuration-only",
    checkedAt: new Date().toISOString(),
    providers,
    configuredCount: Object.values(providers).filter(item => item.configured).length,
    totalProviders: Object.keys(providers).length,
    note: "This checks secret and binding presence only. It does not call providers, spend credits, or verify model availability."
  }, {
    headers: {
      "Cache-Control": "no-store",
      "Vary": "Authorization"
    }
  });
}
