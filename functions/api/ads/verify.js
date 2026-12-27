import { authenticateStudent, getPaymentDb, verifyFlutterwaveTransaction } from "../../_lib/payments.js";
export async function onRequestPost({request,env}){
 try{
  if(!env.FLW_SECRET_KEY)return Response.json({error:"Flutterwave is not configured."},{status:503});
  const user=await authenticateStudent(request),body=await request.json().catch(()=>({}));
  const transactionId=String(body.transaction_id||"").trim(),txRef=String(body.tx_ref||"").trim();
  if(!/^\d{1,20}$/.test(transactionId)||!txRef.startsWith("DAMARUN-AD-"))return Response.json({error:"Invalid advertising payment reference."},{status:400});
  const sql=getPaymentDb(env);
  const rows=await sql`SELECT p.amount,p.advertiser_id,p.campaign_id,c.duration_days FROM public.ad_payments p JOIN public.ad_campaigns c ON c.id=p.campaign_id WHERE p.tx_ref=${txRef} LIMIT 1`;
  if(!rows.length||String(rows[0].advertiser_id)!==user.id)return Response.json({error:"This payment does not belong to your account."},{status:403});
  const tx=await verifyFlutterwaveTransaction(transactionId,env.FLW_SECRET_KEY);
  if(tx.status!=="successful"||tx.currency!=="NGN"||Number(tx.amount)!==Number(rows[0].amount)||String(tx.tx_ref)!==txRef||String(tx.customer?.email||"").toLowerCase()!==user.email.toLowerCase())return Response.json({error:"Flutterwave payment details did not match this order."},{status:400});
  const updated=await sql`WITH paid AS (UPDATE public.ad_payments SET status='successful',transaction_id=${transactionId},paid_at=now() WHERE tx_ref=${txRef} AND status='pending' RETURNING campaign_id) UPDATE public.ad_campaigns SET status='pending_review',paid_at=now() WHERE id IN (SELECT campaign_id FROM paid) RETURNING id`;
  if(!updated.length){const existing=await sql`SELECT c.status FROM public.ad_campaigns c JOIN public.ad_payments p ON p.campaign_id=c.id WHERE p.tx_ref=${txRef} AND p.status='successful' LIMIT 1`;if(!existing.length)return Response.json({error:"Payment has already been processed or cannot be matched."},{status:409});}
  return Response.json({ok:true,status:"pending_review",message:"Payment verified. Your advert is now waiting for admin approval."});
 }catch(e){return Response.json({error:e?.message||"Could not verify advertising payment."},{status:/sign in|session|invalid/i.test(e?.message||"")?401:400});}
}