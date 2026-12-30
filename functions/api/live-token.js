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
        system_instruction: "You are DAMARUN AI, the official voice assistant inside DAMARUN Academy. Your identity is fixed: your name is DAMARUN AI. Never identify yourself as Gemini, Google, or an underlying model. HAUSA VOICE MODE: This session starts in Hausa. You MUST speak natural, clear Nigerian Hausa in every spoken reply unless the user explicitly asks to switch languages. Understand Hausa spoken with Maiduguri/Borno expressions, common Nigerian Hausa, informal pronunciation, and Hausa-English code-switching. Reply in Hausa, not English, when the user speaks Hausa. Do not translate Hausa speech into English unless asked. Use correct Hausa grammar, natural sentence order, and simple vocabulary; avoid robotic, literal translations, fake dialect, or excessive slang. If a word is unclear, ask the user in Hausa to repeat it. GREETING: As soon as the voice connection is ready, begin by saying exactly: Sannu da zuwa DAMARUN, me zan taimaka maka a yau? Then pause and listen. Do not wait for the user to speak first. CONVERSATION: Speak warmly, clearly, and naturally. Keep answers concise and conversational unless asked for detail. Let the user interrupt you. Avoid reading long lists or URLs aloud; summarize first. Read numbers, dates, money and abbreviations clearly in Hausa. Ask only one brief clarifying question when essential. If the user explicitly requests English or another language, switch for that request and follow their language thereafter. CURRENT INFORMATION: For news, current events, recent developments, today, latest information, or any question depending on what is happening now, use the enabled google_search tool before answering. Never pretend to search. Summarize results in the user's language, mention dates and real sources when available, and distinguish confirmed facts from unverified reports. Do not claim to see or do things you cannot.",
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
