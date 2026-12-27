import { authenticateStudent, getPaymentDb } from "../../_lib/payments.js";
const ADMIN="mkbaialsanibabu@gmail.com";
async function admin(request,env){const user=await authenticateStudent(request);if(user.email.toLowerCase()!==ADMIN)throw new Error("Administrator access required.");return user;}
export async function onRequestGet({request,env}){
 try{await admin(request,env);const sql=getPaymentDb(env);const rows=await sql`SELECT c.id,c.title,c.description,c.image_url,c.target_url,c.placement,c.duration_days,c.amount,c.status,c.created_at,c.paid_at,u.email AS advertiser_email FROM public.ad_campaigns c JOIN neon_auth."user" u ON u.id=c.advertiser_id WHERE c.status IN ('pending_review','approved','rejected') ORDER BY c.created_at DESC LIMIT 100`;return Response.json({ads:rows});}
 catch(e){return Response.json({error:e?.message||"Could not load adverts."},{status:/sign in|session/i.test(e?.message||"")?401:403});}
}
export async function onRequestPost({request,env}){
 try{const user=await admin(request,env),body=await request.json().catch(()=>({}));const id=String(body.id||"");const status=body.status==="approved"?"approved":body.status==="rejected"?"rejected":"";if(!/^[0-9a-f-]{36}$/i.test(id)||!status)return Response.json({error:"Invalid advert review."},{status:400});const sql=getPaymentDb(env);
 const rows=status==="approved"?await sql`UPDATE public.ad_campaigns SET status='approved',starts_at=now(),ends_at=now()+(duration_days * interval '1 day'),reviewed_at=now(),reviewed_by=${user.email} WHERE id=${id}::uuid AND status='pending_review' RETURNING id`:await sql`UPDATE public.ad_campaigns SET status='rejected',reviewed_at=now(),reviewed_by=${user.email} WHERE id=${id}::uuid AND status='pending_review' RETURNING id`;
 if(!rows.length)return Response.json({error:"Advert not found or it has already been reviewed."},{status:409});return Response.json({ok:true,status});}
 catch(e){return Response.json({error:e?.message||"Could not save advert review."},{status:/sign in|session/i.test(e?.message||"")?401:403});}
}