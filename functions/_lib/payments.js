import { neon } from "@neondatabase/serverless";
import { createRemoteJWKSet, jwtVerify } from "jose";

const AUTH_JWKS_URL = "https://ep-wispy-mud-bjemc8t9.neonauth.c-3.eu-west-2.aws.neon.tech/damarun_academy/auth/.well-known/jwks.json";

const jwks = createRemoteJWKSet(new URL(AUTH_JWKS_URL));

export async function authenticateStudent(request) {
  const token = (request.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "").trim();
  if (!token) throw new Error("Please sign in with Google before continuing.");
  let payload;
  try {
    ({ payload } = await jwtVerify(token, jwks, { algorithms: ["RS256", "ES256", "EdDSA"] }));
  } catch {
    throw new Error("Your session is invalid or expired. Please sign in again.");
  }
  if (!payload.sub || !payload.email) throw new Error("Your session does not contain a valid student account.");
  return { id: String(payload.sub), email: String(payload.email), name: String(payload.name || payload.email) };
}

export function getPaymentDb(env) {
  // Accept the common Neon/Postgres binding names used by deployment environments.
  const connectionString = env.DATABASE_URL || env.NEON_DATABASE_URL || env.POSTGRES_URL || env.POSTGRES_PRISMA_URL;
  if (!connectionString) {
    throw new Error("Neon database connection is missing. Configure DATABASE_URL (or NEON_DATABASE_URL) in the deployment environment.");
  }
  return neon(connectionString);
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
  if (transaction.status !== "successful" || transaction.currency !== "NGN" || !transaction.tx_ref) {
    throw new Error("The payment details do not match the Premium fee.");
  }
  const amount = Number(transaction.amount);
  if (!Number.isSafeInteger(amount)) throw new Error("Invalid Premium payment amount.");
  const paid = await sql`
    UPDATE public.premium_payments
    SET status = 'successful',
        transaction_id = ${String(transaction.id)},
        paid_at = COALESCE(paid_at, now())
    WHERE tx_ref = ${String(transaction.tx_ref)}
      AND amount = ${amount}
      AND currency = 'NGN'
      AND status IN ('pending', 'successful')
    RETURNING user_id, plan
  `;
  if (!paid.length) throw new Error("No matching pending Premium payment was found.");
  const { user_id: userId, plan } = paid[0];
  if (plan === "monthly") {
    await sql`
      INSERT INTO public.student_entitlements (user_id, premium_active, approved_at, approved_by, premium_expires_at)
      VALUES (${userId}, true, now(), NULL, now() + interval '1 month')
      ON CONFLICT (user_id) DO UPDATE SET
        premium_active = true,
        approved_at = now(),
        approved_by = NULL,
        premium_expires_at = GREATEST(COALESCE(student_entitlements.premium_expires_at, now()), now()) + interval '1 month'
    `;
  } else if (plan === "yearly") {
    await sql`
      INSERT INTO public.student_entitlements (user_id, premium_active, approved_at, approved_by, premium_expires_at)
      VALUES (${userId}, true, now(), NULL, now() + interval '1 year')
      ON CONFLICT (user_id) DO UPDATE SET
        premium_active = true,
        approved_at = now(),
        approved_by = NULL,
        premium_expires_at = GREATEST(COALESCE(student_entitlements.premium_expires_at, now()), now()) + interval '1 year'
    `;
  } else {
    throw new Error("Unknown Premium plan on payment record.");
  }
  return { user_id: userId, plan };
}