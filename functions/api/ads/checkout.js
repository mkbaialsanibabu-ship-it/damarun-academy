import { authenticateStudent, getPaymentDb } from "../../_lib/payments.js";
const plans={standard:{7:5000,14:9000,30:15000},homepage:{30:25000}};
export async function onRequestPost({request,env}){
 try{
  if(!env.FLW_SECRET_KEY)return Response.json({error:"Flutterwave is not configured."},{status:503});
  const user=await authenticateStudent(request),body=await request.json().catch(()=>({}));
  const title=String(body.title||"").trim(),description=String(body.description||"").trim();
  const imageUrl=String(body.image_url||"").trim(),targetUrl=String(body.target_url||"").trim();
  const placement=body.placement==="homepage"?"homepage":"standard",days=Number(body.duration_days);
  const amount=plans[placement]?.[days];
  if(title.length<3||title.length>100||description.length<5||description.length>500)return Response.json({error:"Enter an advert title and a description (5–500 characters)."}, {status:400});
  try{const image=new URL(imageUrl),target=new URL(targetUrl);if(!["https:","http:"].includes(image.protocol)||!["https:","http:"].includes(target.protocol))throw 0;}catch{return Response.json({error:"Use valid HTTPS image and destination links."},{status:400});}
  if(!amount)return Response.json({error:"Choose one of the available advertising plans."},{status:400});
  const sql=getPaymentDb(env),txRef="DAMARUN-AD-"+crypto.randomUUID();
  const rows=await sql`INSERT INTO public.ad_campaigns(advertiser_id,title,description,image_url,target_url,placement,duration_days,amount) VALUES (${user.id}::uuid,${title},${description},${imageUrl},${targetUrl},${placement},${days},${amount}) RETURNING id`;
  const campaignId=rows[0].id;
  await sql`INSERT INTO public.ad_payments(campaign_id,advertiser_id,tx_ref,amount) VALUES (${campaignId}::uuid,${user.id}::uuid,${txRef},${amount})`;
  const origin=new URL(request.url).origin;
  const response=await fetch("https://api.flutterwave.com/v3/payments",{method:"POST",headers:{Authorization:"Bearer "+env.FLW_SECRET_KEY,"Content-Type":"application/json",Accept:"application/json"},body:JSON.stringify({tx_ref:txRef,amount,currency:"NGN",redirect_url:origin+"/advertise.html?payment=return",customer:{email:user.email,name:user.name},meta:{campaign_id:campaignId,product:"DAMARUN advertising"},customizations:{title:"DAMARUN Advertising",description:"Advert placement payment"}})});
  const result=await response.json().catch(()=>({}));
  if(!response.ok||result.status!=="success"||!result.data?.link){await sql`UPDATE public.ad_campaigns SET status='rejected' WHERE id=${campaignId}::uuid`;await sql`UPDATE public.ad_payments SET status='failed' WHERE tx_ref=${txRef}`;return Response.json({error:"Could not start Flutterwave checkout."},{status:502});}
  await sql`UPDATE public.ad_payments SET checkout_url=${result.data.link} WHERE tx_ref=${txRef}`;
  return Response.json({checkoutUrl:result.data.link});
 }catch(e){return Response.json({error:e?.message||"Could not create advertising order."},{status:/sign in|session|invalid/i.test(e?.message||"")?401:400});}
}