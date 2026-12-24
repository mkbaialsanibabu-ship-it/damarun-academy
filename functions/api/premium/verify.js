import { authenticateStudent, getPaymentDb, verifyFlutterwaveTransaction, activateVerifiedPayment } from "../../_lib/payments.js";

export async function onRequestPost({ request, env }) {
  try {
    if (!env.FLW_SECRET_KEY) return Response.json({ error: "Flutterwave is not configured yet." }, { status: 503 });
    const user = await authenticateStudent(request);
    const body = await request.json().catch(() => ({}));
    const transactionId = String(body.transaction_id || "").trim();
    const txRef = String(body.tx_ref || "").trim();
    if (!/^\d{1,20}$/.test(transactionId) || !txRef.startsWith("DAMARUN-PREMIUM-")) {
      return Response.json({ error: "Invalid payment reference." }, { status: 400 });
    }
    const sql = getPaymentDb(env);
    const pending = await sql`SELECT user_id, tx_ref, amount, currency FROM public.premium_payments WHERE tx_ref = ${txRef} AND user_id = ${user.id}::uuid LIMIT 1`;
    if (!pending.length) return Response.json({ error: "This payment does not belong to your account." }, { status: 403 });
    const transaction = await verifyFlutterwaveTransaction(transactionId, env.FLW_SECRET_KEY);
    if (String(transaction.tx_ref) !== txRef || String(transaction.customer?.email || "").toLowerCase() !== user.email.toLowerCase()) {
      return Response.json({ error: "The payment details do not match your account." }, { status: 400 });
    }
    await activateVerifiedPayment(sql, transaction);
    return Response.json({ ok: true, premiumActive: true, message: "Payment verified. Premium is now active." });
  } catch (error) {
    const message = error?.message || "Could not verify payment.";
    const status = /sign in|session|verified/i.test(message) ? 401 : 400;
    return Response.json({ error: message }, { status });
  }
}
