// DAMARUN AI Image Generator — server-side Gemini image generation.
const ALLOWED_ORIGIN = "https://damarun-academy.pages.dev";

export async function onRequestOptions() {
  return new Response(null, { status: 204, headers: {
    "Access-Control-Allow-Origin": ALLOWED_ORIGIN,
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization"
  }});
}

export async function onRequestPost({ request, env }) {
  try {
    const authorization = request.headers.get("Authorization") || "";
    const token = authorization.startsWith("Bearer ") ? authorization.slice(7).trim() : "";
    if (!token) return Response.json({ error: "Sign in and activate Premium to generate images." }, { status: 401 });

    const entitlementResponse = await fetch("https://ep-wispy-mud-bjemc8t9.apirest.c-3.eu-west-2.aws.neon.tech/damarun_academy/rest/v1/student_entitlements?select=premium_active&limit=1", {
      headers: { "Authorization": "Bearer " + token, "Accept": "application/json" }
    });
    if (!entitlementResponse.ok) return Response.json({ error: "Could not verify your Premium access. Please sign in again." }, { status: 401 });
    const entitlementRows = await entitlementResponse.json().catch(() => []);
    if (!Array.isArray(entitlementRows) || entitlementRows[0]?.premium_active !== true) {
      return Response.json({ error: "DAMARUN AI Image Generator is available to Premium students only." }, { status: 403 });
    }

    const key = env.GEMINI_API_KEY;
    if (!key) return Response.json({ error: "GEMINI_API_KEY is missing from Cloudflare Pages secrets." }, { status: 503 });

    let body;
    try { body = await request.json(); } catch {
      return Response.json({ error: "Invalid JSON request." }, { status: 400 });
    }
    const prompt = typeof body.prompt === "string" ? body.prompt.trim().slice(0, 1200) : "";
    if (!prompt) return Response.json({ error: "Describe the image you want to create." }, { status: 400 });

    const upstream = await fetch("https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-image:generateContent?key=" + encodeURIComponent(key), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ role: "user", parts: [{ text: "Create one polished, realistic, high-quality image based on this description. Do not add captions, watermarks, logos, or text unless explicitly requested. Description: " + prompt }] }],
        generationConfig: { responseModalities: ["IMAGE"], imageConfig: { aspectRatio: "1:1" } }
      })
    });
    const data = await upstream.json().catch(() => ({}));
    if (!upstream.ok) {
      const message = data?.error?.message || "Gemini image generation failed.";
      return Response.json({ error: message }, { status: upstream.status === 429 ? 429 : 502 });
    }

    const parts = data?.candidates?.[0]?.content?.parts || [];
    const imagePart = parts.find(part => part.inlineData?.data && /^image\/(png|jpeg|webp)$/i.test(part.inlineData.mimeType || ""));
    if (!imagePart) return Response.json({ error: "The image model did not return an image. Please try a clearer prompt." }, { status: 502 });
    return Response.json({ image: imagePart.inlineData.data, mimeType: imagePart.inlineData.mimeType || "image/png" });
  } catch (error) {
    return Response.json({ error: "Image service error: " + (error?.message || "Unknown error") }, { status: 500 });
  }
}
