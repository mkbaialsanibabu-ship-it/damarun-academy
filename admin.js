import { createClient } from "https://esm.sh/@neon/neon-js";
const client=createClient({
 auth:{url:"https://ep-wispy-mud-bjemc8t9.neonauth.c-3.eu-west-2.aws.neon.tech/damarun_academy/auth"},
 dataApi:{url:"https://ep-wispy-mud-bjemc8t9.apirest.c-3.eu-west-2.aws.neon.tech/damarun_academy/rest/v1"}
});
const ADMIN_EMAIL="mkbaialsanibabu@gmail.com";
const $=id=>document.getElementById(id);
const esc=value=>String(value??"").replace(/[&<>"']/g,ch=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]));
async function loadRequests(){
 $("pageStatus").textContent="Loading requests…";
 const {data,error}=await client.from("premium_requests").select("id,user_id,full_name,transfer_reference,status,created_at").eq("status","pending").order("created_at",{ascending:false});
 if(error){$("pageStatus").textContent=error.message;return;}
 const rows=data||[];
 $("requestList").innerHTML=rows.length?rows.map(row=>`<article class="request" data-id="${esc(row.id)}"><div class="request-top"><div><h2>${esc(row.full_name)}</h2><p>Transfer reference: <code>${esc(row.transfer_reference)}</code></p><p>Student ID: <code>${esc(row.user_id)}</code></p><p>Submitted: ${esc(new Date(row.created_at).toLocaleString())}</p></div><span class="pending">PENDING REVIEW</span></div><textarea class="note" maxlength="500" placeholder="Optional admin note for this request"></textarea><div class="actions"><button class="approve" data-status="approved">Approve Premium</button><button class="reject" data-status="rejected">Reject request</button></div></article>`).join(""):'<div class="empty">There are no pending Premium requests.</div>';
 $("pageStatus").textContent=rows.length?rows.length+" request(s) waiting for review.":"All caught up.";
}
async function init(){
 try{
  const {data}=await client.auth.getSession();
  const user=data?.user;
  if(!user){$("gate").textContent="Please sign in with the administrator account at Student Account, then return here.";return;}
  if((user.email||"").toLowerCase()!==ADMIN_EMAIL){$("gate").textContent="Access denied. This account is not the configured DAMARUN ACADEMY administrator.";return;}
  $("gate").classList.add("hidden");$("dashboard").classList.remove("hidden");$("adminIdentity").textContent="Signed in as "+user.email;
  await loadRequests();
 }catch(error){$("gate").textContent=error?.message||"Unable to verify administrator session.";}
}
$("refreshBtn").addEventListener("click",loadRequests);
$("requestList").addEventListener("click",async event=>{
 const button=event.target.closest("button[data-status]");
 if(!button)return;
 const card=button.closest(".request");
 const id=card?.dataset.id;
 if(!id)return;
 const status=button.dataset.status;
 if(status==="approved"&&!window.confirm("Confirm that you checked the OPay transfer and want to activate Premium for this student?"))return;
 button.disabled=true;
 $("pageStatus").textContent="Saving review…";
 const note=card.querySelector(".note").value.trim()||null;
 try{
  const {error}=await client.rpc("admin_review_premium_request",{p_request_id:id,p_status:status,p_note:note});
  if(error)throw error;
  $("pageStatus").textContent=status==="approved"?"Payment request approved. Premium access is now active.":"Request rejected.";
  await loadRequests();
 }catch(error){$("pageStatus").textContent=error?.message||"Could not save the review. Please refresh and try again.";button.disabled=false;}
});
init();
