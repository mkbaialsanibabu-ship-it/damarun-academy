import { getPaymentDb, verifyFlutterwaveTransaction, activateVerifiedPayment } from "../_lib/payments.js";

export async function onRequestPost({ request, env }) {
  try {
    const secret = env.FLW_WEBHOOK_SECRET;
    const secretKey = env.FLW_SECRET_KEY;
    if (!secret || !secretKey) return new Response("Webhook not configured", { status: 503 });
    const signature = request.headers.get("verif-hash") || "";
    if (!signature || signature !== secret) return new Response("Unauthorized", { status: 401 });
    const event = await request.json().catch(() => ({}));
    const transactionId = event?.data?.id;
    if (!transactionId) return new Response("Ignored", { status: 200 });
    const transaction = await verifyFlutterwaveTransaction(transactionId, secretKey);
    const sql = getPaymentDb(env);
    await activateVerifiedPayment(sql, transaction);
    return new Response("OK", { status: 200 });
  } catch (error) {
    return new Response("Webhook processing failed", { status: 500 });
  }
}
