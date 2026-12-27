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
    if (String(transaction.tx_ref || "").startsWith("DAMARUN-AD-")) {
      const paid = await sql`
        WITH payment AS (
          UPDATE public.ad_payments
          SET status = 'successful', transaction_id = ${String(transaction.id)}, paid_at = now()
          WHERE tx_ref = ${String(transaction.tx_ref)}
            AND status = 'pending'
            AND amount = ${Number(transaction.amount)}
            AND currency = ${String(transaction.currency)}
            AND ${String(transaction.status)} = 'successful'
          RETURNING campaign_id
        )
        UPDATE public.ad_campaigns
        SET status = 'pending_review', paid_at = now()
        WHERE id IN (SELECT campaign_id FROM payment)
        RETURNING id
      `;
      if (!paid.length) {
        const existing = await sql`SELECT id FROM public.ad_payments WHERE tx_ref = ${String(transaction.tx_ref)} AND status = 'successful' LIMIT 1`;
        if (!existing.length) return new Response("Payment did not match an advertising order", { status: 400 });
      }
      return new Response("OK", { status: 200 });
    }
    await activateVerifiedPayment(sql, transaction);
    return new Response("OK", { status: 200 });
  } catch (error) {
    return new Response("Webhook processing failed", { status: 500 });
  }
}
