import { authenticateStudent, getPaymentDb } from "../../_lib/payments.js";

const PLANS = {
  monthly: { amount: 5000, label: "Monthly Premium" },
  yearly: { amount: 50000, label: "Yearly Premium" }
};

export async function onRequestPost({ request, env }) {
  try {
    if (!env.FLW_SECRET_KEY) return Response.json({ error: "Flutterwave is not configured yet." }, { status: 503 });
    const user = await authenticateStudent(request);
    const body = await request.json().catch(() => ({}));
    const plan = String(body.plan || "");
    const selected = PLANS[plan];
    if (!selected) return Response.json({ error: "Choose a valid Premium plan." }, { status: 400 });
    const sql = getPaymentDb(env);
    const txRef = "DAMARUN-PREMIUM-" + crypto.randomUUID();
    await sql`
      INSERT INTO public.premium_payments (user_id, tx_ref, amount, currency, status, plan)
      VALUES (${user.id}::uuid, ${txRef}, ${selected.amount}, 'NGN', 'pending', ${plan})
    `;
    const origin = new URL(request.url).origin;
    const response = await fetch("https://api.flutterwave.com/v3/payments", {
      method: "POST",
      headers: { Authorization: "Bearer " + env.FLW_SECRET_KEY, "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({
        tx_ref: txRef,
        amount: selected.amount,
        currency: "NGN",
        redirect_url: origin + "/premium.html?payment=return",
        customer: { email: user.email, name: user.name },
        meta: { user_id: user.id, product: "DAMARUN ACADEMY Premium", plan },
        customizations: { title: "DAMARUN ACADEMY Premium", description: selected.label + " access", logo: origin + "/favicon.ico" }
      })
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok || result.status !== "success" || !result.data?.link) {
      await sql`UPDATE public.premium_payments SET status = 'failed' WHERE tx_ref = ${txRef}`;
      return Response.json({ error: "Flutterwave could not start checkout. Please try again." }, { status: 502 });
    }
    await sql`UPDATE public.premium_payments SET checkout_url = ${result.data.link} WHERE tx_ref = ${txRef}`;
    return Response.json({ checkoutUrl: result.data.link, txRef, plan, amount: selected.amount });
  } catch (error) {
    const status = /sign in|session|verified/i.test(error?.message || "") ? 401 : 503;
    return Response.json({ error: error?.message || "Could not start Premium checkout." }, { status });
  }
}