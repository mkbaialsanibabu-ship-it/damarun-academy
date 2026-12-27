(()=>{
"use strict";
const KEY="damarun_language";
const phrases={
"Home":"Gida","Profile":"Bayanan martaba","My profile":"Bayanan martabata","Dashboard":"Allon karatu","My Dashboard":"Allon karatuna","Student Dashboard":"Allon karatun ɗalibi","Admin Dashboard":"Allon kula da admin","Sign in":"Shiga","Sign out":"Fita","Log out":"Fita","Back to home":"Komawa gida","Back":"Komawa","Back to dashboard":"Komawa allon karatu","Get started":"Fara yanzu","Start learning":"Fara koyo","Continue learning":"Ci gaba da koyo","Learning paths":"Hanyoyin koyo","Courses":"Darussa","Lessons":"Darussa","My courses":"Darussana","My learning":"Koyona","Learning progress":"Ci gaban koyo","Your progress":"Ci gabanka","Progress":"Ci gaba","Completed":"An kammala","In progress":"Ana kan yi","Not started":"Ba a fara ba","Start course":"Fara darasi","Open course":"Buɗe darasi","View course":"Duba darasi","View all":"Duba duka","Explore path":"Duba hanyar koyo","Website Development":"Gina shafukan yanar gizo","Mobile App Development":"Gina manhajojin waya","AI & No-Code Building":"AI da gina manhaja ba tare da code ba","AI Teacher":"Malamin AI","Ask your AI Teacher":"Tambayi malamin AI","Ask a question":"Yi tambaya","Send":"Aika","Submit":"Tura","Save":"Ajiye","Cancel":"Soke","Close":"Rufe","Delete":"Goge","Edit":"Gyara","Update":"Sabunta","Search":"Bincika","Search students":"Nemo ɗalibai","Loading...":"Ana lodawa...","Loading":"Ana lodawa","Please wait...":"A jira kaɗan...","Try again":"Sake gwadawa","Refresh":"Sabunta","Welcome":"Barka da zuwa","Welcome back":"Barka da dawowa","Good morning":"Ina kwana","Good afternoon":"Ina wuni","Good evening":"Barka da yamma","Your account":"Asusunka","Account settings":"Saitunan asusu","Student":"Ɗalibi","Students":"Ɗalibai","All students":"Dukkan ɗalibai","Manage students":"Gudanar da ɗalibai","Student management":"Gudanar da ɗalibai","Premium":"Premium","Unlock Premium":"Buɗe Premium","Premium access":"Damar Premium","Activate Premium":"Kunna Premium","Deactivate Premium":"Kashe Premium","Payment":"Biya","Payments":"Biya","Bank transfer":"Canjin kuɗi ta banki","Transfer reference":"Lambar shaidar canja kuɗi","Full name":"Cikakken suna","Account name":"Sunan asusu","Account number":"Lambar asusu","Copy account number":"Kwafi lambar asusu","Payment pending":"Ana jiran tabbatar da biya","Pending":"Ana jira","Approved":"An amince","Rejected":"An ƙi","Manual approval":"Tabbatarwa da hannu","Admin":"Admin","Administrator":"Mai kula da tsarin","Settings":"Saituna","Language":"Yare","Choose language":"Zaɓi yare","English":"Turanci","Hausa":"Hausa","Change language":"Canja yare","Your language preference has been saved.":"An ajiye zaɓin yarenka.","Daily challenge":"Kalubalen yau","Rewards":"Kyaututtuka","My rewards":"Kyaututtukana","Project Studio":"Dakin ayyuka","Prompt Library":"Taskar umarnin AI","AI Development":"Gina manhaja da AI","Online Classroom":"Ajin koyarwa na yanar gizo","Create project":"Ƙirƙiri aiki","Build a project":"Gina aiki","Choose a course":"Zaɓi darasi","Learn and practise":"Koyi sannan ka yi atisaye","Practice":"Yi atisaye","Create":"Ƙirƙira","Learn":"Koyi","Next":"Na gaba","Previous":"Na baya","Finish":"Kammala","Start":"Fara","Watch lesson":"Kalli darasi","Read lesson":"Karanta darasi","Take quiz":"Amsa tambayoyi","Your name":"Sunanka","Email address":"Adireshin imel","Email":"Imel","Password":"Kalmar sirri","Continue with Google":"Ci gaba da Google","Sign in with Google":"Shiga da Google","Create your account":"Ƙirƙiri asusunka","Something went wrong. Please try again.":"Wani abu bai yi daidai ba. Sake gwadawa.","Connection issue":"Matsalar haɗi","Ready":"A shirye","Thinking...":"Ana tunani...","Thinking":"Ana tunani","Reply language":"Yaren amsa","Same language as my question":"Yaren tambayata","Talk mode: Off":"Yanayin magana: a kashe","Talk mode: On":"Yanayin magana: a kunne","Listening...":"Ana sauraro...","Message":"Saƙo","Type your question here...":"Rubuta tambayarka a nan...","Ask me anything about building websites and apps.":"Tambaye ni duk abin da ya shafi gina shafukan yanar gizo da manhajoji.","No students found.":"Ba a sami ɗalibai ba.","No results found.":"Ba a sami sakamako ba.","Save changes":"Ajiye sauye-sauye","Upload photo":"Loda hoto","Remove photo":"Cire hoto","Change photo":"Canja hoto","Your profile":"Bayanan martabarka","Profile photo":"Hoton bayanan martaba","Learning streak":"Jerin kwanakin koyo","Points":"Maki","Badges":"Alamomin nasara","Your learning journey":"Tafiyar koyonka","Choose your direction":"Zaɓi hanyar da kake so","Find your learning path.":"Nemo hanyar koyonka.","Build your skills. Create your future.":"Gina ƙwarewarka. Ƙirƙiri makomarka.","Learn at your pace. Build something real.":"Koyi a lokacinka. Gina abu na zahiri.","Knowledge is good.":"Ilimi yana da kyau.","What you build is better.":"Abin da ka gina ya fi kyau.","Explore learning paths":"Duba hanyoyin koyo","Discover our approach":"Koyi tsarinmu","Go further":"Ci gaba fiye da haka","Start curious.":"Fara da sha'awa.","Leave capable.":"Fita da ƙwarewa.","About us":"Game da mu","How it works":"Yadda yake aiki","Choose a course":"Zaɓi darasi","Pick what you want to learn.":"Zaɓi abin da kake son koya.","Follow short lessons and try each task.":"Bi gajerun darussa sannan ka gwada kowane aiki.","Get help whenever something is unclear.":"Samu taimako duk lokacin da wani abu bai bayyana ba."
};
const attrs=["placeholder","title","aria-label","data-tooltip"];
const LANGUAGES=[{code:"en",name:"English"},{code:"ha",name:"Hausa"},{code:"yo",name:"Yorùbá"},{code:"ig",name:"Igbo"},{code:"pcm",name:"Nigerian Pidgin"},{code:"kau",name:"Kanuri"},{code:"ff",name:"Fulfulde"}];
function lang(){const saved=localStorage.getItem(KEY);return LANGUAGES.some(x=>x.code===saved)?saved:"en";}
function translateNode(node,to){
 if(node.nodeType===Node.TEXT_NODE){const raw=node.nodeValue;if(!raw||!raw.trim())return;const key=raw.trim();if(to==="ha"&&phrases[key])node.nodeValue=raw.replace(key,phrases[key]);else if(to!=="ha"){const found=Object.entries(phrases).find(([,v])=>v===key);if(found)node.nodeValue=raw.replace(key,found[0]);}return;}
 if(node.nodeType!==Node.ELEMENT_NODE)return;
 if(node.matches("script,style,code,pre,textarea,input,svg,math,[data-no-translate]"))return;
 for(const a of attrs){const v=node.getAttribute(a);if(!v)continue;if(to==="ha"&&phrases[v])node.setAttribute(a,phrases[v]);else if(to!=="ha"){const found=Object.entries(phrases).find(([,x])=>x===v);if(found)node.setAttribute(a,found[0]);}}
 for(const child of node.childNodes)translateNode(child,to);
}
function apply(to){
 const selected=LANGUAGES.find(x=>x.code===to)||LANGUAGES[0];
 document.documentElement.lang=selected.code;document.documentElement.dataset.language=selected.code;
 translateNode(document.body,to);
 const selector=document.getElementById("damarunLanguageSelect");if(selector)selector.value=selected.code;
 document.dispatchEvent(new CustomEvent("damarun:languagechange",{detail:{language:selected.code,name:selected.name}}));
}
function init(){
 let selector=document.getElementById("damarunLanguageSelect");
 if(!selector)selector=document.createElement("select");
 selector.id="damarunLanguageSelect";
 selector.classList.add("damarun-language-select");
 selector.setAttribute("aria-label","Choose language");
 selector.innerHTML=LANGUAGES.map(x=>'<option value="'+x.code+'">'+x.name+'</option>').join("");
 const aiActions=document.querySelector(".ai-topbar .ai-top-actions");
 if(aiActions){
  const upgrade=aiActions.querySelector(".ai-upgrade-top");
  aiActions.insertBefore(selector,upgrade||aiActions.firstChild);
 }else{
  selector.style.cssText="position:fixed;right:14px;top:14px;z-index:999;border:1px solid #b58b42;background:#17140e;color:#f2d38a;border-radius:999px;padding:10px 12px;font-weight:800;max-width:170px;box-shadow:0 5px 22px #0008";
  if(!selector.isConnected)document.body.appendChild(selector);
 }
 if(!document.getElementById("damarunLanguageControlStyles")){
  const style=document.createElement("style");style.id="damarunLanguageControlStyles";
  style.textContent=".damarun-language-select{box-sizing:border-box;border:1px solid #b58b42;background:#17140e;color:#f2d38a;border-radius:10px;padding:8px 7px;font-size:10px;font-weight:800;box-shadow:0 4px 14px #0006;max-width:92px;min-width:0;flex:0 1 92px;position:static;z-index:2}.ai-topbar{gap:8px;min-width:0}.ai-topbar>div:first-child{min-width:0}.ai-topbar>div:first-child>div{min-width:0}.ai-top-actions{gap:6px!important;flex:0 0 auto}.ai-upgrade-top{padding:8px 9px!important;font-size:10px!important}.ai-round-action{width:40px!important;height:40px!important;flex:0 0 40px}@media(max-width:420px){.ai-topbar{padding-left:8px!important;padding-right:8px!important}.ai-topbar>div{gap:7px!important}.ai-top-actions{gap:5px!important}.damarun-language-select{width:74px;max-width:74px;flex-basis:74px;padding:8px 5px;font-size:9px}.ai-upgrade-top{padding:7px 7px!important;font-size:9px!important}.ai-round-action{width:36px!important;height:36px!important;flex-basis:36px}}@media(max-width:360px){.ai-topbar strong{font-size:13px!important}.ai-topbar small{display:none}.damarun-language-select{width:66px;max-width:66px;flex-basis:66px}.ai-upgrade-top{padding:7px 6px!important;font-size:8px!important}}";
  document.head.appendChild(style);
 }
 selector.addEventListener("change",()=>{localStorage.setItem(KEY,selector.value);apply(selector.value);});
 apply(lang());
 const observer=new MutationObserver(records=>{const to=lang();for(const rec of records){for(const n of rec.addedNodes)translateNode(n,to);}});
 observer.observe(document.body,{childList:true,subtree:true});
 window.DAMARUN_LANGUAGE={get:lang,set(to){if(!LANGUAGES.some(x=>x.code===to))return;localStorage.setItem(KEY,to);apply(to);},languages:LANGUAGES};
}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init,{once:true});else init();
})();