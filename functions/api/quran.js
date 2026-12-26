// DAMARUN Quran Foundation Content API proxy.
// Client credentials stay on the Cloudflare Pages server and are never returned to browsers.
let cachedToken = null;
let tokenExpiresAt = 0;

const ALLOWED_ORIGIN = "https://damarun-academy.pages.dev";
const ENVIRONMENTS = {
  production: {
    auth: "https://oauth2.quran.foundation",
    api: "https://apis.quran.foundation",
  },
  prelive: {
    auth: "https://prelive-oauth2.quran.foundation",
    api: "https://apis-prelive.quran.foundation",
  },
};

function response(data, status = 200, origin = ALLOWED_ORIGIN) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      "Access-Control-Allow-Origin": origin,
      "Access-Control-Allow-Methods": "GET, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
      "Vary": "Origin",
    },
  });
}

async function getAccessToken(env, authBase) {
  const now = Date.now();
  if (cachedToken && now < tokenExpiresAt - 60_000) return cachedToken;

  if (!env.QF_CLIENT_ID || !env.QF_CLIENT_SECRET) {
    throw new Error("Quran API credentials are not configured on the server.");
  }

  // A new Backend/server app uses granular Content scopes.
  const basic = btoa(`${env.QF_CLIENT_ID}:${env.QF_CLIENT_SECRET}`);
  const tokenResponse = await fetch(`${authBase}/oauth2/token`, {
    method: "POST",
    headers: {
      Authorization: `Basic ${basic}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: "grant_type=client_credentials&scope=content.quran.read",
    signal: AbortSignal.timeout(15_000),
  });

  if (!tokenResponse.ok) {
    // Never return upstream token error bodies or credential-related details to clients.
    throw new Error(`Quran API authentication failed (${tokenResponse.status}). Check the app type, environment and approved Content permissions.`);
  }

  const tokenData = await tokenResponse.json();
  if (!tokenData.access_token) throw new Error("Quran API did not return an access token.");

  cachedToken = tokenData.access_token;
  tokenExpiresAt = now + Math.max(60, Number(tokenData.expires_in || 3600)) * 1000;
  return cachedToken;
}

export async function onRequestOptions({ request }) {
  const origin = request.headers.get("Origin");
  if (origin && origin !== ALLOWED_ORIGIN) return new Response(null, { status: 403 });
  return new Response(null, {
    status: 204,
    headers: {
      "Access-Control-Allow-Origin": ALLOWED_ORIGIN,
      "Access-Control-Allow-Methods": "GET, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
      "Access-Control-Max-Age": "86400",
      "Vary": "Origin",
    },
  });
}

export async function onRequestGet({ request, env }) {
  const origin = request.headers.get("Origin");
  if (origin && origin !== ALLOWED_ORIGIN) return response({ error: "Origin not allowed." }, 403);
  const url = new URL(request.url);
  const type = url.searchParams.get("type") || "chapters";

  const paths = {
    chapters: "/content/api/v4/chapters",
  };
  let path = paths[type];

  if (type === "verses") {
    const chapter = Number(url.searchParams.get("chapter"));
    if (!Number.isInteger(chapter) || chapter < 1 || chapter > 114) {
      return response({ error: "chapter must be a number from 1 to 114." }, 400);
    }
    path = `/content/api/v4/verses/by_chapter/${chapter}`;
  } else if (type === "verse") {
    const key = url.searchParams.get("key") || "";
    if (!/^([1-9]|[1-9][0-9]|1[01][0-9]|11[0-4]):[1-9][0-9]{0,2}$/.test(key)) {
      return response({ error: "key must use chapter:verse format, for example 1:1." }, 400);
    }
    path = `/content/api/v4/verses/by_key/${encodeURIComponent(key)}`;
  }

  if (!path) return response({ error: "Unknown type. Use chapters, verses, or verse." }, 400);

  const envName = env.QF_ENV || "production";
  const hosts = ENVIRONMENTS[envName];
  if (!hosts) return response({ error: "QF_ENV must be production or prelive." }, 500);

  try {
    const token = await getAccessToken(env, hosts.auth);
    const upstreamUrl = new URL(hosts.api + path);
    // Only pass through a small, explicit set of harmless content query parameters.
    for (const key of ["language", "words", "translations", "per_page", "page"]) {
      const value = url.searchParams.get(key);
      if (value && value.length <= 100) upstreamUrl.searchParams.set(key, value);
    }

    let upstream = await fetch(upstreamUrl, {
      headers: {
        "x-auth-token": token,
        "x-client-id": env.QF_CLIENT_ID,
        "Accept": "application/json",
      },
      signal: AbortSignal.timeout(20_000),
    });

    if (upstream.status === 401) {
      cachedToken = null;
      tokenExpiresAt = 0;
      const freshToken = await getAccessToken(env, hosts.auth);
      upstream = await fetch(upstreamUrl, {
        headers: {
          "x-auth-token": freshToken,
          "x-client-id": env.QF_CLIENT_ID,
          "Accept": "application/json",
        },
        signal: AbortSignal.timeout(20_000),
      });
    }

    if (!upstream.ok) {
      return response({ error: `Quran content request failed (${upstream.status}). Check production access and Content permissions.` }, upstream.status === 429 ? 429 : 502);
    }

    const data = await upstream.json();
    return response({ ok: true, source: "Quran Foundation", type, data });
  } catch (error) {
    return response({ error: error?.message || "Unable to connect to Quran Foundation." }, 502);
  }
}
