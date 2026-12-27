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
 $("requestList").innerHTML=rows.length?rows.map(row=>`<article class="request" data-id="${esc(row.id)}" data-user-id="${esc(row.user_id)}"><div class="request-top"><div><h3>${esc(row.full_name)}</h3><p>Transfer reference: <code>${esc(row.transfer_reference)}</code></p><p>Student ID: <code>${esc(row.user_id)}</code></p><p>Submitted: ${esc(new Date(row.created_at).toLocaleString())}</p></div><span class="pending">PENDING REVIEW</span></div><textarea class="note" maxlength="500" placeholder="Optional admin note"></textarea><div class="actions"><button class="approve" data-status="approved">Approve Premium</button><button class="reject" data-status="rejected">Reject request</button></div></article>`).join(""):'<div class="empty">No pending Premium requests.</div>';
 $("pageStatus").textContent=rows.length?rows.length+" request(s) waiting for review.":"All payment requests reviewed.";
}
async function loadAds(){
 const host=$("adCampaignList");if(!host)return;const status=$("adCampaignStatus");status.textContent="Loading advertiser submissions…";
 try{const tokenResult=await client.auth.token();const token=typeof tokenResult==="string"?tokenResult:(tokenResult?.data?.token||tokenResult?.token||null);if(!token)throw new Error("Please sign in again.");
 const response=await fetch("/api/ads/admin",{headers:{Authorization:"Bearer "+token}});const data=await response.json();if(!response.ok)throw new Error(data.error||"Could not load adverts.");
 const rows=data.ads||[];host.innerHTML=rows.length?rows.map(ad=>'<article class="request" data-ad-id="'+esc(ad.id)+'"><div class="request-top"><div><h3>'+esc(ad.title)+'</h3><p>'+esc(ad.description)+'</p><p>Advertiser: '+esc(ad.advertiser_email)+' · ₦'+Number(ad.amount).toLocaleString()+' · '+esc(ad.duration_days)+' days</p><p>Placement: '+esc(ad.placement)+' · Status: '+esc(ad.status)+'</p><p><a href="'+esc(ad.image_url)+'" target="_blank" rel="noopener">View image</a> · <a href="'+esc(ad.target_url)+'" target="_blank" rel="noopener">Open destination</a></p></div><span class="pending">'+esc(ad.status).toUpperCase()+'</span></div>'+(ad.status==="pending_review"?'<div class="actions"><button class="approve" data-ad-status="approved">Approve & publish</button><button class="reject" data-ad-status="rejected">Reject advert</button></div>':'')+'</article>').join(""):'<div class="empty">No advertiser campaigns yet.</div>';
 status.textContent=rows.length+" advertiser campaign(s).";
 }catch(error){status.textContent=error.message||"Could not load advertiser campaigns.";}
}
async function refreshAll(){await Promise.all([loadStudents(),loadRequests(),loadLearningContent(),loadAds()]);}
$("runDiagnostics").addEventListener("click",async()=>{
 const button=$("runDiagnostics"),status=$("diagnosticStatus"),host=$("diagnosticResults");
 button.disabled=true;button.textContent="Testing…";status.textContent="Checking provider connections. This may take a few seconds…";host.replaceChildren();
 try{
  const tokenResult=await client.auth.token();
  const token=typeof tokenResult==="string"?tokenResult:(tokenResult?.data?.token||tokenResult?.token||null);
  if(!token)throw new Error("Please sign in again as administrator.");
  const response=await fetch("/api/diagnostics",{method:"POST",headers:{Authorization:"Bearer "+token}});
  const data=await response.json();
  if(!response.ok)throw new Error(data.error||"API diagnostics failed.");
  for(const item of data.checks||[]){
   const card=document.createElement("article");card.className="diagnostic-item";
   const name=document.createElement("strong");name.textContent=item.name;
   const result=document.createElement("small");
   if(item.status==="working"){result.className="ok";result.textContent="WORKING · "+item.latencyMs+" ms · HTTP "+item.httpStatus;}
   else if(item.status==="not_configured"){result.className="missing";result.textContent="NOT CONFIGURED";}
   else{result.className="bad";result.textContent="ERROR · "+(item.error||("HTTP "+(item.httpStatus||"unknown")))+(item.latencyMs?" · "+item.latencyMs+" ms":"");}
   card.append(name,result);host.append(card);
  }
  status.textContent="Test completed: "+(data.checks||[]).filter(x=>x.status==="working").length+" working, "+(data.checks||[]).filter(x=>x.status==="error").length+" errors, "+(data.checks||[]).filter(x=>x.status==="not_configured").length+" not configured.";
 }catch(error){status.textContent=error?.message||"Could not run diagnostics.";}
 finally{button.disabled=false;button.textContent="Run API tests";}
});
$("adCampaignList")?.addEventListener("click",async event=>{
 const button=event.target.closest("button[data-ad-status]");if(!button)return;const card=button.closest("[data-ad-id]");const id=card?.dataset.adId;if(!id)return;
 if(!window.confirm(button.dataset.adStatus==="approved"?"Approve and publish this paid advert?":"Reject this advert?"))return;
 button.disabled=true;try{const tr=await client.auth.token();const token=typeof tr==="string"?tr:(tr?.data?.token||tr?.token||null);const response=await fetch("/api/ads/admin",{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+token},body:JSON.stringify({id,status:button.dataset.adStatus})});const data=await response.json();if(!response.ok)throw new Error(data.error||"Review failed.");await loadAds();}catch(error){$("adCampaignStatus").textContent=error.message||"Could not review advert.";button.disabled=false;}
});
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
  const updated=students.find(s=>s.user_id===userId);
  if(!updated||updated.premium_active!==active)throw new Error("The database did not confirm the requested Premium status. Refresh and check the entitlement record.");
  $("studentStatus").textContent=active?"Verified: Premium is active for this student.":"Verified: Premium access has been removed.";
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
  if(status==="approved"){const student=students.find(s=>s.user_id===card.dataset.userId);if(student&&!student.premium_active)throw new Error("Request was reviewed, but Premium entitlement is not active. Check the database function.");}
 }catch(error){$("pageStatus").textContent=error?.message||"Could not save the review. Please refresh and try again.";button.disabled=false;}
});

