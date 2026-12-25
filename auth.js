import { createClient } from "https://esm.sh/@neon/neon-js/supabase";
const client = createClient({
  auth: { url: "https://ep-wispy-mud-bjemc8t9.neonauth.c-3.eu-west-2.aws.neon.tech/damarun_academy/auth" },
  dataApi: { url: "https://ep-wispy-mud-bjemc8t9.apirest.c-3.eu-west-2.aws.neon.tech/damarun_academy/rest/v1" }
});
const $ = (id) => document.getElementById(id);
const show = (id, text) => { const el = $(id); if (el) el.textContent = text; };
function message(error) {
  return error?.message || "Something went wrong. Please try again.";
}
$("googleSignin").addEventListener("click", async () => {
  const button = $("googleSignin");
  button.disabled = true;
  button.innerHTML = '<span class="google-g">G</span> Connecting to Google…';
  show("signinStatus", "");
  try {
    await client.auth.signIn.social({
      provider: "google",
      callbackURL: "https://damarun-academy.pages.dev/auth.html" + (new URLSearchParams(window.location.search).get("next") === "admin" ? "?next=admin" : ""),
      newUserCallbackURL: "https://damarun-academy.pages.dev/auth.html" + (new URLSearchParams(window.location.search).get("next") === "admin" ? "?next=admin" : ""),
      errorCallbackURL: "https://damarun-academy.pages.dev/auth.html"
    });
  } catch (error) {
    show("signinStatus", "Google sign-in could not start: " + message(error));
    button.disabled = false;
    button.innerHTML = '<span class="google-g">G</span> Continue with Google';
  }
});
async function renderSession() {
  try {
    const { data } = await client.auth.getSession();
    const user = data?.user;
    if (!user) return;
    $("authForms").classList.add("hidden");
    $("accountPanel").classList.remove("hidden");
    $("studentGreeting").textContent = "Welcome, " + (user.name || "Student");
    $("studentEmail").textContent = user.email || "";
    if ((user.email || "").trim().toLowerCase() === "mkbaialsanibabu@gmail.com") {
      $("adminLink").classList.remove("hidden");
      if (new URLSearchParams(window.location.search).get("next") === "admin") {
        window.location.replace("./admin.html");
        return;
      }
    } else if (new URLSearchParams(window.location.search).get("next") === "admin") {
      show("signinStatus", "This Google account is not the configured administrator account.");
    }
    const params = new URLSearchParams(window.location.search);
    if (params.get("view") !== "account" && params.get("next") !== "admin") {
      window.location.replace("./student.html");
      return;
    }
    try {
      await client.from("student_profiles").insert({
        user_id: user.id,
        display_name: user.name || user.email || "Student",
        preferred_language: "en"
      });
    } catch (e) {
      // An existing profile is expected after the first sign-in.
    }
  } catch (error) {
    console.error("Session check failed", error);
  }
}
$("signoutBtn").addEventListener("click", async () => {
  try { await client.auth.signOut(); window.location.reload(); }
  catch (error) { show("premiumStatus", message(error)); }
});
renderSession();
