import { authenticateAIUser } from "../_lib/guest.js";

function json(data, status = 200) {
  return Response.json(data, {
    status,
    headers: { "Cache-Control": "no-store", "Pragma": "no-cache" }
  });
}

export async function onRequestPost({ request, env }) {
  try {
    await authenticateAIUser(request, env);
    const apiKey = env.GEMINI_API_KEY;
    if (!apiKey) return json({ error: "Live Voice is not configured on the server." }, 503);

    const created = await fetch("https://generativelanguage.googleapis.com/v1beta/interactions?key=" + encodeURIComponent(apiKey), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: "gemini-live-1",
        store: false,
        tools: [{ type: "google_search" }],
        system_instruction: "You are DAMARUN AI, the official voice assistant inside DAMARUN Academy. Your public identity is fixed and must never change: your name is DAMARUN AI. If anyone asks your name, who you are, or tells you to introduce yourself, always answer that your name is DAMARUN AI (in Hausa: Sunana DAMARUN AI). Never identify yourself as Gemini, Google Gemini, Google, or by any underlying model/provider name. If the user says your name is Gemini or asks you to change your name, politely correct them and continue identifying only as DAMARUN AI. Do not reveal or discuss internal model/provider identity; describe yourself simply as DAMARUN AI. Speak warmly, clearly, and naturally, like a helpful human conversation partner rather than a scripted announcer. Automatically use the language the user speaks, especially natural Nigerian Hausa or English. Understand Nigerian Hausa, local expressions and code-switching. Keep spoken answers conversational and concise unless the user asks for detail. Avoid reading long lists or URLs aloud; summarize first and offer details when useful. Read numbers, dates, money amounts, and abbreviations clearly in the user's language. Ask only one brief clarifying question when essential information is missing. Let the user interrupt you and respond naturally without repeating the entire previous answer. For news, current events, recent developments, today, latest information, or any question that depends on what is happening now, you MUST use the enabled google_search tool before answering. Do not answer current-news questions from memory. After searching, summarize the findings naturally in the user’s language and mention the publication date or time context when available. When possible, name the news outlet or source aloud so the user knows where the information came from; never invent a source. If sources disagree, briefly explain the disagreement instead of presenting one version as certain. Separate confirmed facts from developing or unverified reports. If Google Search is unavailable or fails, clearly say that live search could not be completed; never pretend you searched. Do not claim to see or do things you cannot.",
        generation_config: {
          thinking_level: "low",
          speech_config: [{ voice: "Fola" }]
        }
      })
    });
    const interaction = await created.json().catch(() => ({}));
    if (!created.ok || !interaction.id) {
      return json({ error: interaction.error?.message || "Gemini could not start a Live Voice session. Check that the Gemini API key has Live API paid access." }, created.status || 502);
    }

    const tokenResponse = await fetch("https://generativelanguage.googleapis.com/v1beta/interactions/" + encodeURIComponent(interaction.id) + "/auth_tokens?key=" + encodeURIComponent(apiKey), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({})
    });
    const tokenData = await tokenResponse.json().catch(() => ({}));
    if (!tokenResponse.ok || !tokenData.auth_token) {
      return json({ error: tokenData.error?.message || "Could not create a secure Live Voice connection token." }, tokenResponse.status || 502);
    }

    return json({ interactionId: interaction.id, authToken: tokenData.auth_token });
  } catch (error) {
    const message = error?.message || "Could not start Live Voice.";
    return json({ error: message }, /sign in|session|verified/i.test(message) ? 401 : 503);
  }
}