async function loadLearningContent(){
 const status=$("contentStatus");if(status)status.textContent="Loading courses and lessons…";
 const [courseResult,lessonResult]=await Promise.all([
  client.from("courses").select("id,slug,title,description,level,is_premium,published").order("created_at",{ascending:false}),
  client.from("lessons").select("id,course_id,slug,title,sort_order,is_premium,published,duration_minutes,video_url,resource_url").order("sort_order",{ascending:true})
 ]);
 if(courseResult.error)throw courseResult.error;if(lessonResult.error)throw lessonResult.error;
 const courses=courseResult.data||[],lessons=lessonResult.data||[];
 $("lessonCourse").innerHTML='<option value="">Choose a course…</option>'+courses.map(c=>'<option value="'+esc(c.id)+'">'+esc(c.title)+'</option>').join("");
 $("courseList").innerHTML=courses.length?courses.map(c=>'<article class="content-row"><div><strong>'+esc(c.title)+'</strong><small>'+esc(c.slug)+' · '+(c.is_premium?'PREMIUM':'FREE')+' · '+(c.published?'PUBLISHED':'DRAFT')+'</small></div><button type="button" data-content-type="course" data-content-id="'+esc(c.id)+'" data-published="'+String(c.published)+'">'+(c.published?'Unpublish':'Publish')+'</button></article>').join(""):'<div class="empty">No courses yet. Create your first course above.</div>';
 const courseNames=new Map(courses.map(c=>[c.id,c.title]));
 $("lessonList").innerHTML=lessons.length?lessons.map(l=>'<article class="content-row"><div><strong>'+esc(l.title)+'</strong><small>'+esc(courseNames.get(l.course_id)||'Course')+' · '+Number(l.duration_minutes||10)+' min · '+(l.video_url?'VIDEO · ':'')+(l.resource_url?'RESOURCE · ':'')+(l.is_premium?'PREMIUM':'FREE')+' · '+(l.published?'PUBLISHED':'DRAFT')+'</small></div><button type="button" data-content-type="lesson" data-content-id="'+esc(l.id)+'" data-published="'+String(l.published)+'">'+(l.published?'Unpublish':'Publish')+'</button></article>').join(""):'<div class="empty">No lessons yet. Add a lesson to a course above.</div>';
 if(status)status.textContent=courses.length+' course(s) and '+lessons.length+' lesson(s) loaded.';
}
$("courseForm").addEventListener("submit",async event=>{
 event.preventDefault();const status=$("contentStatus");status.textContent="Creating course…";
 const slug=$("courseSlug").value.trim().toLowerCase().replace(/[^a-z0-9-]+/g,"-").replace(/^-|-$/g,"");
 try{
  const {error}=await client.from("courses").insert({title:$("courseTitle").value.trim(),slug,description:$("courseDescription").value.trim(),level:$("courseLevel").value,is_premium:$("coursePremium").checked,published:$("coursePublished").checked});
  if(error)throw error;$("courseForm").reset();$("coursePublished").checked=true;status.textContent="Course created.";await loadLearningContent();
 }catch(error){status.textContent=error?.message||"Could not create course.";}
});
$("lessonForm").addEventListener("submit",async event=>{
 event.preventDefault();const status=$("contentStatus");status.textContent="Adding lesson…";
 const slug=$("lessonSlug").value.trim().toLowerCase().replace(/[^a-z0-9-]+/g,"-").replace(/^-|-$/g,"");
 try{
  const existing=await client.from("lessons").select("sort_order").eq("course_id",$("lessonCourse").value).order("sort_order",{ascending:false}).limit(1);
  if(existing.error)throw existing.error;
  const order=Number(existing.data?.[0]?.sort_order||0)+1;
  const row={course_id:$("lessonCourse").value,title:$("lessonTitle").value.trim(),slug,content:$("lessonContent").value.trim(),sort_order:order,duration_minutes:Number($("lessonDuration").value),video_url:$("lessonVideo").value.trim()||null,resource_url:$("lessonResource").value.trim()||null,is_premium:$("lessonPremium").checked,published:$("lessonPublished").checked};
  const {error}=await client.from("lessons").insert(row);if(error)throw error;
  $("lessonForm").reset();$("lessonDuration").value=10;$("lessonPublished").checked=true;status.textContent="Lesson added.";await loadLearningContent();
 }catch(error){status.textContent=error?.message||"Could not add lesson.";}
});
$("courseList").addEventListener("click",toggleLearningPublication);
$("lessonList").addEventListener("click",toggleLearningPublication);
async function toggleLearningPublication(event){
 const button=event.target.closest("button[data-content-type]");if(!button)return;
 const type=button.dataset.contentType,id=button.dataset.contentId,wasPublished=button.dataset.published==="true";
 button.disabled=true;$("contentStatus").textContent="Updating publication status…";
 try{const {error}=await client.from(type==="course"?"courses":"lessons").update({published:!wasPublished}).eq("id",id);if(error)throw error;await loadLearningContent();}
 catch(error){$("contentStatus").textContent=error?.message||"Could not update publication status.";button.disabled=false;}
}

init();