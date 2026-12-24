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
    const premiumActive = Array.isArray(entitlementRows) && entitlementRows[0]?.premium_active === true;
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
    const total = contents.reduce((n, m) => n + m.parts[0].text.length, 0);
    if (total > 18000) return Response.json({ error: "Please shorten your message and try again." }, { status: 413 });
    const rawAttachments = Array.isArray(body.attachments) ? body.attachments : [];
    if (rawAttachments.length > 5) return Response.json({ error: "Attach up to 5 files per message." }, { status: 400 });
    const allowedMimeTypes = new Set(["image/jpeg", "image/png", "image/webp", "image/gif", "application/pdf"]);
    let attachmentBytes = 0;
    const attachments = [];
    for (const file of rawAttachments) {
      if (!file || typeof file.data !== "string" || !allowedMimeTypes.has(file.mimeType)) {
        return Response.json({ error: "Only JPG, PNG, WEBP, GIF and PDF files are supported." }, { status: 400 });
      }
      const bytes = Math.floor(file.data.length * 3 / 4);
      attachmentBytes += bytes;
      if (!file.data || file.data.length > 11000000 || !/^[A-Za-z0-9+/]+={0,2}$/.test(file.data)) {
        return Response.json({ error: "One of the files is invalid or too large. Maximum 8 MB per file." }, { status: 400 });
      }
      if (bytes > 8 * 1024 * 1024 || attachmentBytes > 15 * 1024 * 1024) {
        return Response.json({ error: "Maximum 8 MB per file and 15 MB total per message." }, { status: 413 });
      }
      attachments.push({ name: String(file.name || "attachment").slice(0, 120), mimeType: file.mimeType, data: file.data });
    }
    const imageCount = attachments.filter(file => file.mimeType.startsWith("image/")).length;
    let imageQuota = null;
    if (imageCount && !premiumActive) {
      const quotaResponse = await fetch("https://ep-wispy-mud-bjemc8t9.apirest.c-3.eu-west-2.aws.neon.tech/damarun_academy/rest/v1/rpc/consume_ai_image_upload", {
        method: "POST",
        headers: { "Authorization": "Bearer " + token, "Content-Type": "application/json", "Accept": "application/json" },
        body: JSON.stringify({ p_count: imageCount })
      });
      if (!quotaResponse.ok) return Response.json({ error: "Could not verify your free image allowance. Please try again." }, { status: 503 });
      imageQuota = await quotaResponse.json().catch(() => null);
      if (!imageQuota || imageQuota.allowed !== true) {
        return Response.json({ error: "You've used your 10 free images for the last 24 hours. Please wait for your allowance to reset or upgrade to Premium.", imageQuota }, { status: 429 });
      }
    }
    if (attachments.length) {
      const attachmentIntro = attachments.map((file, index) => "Attached file " + (index + 1) + ": " + file.name).join("\\n");
      contents[contents.length - 1].parts.push({ text: "The learner attached these files. Inspect their contents and answer the user's request.\\n" + attachmentIntro });
      for (const file of attachments) contents[contents.length - 1].parts.push({ inlineData: { mimeType: file.mimeType, data: file.data } });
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
    const asksForWebsite = /\b(website|web\s*app|web\s*site|yanar\s*gizo|shafin\s*web|site\s*na)\b/i.test(latestQuestion);
    const isWebsiteGeneration = body.taskType === "website_generation" || asksForWebsite;
    const isMobileAppGeneration = body.taskType === "mobile_app_generation" && !asksForWebsite;
    const isMentor = body.taskType === "mentor";
    const isCodeFix = body.taskType === "code_fix";
    const isCodeExplanation = body.taskType === "code_explanation";
    const isCodeReview = body.taskType === "code_review";
    const systemInstruction = BASE_SYSTEM + " Reply in " + requestedLanguage + ". An explicit language request in the latest user message overrides the interface setting. Support Hausa, English, Arabic and other languages." + learnerContext + (isMentor ? " You are in personal mentor mode. Explain concepts in small numbered steps, connect each explanation to the supplied project code, give one short practical exercise, and finish with one check-for-understanding question. Never claim you edited, ran, or tested the project." : "") + (isWebsiteGeneration ? " You are now in BUILD MODE, not tutoring mode. The learner explicitly wants a WEBSITE/WEB APP, so this overrides any earlier Mobile App Builder or Flutter preset. Build the requested website immediately; do not ask about Flutter, installing software, or using a computer. Ask at most one essential question only if a missing fact makes implementation impossible; otherwise choose sensible defaults and proceed. Output exactly three complete, runnable fenced code blocks in this order: html, css, javascript. The HTML block must contain body content only. Include polished responsive UI, working interactions, validation, and realistic sample data. Do not use placeholders such as TODO. For bank transfer, NEVER invent or display a plausible-looking bank name, account number, account holder, payment reference, or real payment instructions. If the owner has not supplied verified bank details, show unmistakable placeholders such as [BANK NAME], [ACCOUNT NUMBER], and [ACCOUNT NAME], labelled NOT CONFIGURED — DO NOT SEND MONEY. Never use fictional details like a sample bank account as if it were real. Keep every order in Pending Payment / Pending Admin Verification until an authorized server-side admin verifies it. A front-end button must NEVER claim payment verified, order completed, or data delivered; do not simulate an admin approval as a real fulfilment. Do not expose an admin queue or customer data to ordinary visitors. Do not use browser-only arrays/localStorage as a secure order database or admin system. Do not claim live VTU/data delivery, bank integration, deployment, persistence, or backend security unless the required provider/API, persistent database, authenticated admin backend, and server-side verification are actually supplied. If these integrations are missing, clearly label the result FRONT-END PROTOTYPE and state exactly what is not connected. Never call three front-end code snippets a production-ready complete VTU business. Build the best safe customer-facing prototype possible and explain that production launch requires verified bank details, a real VTU API, persistent backend storage, and protected admin verification. Explain briefly after the code what is functional and what external integration remains. If earlier conversation messages contain an existing project, apply the latest requested changes while returning all three complete updated code blocks." : "") + (isCodeFix ? " This is a code debugging task. Inspect the code the learner provides, identify concrete errors, explain why they occur, and return corrected code in clearly labelled fenced code blocks. Never claim you executed or tested it." : "") + (isCodeExplanation ? " This is a code explanation task. Explain the learner-provided code section by section in beginner-friendly language, with short examples. Do not claim you executed it." : "") + (isMobileAppGeneration ? " This is a mobile application development task. Prefer Flutter and Dart unless the learner specifies another stack. First provide a concise project structure, then provide complete code for each required file in separately labelled fenced code blocks (include file paths as headings). Include setup and run instructions. Do not output HTML/CSS/JavaScript unless the learner requests a web app. Never claim to have compiled or tested the app." : "") + (isCodeReview ? " This is a code review task. Review only the code supplied. Report concrete bugs, security and accessibility risks, mobile responsiveness issues, and practical improvements. Separate confirmed issues from suggestions. Never claim to have executed or tested the code. Do not rewrite the whole project unless explicitly requested." : "");
    const geminiUrl = "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=" + encodeURIComponent(key);
    const geminiPayload = {
      systemInstruction: { parts: [{ text: systemInstruction }] },
      contents,
      generationConfig: { temperature: (isWebsiteGeneration || isMobileAppGeneration) ? 0.65 : 0.7, maxOutputTokens: (isWebsiteGeneration || isMobileAppGeneration) ? 6000 : 1800 }
    };
    let upstream;
    let data = {};
    // Gemini may briefly return 429/503 during demand spikes. Retry twice before showing an error.
    for (let attempt = 0; attempt < 3; attempt++) {
      upstream = await fetch(geminiUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(geminiPayload)
      });
      data = await upstream.json().catch(() => ({}));
      if (upstream.ok || ![429, 500, 503].includes(upstream.status) || attempt === 2) break;
      await new Promise(resolve => setTimeout(resolve, 700 * (attempt + 1)));
    }
    if (!upstream.ok) {
      const busy = [429, 500, 503].includes(upstream.status);
      return Response.json({
        error: busy
          ? "Gemini AI is temporarily busy. Your message is safe; please tap Send again in a moment."
          : (data?.error?.message || "Gemini could not complete the request.")
      }, { status: busy ? 503 : 502 });
    }
    const reply = (data?.candidates?.[0]?.content?.parts || []).map(p => p.text || "").join("").trim();
    if (!reply) return Response.json({ error: "The AI returned an empty response. Please try again." }, { status: 502 });
    return Response.json({ reply, imageQuota: imageQuota || (premiumActive && imageCount ? { allowed: true, unlimited: true } : null) });
  } catch (error) {
    return Response.json({ error: "AI service error: " + (error?.message || "Unknown error") }, { status: 500 });
  }
}
