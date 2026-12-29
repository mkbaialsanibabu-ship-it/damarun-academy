import { authenticateStudent } from "../_lib/payments.js";

export async function onRequestOptions() {
  return new Response(null, {
    status: 204,
    headers: {
      "Access-Control-Allow-Origin": "https://damarun-academy.pages.dev",
      "Vary": "Origin",
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type, Authorization"
    }
  });
}

export async function onRequestPost({ request, env }) {
  try {
    let authenticatedUser;
    try {
      authenticatedUser = await authenticateStudent(request);
    } catch {
      return Response.json({ error: "Your session is invalid or expired. Please sign in again." }, { status: 401 });
    }
    const authorization = request.headers.get("Authorization") || "";
    const token = authorization.startsWith("Bearer ") ? authorization.slice(7).trim() : "";
    if (!token || !authenticatedUser?.id) return Response.json({ error: "Sign in with Google to use Image Studio." }, { status: 401 });
    if (!env.AI || typeof env.AI.run !== "function") {
      return Response.json({ error: "Image Studio is not connected yet. The Workers AI binding must be enabled for this deployment." }, { status: 503 });
    }

    const entitlementResponse = await fetch(
      "https://ep-wispy-mud-bjemc8t9.apirest.c-3.eu-west-2.aws.neon.tech/damarun_academy/rest/v1/student_entitlements?select=premium_active&limit=1",
      { headers: { "Authorization": "Bearer " + token, "Accept": "application/json" } }
    );
    if (!entitlementResponse.ok) {
      return Response.json({ error: "Could not verify your account. Please sign in again." }, { status: 401 });
    }
    const entitlementRows = await entitlementResponse.json().catch(() => []);
    const premiumActive = Array.isArray(entitlementRows) && entitlementRows[0]?.premium_active === true;

    let body;
    try { body = await request.json(); }
    catch { return Response.json({ error: "Invalid request." }, { status: 400 }); }

    const prompt = typeof body.prompt === "string" ? body.prompt.trim() : "";
    if (!prompt || prompt.length > 1200) {
      return Response.json({ error: "Write a clear prompt (maximum 1,200 characters)." }, { status: 400 });
    }

    const aspectRatio = typeof body.aspectRatio === "string" ? body.aspectRatio : "1:1";
    const quality = body.quality === "high" ? "high" : "standard";
    const standardDimensions = {
      "1:1": [1024, 1024],
      "4:5": [896, 1120],
      "3:2": [1152, 768],
      "16:9": [1280, 720],
      "9:16": [720, 1280]
    };
    const highDimensions = {
      "1:1": [1536, 1536],
      "4:5": [1280, 1600],
      "3:2": [1728, 1152],
      "16:9": [1920, 1080],
      "9:16": [1080, 1920]
    };
    const selectedDimensions = quality === "high" ? highDimensions : standardDimensions;
    const [imageWidth, imageHeight] = selectedDimensions[aspectRatio] || selectedDimensions["1:1"];

    const imageData = typeof body.imageData === "string" ? body.imageData : "";
    const mimeType = typeof body.mimeType === "string" ? body.mimeType : "";
    const allowedTypes = new Set(["image/jpeg", "image/png", "image/webp"]);
    if (imageData && (!allowedTypes.has(mimeType) || imageData.length > 7_000_000 || !/^[A-Za-z0-9+/]+={0,2}$/.test(imageData))) {
      return Response.json({ error: "Upload a JPG, PNG or WEBP image smaller than 5 MB." }, { status: 400 });
    }
    if (!imageData && mimeType) return Response.json({ error: "The uploaded image data is missing." }, { status: 400 });

    let imageQuota = null;
    if (!premiumActive) {
      const quotaResponse = await fetch(
        "https://ep-wispy-mud-bjemc8t9.apirest.c-3.eu-west-2.aws.neon.tech/damarun_academy/rest/v1/rpc/consume_ai_image_upload",
        {
          method: "POST",
          headers: { "Authorization": "Bearer " + token, "Content-Type": "application/json", "Accept": "application/json" },
          body: JSON.stringify({ p_count: 1 })
        }
      );
      if (!quotaResponse.ok) {
        return Response.json({ error: "Could not check your free image allowance. Please try again." }, { status: 503 });
      }
      imageQuota = await quotaResponse.json().catch(() => null);
      if (!imageQuota || imageQuota.allowed !== true) {
        return Response.json({
          error: "Ka kai amfani da hotuna 10 na kyauta cikin awa 24. Jira allowance ya sabunta ko ka koma Premium.",
          imageQuota
        }, { status: 429 });
      }
    }

    let generated = null;
    let usedModel = "@cf/black-forest-labs/flux-2-klein-4b";
    let primaryError = null;

    if (imageData) {
      // FLUX.2 Klein supports image editing; keep edits on this model.
      const form = new FormData();
      form.set("prompt", prompt);
      form.set("width", String(imageWidth));
      form.set("height", String(imageHeight));
      const binary = Uint8Array.from(atob(imageData), char => char.charCodeAt(0));
      form.set("input_image_0", new Blob([binary], { type: mimeType }), "source-image");
      const multipartRequest = new Response(form);
      const contentType = multipartRequest.headers.get("content-type");
      const result = await env.AI.run(usedModel, {
        multipart: { body: multipartRequest.body, contentType }
      });
      generated = result?.image;
    } else {
      // Primary generator: FLUX.2 Klein 4B.
      try {
        const form = new FormData();
        form.set("prompt", prompt);
        form.set("width", String(imageWidth));
        form.set("height", String(imageHeight));
        const multipartRequest = new Response(form);
        const contentType = multipartRequest.headers.get("content-type");
        const result = await env.AI.run(usedModel, {
          multipart: { body: multipartRequest.body, contentType }
        });
        generated = result?.image || null;
      } catch (error) {
        primaryError = error;
        // Both models share the same Workers AI daily allocation. Do not
        // retry a quota/billing exhaustion with another model.
        if (/quota|limit|neuron|billing|daily allocation|exceeded/i.test(String(error?.message || ""))) {
          throw error;
        }
      }

      // Automatic text-to-image fallback: FLUX.1 Schnell.
      if (!generated) {
        usedModel = "@cf/black-forest-labs/flux-1-schnell";
        try {
          const fallback = await env.AI.run(usedModel, {
            prompt: prompt.slice(0, 2048),
            steps: 4
          });
          generated = fallback?.image || null;
        } catch (fallbackError) {
          const combined = String(fallbackError?.message || primaryError?.message || "");
          throw new Error(combined || "Both image models are temporarily unavailable.");
        }
      }
    }

    if (!generated) {
      return Response.json({ error: imageData
        ? "FLUX.2 could not edit this image right now. Please try again."
        : "Both image generators are temporarily unavailable. Please try again later."
      }, { status: 502 });
    }

    let imageBase64;
    if (typeof generated === "string") {
      imageBase64 = generated.replace(/^data:image\/[a-zA-Z0-9.+-]+;base64,/, "");
    } else if (generated instanceof Uint8Array || generated instanceof ArrayBuffer) {
      const bytes = generated instanceof Uint8Array ? generated : new Uint8Array(generated);
      let binary = "";
      for (let offset = 0; offset < bytes.length; offset += 0x8000) {
        binary += String.fromCharCode(...bytes.subarray(offset, offset + 0x8000));
      }
      imageBase64 = btoa(binary);
    } else {
      return Response.json({ error: "The image model returned an unsupported image format." }, { status: 502 });
    }

    return Response.json({
      ok: true,
      image: "data:image/png;base64," + imageBase64,
      mode: imageData ? "edit" : "generate",
      generator: usedModel.endsWith("flux-1-schnell") ? "FLUX.1 Schnell (backup)" : "FLUX.2 Klein 4B",
      quality: usedModel.endsWith("flux-1-schnell") ? "standard" : quality,
      dimensions: { width: imageWidth, height: imageHeight },
      imageQuota: premiumActive ? { unlimited: true } : imageQuota
    });
  } catch (error) {
    const message = String(error?.message || "");
    const isLimit = /quota|limit|neuron|billing|daily/i.test(message);
    return Response.json({
      error: isLimit
        ? "An gama iyakar amfani da Workers AI na yau. Za a iya sake ƙirƙira idan rabon kyauta ya sabunta."
        : "Ba a iya ƙirƙirar hoton yanzu ba. Sake gwadawa da ɗan gajeren bayani."
    }, { status: isLimit ? 429 : 502 });
  }
}
