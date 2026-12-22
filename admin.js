import { createClient } from "https://esm.sh/@neon/neon-js";
const client=createClient({
 auth:{url:"https://ep-wispy-mud-bjemc8t9.neonauth.c-3.eu-west-2.aws.neon.tech/damarun_academy/auth"},
 dataApi:{url:"https://ep-wispy-mud-bjemc8t9.apirest.c-3.eu-west-2.aws.neon.tech/damarun_academy/rest/v1"}
});
const ADMIN_EMAIL="mkbaialsanibabu@gmail.com";
const $=id=>document.getElementById(id);
const esc=value=>String(value??"").replace(/[&<>"']/g,ch=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]));
let students=[];
async function loadStudents(){
 $("studentStatus").textContent="Loading student accounts…";
 const term=$("studentSearch").value.trim();
 const {data,error}=await client.rpc("admin_list_students",{p_search:term||null});
 if(error){$("studentStatus").textContent=error.message;return;}
 students=data||[];
 $("totalStudents").textContent=students.length;
 $("premiumStudents").textContent=students.filter(s=>s.premium_active).length;
 renderStudents();
 $("studentStatus").textContent=students.length+" student account(s) found.";
}
function renderStudents(){
 $("studentList").innerHTML=students.length?students.map(s=>`<article class="student-card" data-user-id="${esc(s.user_id)}"><div><h3>${esc(s.full_name||"Student")}</h3><p>${esc(s.email)}</p><div class="student-meta">Joined ${esc(new Date(s.joined_at).toLocaleDateString())} · Email ${s.email_verified?"verified":"not verified"}</div><span class="premium-tag ${s.premium_active?"":"off"}">${s.premium_active?"PREMIUM ACTIVE":"FREE ACCOUNT"}</span></div><div class="actions"><button class="approve" data-premium="${s.premium_active?"off":"on"}">${s.premium_active?"Remove Premium":"Activate Premium"}</button></div></article>`).join(""):'<div class="empty">No student accounts found yet.</div>';
}
async function loadRequests(){
 $("pageStatus").textContent="Loading payment requests…";
 const {data,error}=await client.from("premium_requests").select("id,user_id,full_name,transfer_reference,status,created_at").eq("status","pending").order("created_at",{ascending:false});
 if(error){$("pageStatus").textContent=error.message;return;}
 const rows=data||[];$("pendingRequests").textContent=rows.length;
 $("requestList").innerHTML=rows.length?rows.map(row=>`<article class="request" data-id="${esc(row.id)}"><div class="request-top"><div><h3>${esc(row.full_name)}</h3><p>Transfer reference: <code>${esc(row.transfer_reference)}</code></p><p>Student ID: <code>${esc(row.user_id)}</code></p><p>Submitted: ${esc(new Date(row.created_at).toLocaleString())}</p></div><span class="pending">PENDING REVIEW</span></div><textarea class="note" maxlength="500" placeholder="Optional admin note"></textarea><div class="actions"><button class="approve" data-status="approved">Approve Premium</button><button class="reject" data-status="rejected">Reject request</button></div></article>`).join(""):'<div class="empty">No pending Premium requests.</div>';
 $("pageStatus").textContent=rows.length?rows.length+" request(s) waiting for review.":"All payment requests reviewed.";
}
async function refreshAll(){await Promise.all([loadStudents(),loadRequests()]);}
async function init(){
 try{
  const {data}=await client.auth.getSession();const user=data?.user;
  if(!user){$("gate").innerHTML='<strong>Administrator sign-in required</strong><p style="margin:9px 0 0;color:#aaa;line-height:1.7">Your admin dashboard is protected. Sign in using the configured administrator email. After sign-in, you will be returned here automatically.</p><div class="gate-actions"><a class="gate-primary" href="./auth.html?next=admin">Sign in as administrator</a><button class="gate-secondary" id="retryAdminSession" type="button">I have signed in — check again</button></div>';$("retryAdminSession").addEventListener("click",()=>{ $("gate").textContent="Checking your sign-in…"; init(); });return;}
  if((user.email||"").toLowerCase()!==ADMIN_EMAIL){$("gate").innerHTML='<strong>Access denied</strong><p style="margin:9px 0 0;color:#aaa;line-height:1.7">You are signed in as '+esc(user.email||"an unknown account")+'. Sign out and sign in with the configured administrator email.</p><div class="gate-actions"><a class="gate-primary" href="./auth.html">Open Student Account</a></div>';return;}
  $("gate").classList.add("hidden");$("dashboard").classList.remove("hidden");$("adminIdentity").textContent="SUPER ADMIN · "+user.email;
  await refreshAll();
 }catch(error){$("gate").textContent=error?.message||"Unable to verify administrator session.";}
}
$("refreshBtn").addEventListener("click",refreshAll);
let searchTimer; $("studentSearch").addEventListener("input",()=>{clearTimeout(searchTimer);searchTimer=setTimeout(loadStudents,300);});
$("studentList").addEventListener("click",async event=>{
 const button=event.target.closest("button[data-premium]");if(!button)return;
 const card=button.closest(".student-card");const userId=card?.dataset.userId;if(!userId)return;
 const active=button.dataset.premium==="on";
 if(!window.confirm(active?"Activate Premium for this student?":"Remove Premium from this student?"))return;
 button.disabled=true;$("studentStatus").textContent="Updating Premium access…";
 try{
  const {error}=await client.rpc("admin_set_student_premium",{p_user_id:userId,p_active:active});
  if(error)throw error;
  $("studentStatus").textContent=active?"Premium activated successfully.":"Premium access removed.";
  await loadStudents();
 }catch(error){$("studentStatus").textContent=error?.message||"Could not update Premium access.";button.disabled=false;}
});
$("requestList").addEventListener("click",async event=>{
 const button=event.target.closest("button[data-status]");if(!button)return;
 const card=button.closest(".request");const id=card?.dataset.id;if(!id)return;
 const status=button.dataset.status;
 if(status==="approved"&&!window.confirm("Confirm that you checked the OPay transfer and want to activate Premium for this student?"))return;
 button.disabled=true;$("pageStatus").textContent="Saving review…";
 const note=card.querySelector(".note").value.trim()||null;
 try{
  const {error}=await client.rpc("admin_review_premium_request",{p_request_id:id,p_status:status,p_note:note});
  if(error)throw error;
  $("pageStatus").textContent=status==="approved"?"Payment request approved. Premium access is active.":"Request rejected.";
  await Promise.all([loadRequests(),loadStudents()]);
 }catch(error){$("pageStatus").textContent=error?.message||"Could not save the review. Please refresh and try again.";button.disabled=false;}
});
init();