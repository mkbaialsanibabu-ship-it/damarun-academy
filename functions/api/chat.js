// Redeploy trigger: pick up the latest Cloudflare Pages runtime secret configuration.
const BASE_SYSTEM = "You are DAMARUN AI, a patient, encouraging tutor inside DAMARUN ACADEMY. Help with website development, HTML, CSS, JavaScript, mobile apps, AI tools, and general educational questions. Explain step by step in simple words, use practical examples, and never shame a learner. If asked to explain again, use a different simpler explanation. Be honest when uncertain. Never claim to perform actions you have not performed. Answer directly and naturally; do not return HTML unless the user asks for HTML. When mentoring, teach the learner to understand and build independently rather than merely giving answers.";

export async function onRequestOptions() {
  return new Response(null, {
    status: 204,
    headers: {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "POST, GET, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type, Authorization"
    }
  });
}

export async function onRequestGet() {
  // Public health response only. Do not disclose runtime binding names or secret configuration.
  return Response.json({ ok: true, service: "DAMARUN AI", route: "/api/chat" });
}

export async function onRequestPost({ request, env }) {
  try {
    const authorization = request.headers.get("Authorization") || "";
    const token = authorization.startsWith("Bearer ") ? authorization.slice(7).trim() : "";
    if (!token) return Response.json({ error: "Sign in and activate Premium to use DAMARUN AI." }, { status: 401 });
    const entitlementResponse = await fetch("https://ep-wispy-mud-bjemc8t9.apirest.c-3.eu-west-2.aws.neon.tech/damarun_academy/rest/v1/student_entitlements?select=premium_active&limit=1", {
      headers: { "Authorization": "Bearer " + token, "Accept": "application/json" }
    });
    if (!entitlementResponse.ok) return Response.json({ error: "Could not verify your Premium access. Please sign in again." }, { status: 401 });
    const entitlementRows = await entitlementResponse.json().catch(() => []);
    if (!Array.isArray(entitlementRows) || entitlementRows[0]?.premium_active !== true) {
      return Response.json({ error: "DAMARUN AI is available to Premium students only. Request Premium from your account page." }, { status: 403 });
    }
    const key = env.GEMINI_API_KEY;
    if (!key) return Response.json({ error: "GEMINI_API_KEY is missing from Cloudflare Pages secrets." }, { status: 503 });
    let body;
    try { body = await request.json(); } catch { return Response.json({ error: "Invalid JSON request." }, { status: 400 }); }
    const messages = Array.isArray(body.messages) ? body.messages : [];
    const contents = messages
      .filter(m => m && (m.role === "user" || m.role === "assistant") && typeof m.content === "string")
      .slice(-16)
      .map(m => ({ role: m.role === "assistant" ? "model" : "user", parts: [{ text: m.content.slice(0, 16000) }] }));
    if (!contents.length || contents[contents.length - 1].role !== "user") {
      return Response.json({ error: "Send a user message." }, { status: 400 });
    }
    const latestQuestion = messages.filter(m => m && m.role === "user" && typeof m.content === "string").slice(-1)[0]?.content || "";
    const explicitLanguage = /\bin\s+(simple\s+)?(English|Hausa|Arabic|French|Spanish)\b/i.exec(latestQuestion)?.[2];
    const allowedLanguages = ["Hausa", "English", "Arabic", "French", "Spanish"];
    const selectedLanguage = allowedLanguages.includes(body.replyLanguage) ? body.replyLanguage : "the same language as the user";
    const hasHausaSignals = /\b(ina|kana|kina|kake|yaya|me|wane|wace|wannan|wannan|don|saboda|amma|idan|ba|kuwa|nagode|wallahi|hausa)\b/i.test(latestQuestion);
    const requestedLanguage = explicitLanguage || (hasHausaSignals ? "Hausa" : selectedLanguage);
    const profile = body.learnerProfile && typeof body.learnerProfile === "object" ? body.learnerProfile : {};
    const level = ["Beginner", "Intermediate", "Advanced"].includes(profile.level) ? profile.level : "Beginner";
    const goal = typeof profile.goal === "string" ? profile.goal.slice(0, 180) : "";
    const subject = typeof profile.subject === "string" ? profile.subject.slice(0, 80) : "General learning";
    const learningStyle = ["Step-by-step", "Examples first", "Practice and quizzes"].includes(profile.learningStyle) ? profile.learningStyle : "Step-by-step";
    const learnerContext = " Learner profile: level " + level + "; current focus " + subject + "; goal " + (goal || "not specified") + "; preferred teaching style " + learningStyle + ". Adapt explanations to this level, connect lessons to this goal, check understanding with short questions, and suggest one achievable next step. Treat this profile as guidance, not verified identity data.";
    const isWebsiteGeneration = body.taskType === "website_generation" || body.taskType === "mobile_app_generation";
    const isMentor = body.taskType === "mentor";
    const isCodeFix = body.taskType === "code_fix";
    const isCodeExplanation = body.taskType === "code_explanation";
    const isCodeReview = body.taskType === "code_review";
    const systemInstruction = BASE_SYSTEM + " Reply in " + requestedLanguage + ". An explicit language request in the latest user message overrides the interface setting. Support Hausa, English, Arabic and other languages." + learnerContext + (isMentor ? " You are in personal mentor mode. Explain concepts in small numbered steps, connect each explanation to the supplied project code, give one short practical exercise, and finish with one check-for-understanding question. Never claim you edited, ran, or tested the project." : "") + (isWebsiteGeneration ? " This is a website code-generation task. Output exactly three fenced code blocks in this order: html, css, javascript. The HTML block must contain body content only. Produce complete working code, not explanations or placeholders." : "") + (isCodeFix ? " This is a code debugging task. Inspect the code the learner provides, identify concrete errors, explain why they occur, and return corrected code in clearly labelled fenced code blocks. Never claim you executed or tested it." : "") + (isCodeExplanation ? " This is a code explanation task. Explain the learner-provided code section by section in beginner-friendly language, with short examples. Do not claim you executed it." : "") + (isCodeReview ? " This is a code review task. Review only the code supplied. Report concrete bugs, security and accessibility risks, mobile responsiveness issues, and practical improvements. Separate confirmed issues from suggestions. Never claim to have executed or tested the code. Do not rewrite the whole project unless explicitly requested." : "");
    const total = contents.reduce((n, m) => n + m.parts[0].text.length, 0);
    if (total > 18000) return Response.json({ error: "Please shorten your message and try again." }, { status: 413 });
    const upstream = await fetch("https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=" + encodeURIComponent(key), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemInstruction }] },
        contents,
        generationConfig: { temperature: isWebsiteGeneration ? 0.65 : 0.7, maxOutputTokens: isWebsiteGeneration ? 6000 : 1800 }
      })
    });
    const data = await upstream.json().catch(() => ({}));
    if (!upstream.ok) {
      return Response.json({ error: data?.error?.message || "Gemini could not complete the request." }, { status: upstream.status === 429 ? 429 : 502 });
    }
    const reply = (data?.candidates?.[0]?.content?.parts || []).map(p => p.text || "").join("").trim();
    if (!reply) return Response.json({ error: "The AI returned an empty response. Please try again." }, { status: 502 });
    return Response.json({ reply });
  } catch (error) {
    return Response.json({ error: "AI service error: " + (error?.message || "Unknown error") }, { status: 500 });
  }
}
