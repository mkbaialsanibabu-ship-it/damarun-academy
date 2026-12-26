// Secure server-side proxy for Quran Foundation Content APIs.
const ALLOWED_ORIGIN = "https://damarun-academy.pages.dev";
const HOSTS = {
  production: { auth: "https://oauth2.quran.foundation", api: "https://apis.quran.foundation" },
  prelive: { auth: "https://prelive-oauth2.quran.foundation", api: "https://apis-prelive.quran.foundation" },
};
const tokenCache = new Map();

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      "Access-Control-Allow-Origin": ALLOWED_ORIGIN,
      "Access-Control-Allow-Methods": "GET, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
      "Vary": "Origin",
    },
  });
}

async function accessToken(env, host, scope, force = false) {
  const cached = tokenCache.get(scope);
  if (!force && cached && Date.now() < cached.expiresAt - 60000) return cached.value;
  if (!env.QF_CLIENT_ID || !env.QF_CLIENT_SECRET) throw new Error("Quran Foundation credentials are missing from server secrets.");
  const basic = btoa(env.QF_CLIENT_ID + ":" + env.QF_CLIENT_SECRET);
  const res = await fetch(host.auth + "/oauth2/token", {
    method: "POST",
    headers: { Authorization: "Basic " + basic, "Content-Type": "application/x-www-form-urlencoded" },
    body: "grant_type=client_credentials&scope=" + encodeURIComponent(scope),
    signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) throw new Error("Quran Foundation token request failed (" + res.status + "). Check that this Content scope is approved for the app.");
  const data = await res.json();
  if (!data.access_token) throw new Error("Quran Foundation returned no access token.");
  tokenCache.set(scope, {
    value: data.access_token,
    expiresAt: Date.now() + Math.max(60, Number(data.expires_in || 3600)) * 1000,
  });
  return data.access_token;
}

export async function onRequestOptions({ request }) {
  const origin = request.headers.get("Origin");
  if (origin && origin !== ALLOWED_ORIGIN) return new Response(null, { status: 403 });
  return new Response(null, { status: 204, headers: {
    "Access-Control-Allow-Origin": ALLOWED_ORIGIN,
    "Access-Control-Allow-Methods": "GET, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Max-Age": "86400",
    "Vary": "Origin",
  }});
}

export async function onRequestGet({ request, env }) {
  const origin = request.headers.get("Origin");
  if (origin && origin !== ALLOWED_ORIGIN) return json({ error: "Origin not allowed." }, 403);
  const incoming = new URL(request.url);
  const type = incoming.searchParams.get("type") || "chapters";
  const language = (incoming.searchParams.get("language") || "en").slice(0, 12);
  const chapter = Number(incoming.searchParams.get("chapter"));
  const key = incoming.searchParams.get("key") || "";
  let scope = "content.quran.read";
  let path = "";

  if (type === "chapters") {
    path = "/content/api/v4/chapters";
  } else if (type === "verses") {
    if (!Number.isInteger(chapter) || chapter < 1 || chapter > 114) return json({ error: "chapter must be from 1 to 114." }, 400);
    path = "/content/api/v4/verses/by_chapter/" + chapter;
  } else if (type === "verse") {
    if (!/^([1-9]|[1-9][0-9]|1[01][0-9]|11[0-4]):[1-9][0-9]{0,2}$/.test(key)) return json({ error: "key must use chapter:verse format, e.g. 2:255." }, 400);
    path = "/content/api/v4/verses/by_key/" + encodeURIComponent(key);
  } else if (type === "reciters") {
    scope = "content.audio.read";
    path = "/content/api/v4/resources/chapter_reciters";
  } else if (type === "audio") {
    scope = "content.audio.read";
    const reciter = Number(incoming.searchParams.get("reciter"));
    if (!Number.isInteger(reciter) || reciter < 1 || !Number.isInteger(chapter) || chapter < 1 || chapter > 114) return json({ error: "audio needs a valid reciter ID and chapter from 1 to 114." }, 400);
    path = "/content/api/v4/chapter_recitations/" + reciter + "/" + chapter;
  } else if (type === "hadith") {
    scope = "content.hadith.read";
    if (!/^([1-9]|[1-9][0-9]|1[01][0-9]|11[0-4]):[1-9][0-9]{0,2}$/.test(key)) return json({ error: "hadith lookup needs an ayah key such as 12:12." }, 400);
    path = "/content/api/v4/hadith_references/by_ayah/" + encodeURIComponent(key) + "/hadiths";
  } else {
    return json({ error: "Unknown type. Use chapters, verses, verse, reciters, audio, or hadith." }, 400);
  }

  const envName = env.QF_ENV || "production";
  const host = HOSTS[envName];
  if (!host) return json({ error: "QF_ENV must be production or prelive." }, 500);
  const upstreamUrl = new URL(host.api + path);
  if (["chapters", "verses", "verse", "reciters"].includes(type)) upstreamUrl.searchParams.set("language", language);
  if (type === "verses") {
    const perPage = incoming.searchParams.get("per_page");
    if (perPage && /^\d{1,2}$/.test(perPage)) upstreamUrl.searchParams.set("per_page", String(Math.min(50, Math.max(1, Number(perPage)))));
  }
  if (type === "audio" && incoming.searchParams.get("segments") === "true") upstreamUrl.searchParams.set("segments", "true");
  if (type === "hadith") {
    upstreamUrl.searchParams.set("language", language === "ar" ? "ar" : "en");
    upstreamUrl.searchParams.set("limit", "4");
  }

  try {
    let token = await accessToken(env, host, scope);
    let upstream = await fetch(upstreamUrl, {
      headers: { "x-auth-token": token, "x-client-id": env.QF_CLIENT_ID, Accept: "application/json" },
      signal: AbortSignal.timeout(20000),
    });
    if (upstream.status === 401) {
      token = await accessToken(env, host, scope, true);
      upstream = await fetch(upstreamUrl, {
        headers: { "x-auth-token": token, "x-client-id": env.QF_CLIENT_ID, Accept: "application/json" },
        signal: AbortSignal.timeout(20000),
      });
    }
    if (!upstream.ok) {
      const status = upstream.status === 403 ? 403 : upstream.status === 429 ? 429 : 502;
      const message = upstream.status === 403
        ? "This Quran Foundation permission is not approved for this app yet. Check the Content permissions in Developer Console."
        : "Quran Foundation content request failed (" + upstream.status + ").";
      return json({ error: message }, status);
    }
    return json({ ok: true, source: "Quran Foundation", type, data: await upstream.json() });
  } catch (error) {
    return json({ error: error?.message || "Unable to connect to Quran Foundation." }, 502);
  }
}
