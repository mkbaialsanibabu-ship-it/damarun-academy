import { authenticateStudent } from "../_lib/payments.js";

export async function onRequestPost({ request, env }) {
  try {
    let user;
    try {
      user = await authenticateStudent(request);
    } catch {
      return Response.json({ error: "Your session is invalid or expired. Please sign in again." }, { status: 401 });
    }

    const authorization = request.headers.get("Authorization") || "";
    const token = authorization.startsWith("Bearer ") ? authorization.slice(7).trim() : "";
    if (!token || !user?.id) {
      return Response.json({ error: "Sign in with Google to use DAMARUN Video Studio." }, { status: 401 });
    }
    if (!env.AI || typeof env.AI.run !== "function") {
      return Response.json({ error: "The video engine is not connected to this deployment yet." }, { status: 503 });
    }

    const entitlementResponse = await fetch(
      "https://ep-wispy-mud-bjemc8t9.apirest.c-3.eu-west-2.aws.neon.tech/damarun_academy/rest/v1/student_entitlements?select=premium_active&limit=1",
      { headers: { Authorization: "Bearer " + token, Accept: "application/json" } }
    );
    if (!entitlementResponse.ok) {
      return Response.json({ error: "Could not verify your account. Please sign in again." }, { status: 401 });
    }
    const rows = await entitlementResponse.json().catch(() => []);
    if (!Array.isArray(rows) || rows[0]?.premium_active !== true) {
      return Response.json({ error: "AI Video Generator is currently available to Premium students only because each video has a provider cost. Upgrade to Premium to use it." }, { status: 403 });
    }

    let body;
    try { body = await request.json(); }
    catch { return Response.json({ error: "Invalid request." }, { status: 400 }); }

    const prompt = typeof body.prompt === "string" ? body.prompt.trim() : "";
    if (!prompt || prompt.length > 1800) {
      return Response.json({ error: "Write a video prompt between 1 and 1,800 characters." }, { status: 400 });
    }

    const ratio = ["16:9", "9:16", "1:1"].includes(body.ratio) ? body.ratio : "16:9";
    const resolution = body.resolution === "768P" ? "768P" : "480P";
    const imageUrl = typeof body.imageUrl === "string" ? body.imageUrl.trim() : "";
    if (imageUrl) {
      let parsed;
      try { parsed = new URL(imageUrl); } catch { return Response.json({ error: "Enter a valid public image URL." }, { status: 400 }); }
      const host = parsed.hostname.toLowerCase();
      if (parsed.protocol !== "https:" || !host || host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local") ||
          /^(127\.|10\.|192\.168\.|169\.254\.|0\.)/.test(host) || host === "::1" || host.startsWith("fc") || host.startsWith("fe80")) {
        return Response.json({ error: "Use a public HTTPS image link. Private or local addresses are not allowed." }, { status: 400 });
      }
      if (!/\.(png|jpe?g|webp)(?:$|[?#])/i.test(parsed.pathname + parsed.search)) {
        return Response.json({ error: "The link should point directly to a JPG, PNG or WEBP image." }, { status: 400 });
      }
    }

    // MiniMax H3 Highspeed supports first-frame image-to-video as well
    // as text-to-video. Five seconds is fixed server-side to control cost.
    const content = [{ type: "text", text: prompt }];
    if (imageUrl) content.push({
      type: "image_url",
      image_url: { url: imageUrl },
      role: "first_frame"
    });
    const result = await env.AI.run("minimax/h3-highspeed", {
      content,
      duration: 5,
      ratio: imageUrl ? "adaptive" : ratio,
      resolution
    });

    const task = result?.task || result;
    const videoUrl = task?.content?.url || task?.result?.video || result?.video || null;
    const state = String(task?.status || result?.state || "").toLowerCase();
    if (!videoUrl || (state && !["succeeded", "completed", "success"].includes(state))) {
      return Response.json({
        error: state === "failed" ? "The video provider could not complete this request. Please try a different prompt." : "The video is not ready yet. Please try again in a moment."
      }, { status: 502 });
    }

    return Response.json({
      ok: true,
      mode: imageUrl ? "image-to-video" : "text-to-video",
      videoUrl,
      model: "MiniMax H3 Highspeed",
      duration: 5,
      ratio,
      resolution
    });
  } catch (error) {
    const message = String(error?.message || "");
    const unavailable = /billing|payment|credit|quota|limit|not enabled|unauthorized/i.test(message);
    return Response.json({
      error: unavailable
        ? "The video provider is not enabled or its AI billing balance is unavailable. The administrator must enable the provider billing before video generation can work."
        : "DAMARUN could not generate this video right now. Please try again with a simpler prompt."
    }, { status: unavailable ? 503 : 502 });
  }
}
