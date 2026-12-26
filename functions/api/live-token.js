import { authenticateStudent } from "../_lib/payments.js";

function json(data, status = 200) {
  return Response.json(data, {
    status,
    headers: { "Cache-Control": "no-store", "Pragma": "no-cache" }
  });
}

export async function onRequestPost({ request, env }) {
  try {
    await authenticateStudent(request);
    const apiKey = env.GEMINI_API_KEY;
    if (!apiKey) return json({ error: "Live Voice is not configured on the server." }, 503);

    const created = await fetch("https://generativelanguage.googleapis.com/v1beta/interactions?key=" + encodeURIComponent(apiKey), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: "gemini-live-1",
        store: false,
        system_instruction: "You are DAMARUN AI in a natural, real-time spoken conversation. Speak warmly and clearly. Automatically use the language the user speaks, especially natural Nigerian Hausa or English. Understand Nigerian Hausa, local expressions and code-switching. Keep spoken answers conversational and concise unless the user asks for detail. Let the user interrupt you and respond naturally. Do not claim to see or do things you cannot.",
        generation_config: {
          thinking_level: "low",
          speech_config: [{ voice: "Fola", language: "en-US" }]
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
