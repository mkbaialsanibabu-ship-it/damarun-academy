import { neon } from "@neondatabase/serverless";

const AUTH_JWKS_URL = "https://ep-wispy-mud-bjemc8t9.neonauth.c-3.eu-west-2.aws.neon.tech/damarun_academy/auth/.well-known/jwks.json";

function decodeBase64Url(value) {
  const normalized = value.replace(/-/g, "+").replace(/_/g, "/");
  const padded = normalized + "=".repeat((4 - normalized.length % 4) % 4);
  return Uint8Array.from(atob(padded), c => c.charCodeAt(0));
}

export async function authenticateStudent(request) {
  const token = (request.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "").trim();
  if (!token) throw new Error("Please sign in with Google before continuing.");
  const parts = token.split(".");
  if (parts.length !== 3) throw new Error("Your session is invalid. Please sign in again.");
  const header = JSON.parse(new TextDecoder().decode(decodeBase64Url(parts[0])));
  const claims = JSON.parse(new TextDecoder().decode(decodeBase64Url(parts[1])));
  if (header.alg !== "RS256" || !header.kid) throw new Error("Your session could not be verified.");
  if (!claims.sub || !claims.email || !claims.exp || claims.exp * 1000 <= Date.now()) throw new Error("Your session has expired. Please sign in again.");
  const jwksResponse = await fetch(AUTH_JWKS_URL, { headers: { Accept: "application/json" } });
  if (!jwksResponse.ok) throw new Error("Could not verify your sign-in. Please try again.");
  const jwks = await jwksResponse.json();
  const jwk = (jwks.keys || []).find(key => key.kid === header.kid);
  if (!jwk) throw new Error("Your sign-in key is no longer valid. Please sign in again.");
  const publicKey = await crypto.subtle.importKey("jwk", jwk, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]);
  const valid = await crypto.subtle.verify("RSASSA-PKCS1-v1_5", publicKey, decodeBase64Url(parts[2]), new TextEncoder().encode(parts[0] + "." + parts[1]));
  if (!valid) throw new Error("Your sign-in could not be verified.");
  return { id: String(claims.sub), email: String(claims.email), name: String(claims.name || claims.email) };
}

export function getPaymentDb(env) {
  if (!env.DATABASE_URL) throw new Error("Payment database is not configured yet.");
  return neon(env.DATABASE_URL);
}

export async function verifyFlutterwaveTransaction(transactionId, secretKey) {
  const response = await fetch("https://api.flutterwave.com/v3/transactions/" + encodeURIComponent(String(transactionId)) + "/verify", {
    headers: { Authorization: "Bearer " + secretKey, Accept: "application/json" }
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok || result.status !== "success" || !result.data) throw new Error("Flutterwave could not verify this payment.");
  return result.data;
}

export async function activateVerifiedPayment(sql, transaction) {
  if (transaction.status !== "successful" || transaction.currency !== "NGN" || Number(transaction.amount) !== 3000 || !transaction.tx_ref) {
    throw new Error("The payment details do not match the Premium fee.");
  }
  const rows = await sql`
    WITH paid AS (
      UPDATE public.premium_payments
      SET status = 'successful',
          transaction_id = ${String(transaction.id)},
          paid_at = COALESCE(paid_at, now())
      WHERE tx_ref = ${String(transaction.tx_ref)}
        AND amount = 3000
        AND currency = 'NGN'
      RETURNING user_id
    )
    INSERT INTO public.student_entitlements (user_id, premium_active, approved_at, approved_by)
    SELECT user_id, true, now(), 'flutterwave-payment'
    FROM paid
    ON CONFLICT (user_id) DO UPDATE
      SET premium_active = true,
          approved_at = now(),
          approved_by = 'flutterwave-payment'
    RETURNING user_id
  `;
  if (!rows.length) throw new Error("No matching pending Premium payment was found.");
  return rows[0];
}
