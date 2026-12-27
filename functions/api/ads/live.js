import { getPaymentDb } from "../../_lib/payments.js";
export async function onRequestGet({env}){
 try{const sql=getPaymentDb(env);const rows=await sql`SELECT id,title,description,image_url,target_url,placement FROM public.ad_campaigns WHERE status='approved' AND starts_at<=now() AND ends_at>now() ORDER BY CASE WHEN placement='homepage' THEN 0 ELSE 1 END,created_at DESC LIMIT 8`;return Response.json({ads:rows,source:"DAMARUN approved advertisers"},{headers:{"Cache-Control":"public, max-age=60"}});}
 catch{return Response.json({ads:[]},{headers:{"Cache-Control":"public, max-age=30"}});}
}