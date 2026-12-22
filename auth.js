import { createClient } from "https://esm.sh/@neon/neon-js";
const client = createClient({
  auth: { url: "https://ep-wispy-mud-bjemc8t9.neonauth.c-3.eu-west-2.aws.neon.tech/damarun_academy/auth" },
  dataApi: { url: "https://ep-wispy-mud-bjemc8t9.apirest.c-3.eu-west-2.aws.neon.tech/damarun_academy/rest/v1" }
});
const $ = (id) => document.getElementById(id);
const show = (id, message) => { $(id).textContent = message; };
function message(error) {
  const text = error?.message || "Something went wrong. Please try again.";
  if (/invalid.*(email|credential)|password/i.test(text)) return "Email or password is incorrect, or the password does not meet the requirements.";
  return text;
}
function setAuthTab(tab) {
  const signin = tab === "signin";
  $("signinCard").classList.toggle("active", signin);
  $("signupCard").classList.toggle("active", !signin);
  $("showSignin").classList.toggle("active", signin);
  $("showSignup").classList.toggle("active", !signin);
  $("showSignin").setAttribute("aria-selected", String(signin));
  $("showSignup").setAttribute("aria-selected", String(!signin));
}
$("showSignin").addEventListener("click", () => setAuthTab("signin"));
$("showSignup").addEventListener("click", () => setAuthTab("signup"));
$("switchToSignup").addEventListener("click", () => setAuthTab("signup"));
$("switchToSignin").addEventListener("click", () => setAuthTab("signin"));
$("forgotPassword").addEventListener("click", () => {
  $("forgotPanel").classList.toggle("hidden");
  $("resetEmail").value = $("signinEmail").value.trim();
  show("resetStatus", "");
});
$("googleSignin").addEventListener("click", async () => {
  const button = $("googleSignin");
  button.disabled = true; button.textContent = "Connecting to Google…";
  try {
    await client.auth.signIn.social({
      provider: "google",
      callbackURL: "https://damarun-academy.pages.dev/auth.html",
      newUserCallbackURL: "https://damarun-academy.pages.dev/auth.html",
      errorCallbackURL: "https://damarun-academy.pages.dev/auth.html"
    });
  } catch (error) {
    show("signinStatus", "Google sign-in could not start: " + message(error));
    button.disabled = false; button.textContent = "Continue with Google";
  }
});
$("resetRequestForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  const button = event.submitter;
  button.disabled = true; button.textContent = "Sending code…";
  show("resetStatus", "");
  const email = $("resetEmail").value.trim();
  try {
    await client.auth.forgetPassword.emailOtp({ email });
    $("resetCompleteForm").classList.remove("hidden");
    show("resetStatus", "If this email belongs to an account, a reset code has been sent. Check your inbox and spam folder.");
  } catch (error) {
    show("resetStatus", message(error));
  } finally {
    button.disabled = false; button.textContent = "Send reset code";
  }
});
$("resetCompleteForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  const button = event.submitter;
  button.disabled = true; button.textContent = "Updating password…";
  show("resetStatus", "");
  try {
    const email = $("resetEmail").value.trim();
    const otp = $("resetOtp").value.trim();
    const password = $("newPassword").value;
    await client.auth.emailOtp.checkVerificationOtp({ email, otp, type: "forget-password" });
    await client.auth.emailOtp.resetPassword({ email, otp, password });
    show("resetStatus", "Password changed successfully. You can now sign in with your new password.");
    $("resetCompleteForm").reset();
    $("resetCompleteForm").classList.add("hidden");
    $("forgotPanel").classList.add("hidden");
    $("signinEmail").value = email;
    setAuthTab("signin");
  } catch (error) {
    show("resetStatus", "Could not reset password: " + message(error) + ". Check the code and try again.");
  } finally {
    button.disabled = false; button.textContent = "Save new password";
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
    if ((user.email || "").toLowerCase() === "mkbaialsanibabu@gmail.com") $("adminLink").classList.remove("hidden");
    $("premiumName").value = user.name || "";
    try {
      await client.from("student_profiles").insert({
        user_id: user.id,
        display_name: user.name || user.email || "Student",
        preferred_language: "en"
      });
    } catch (e) {
      // Existing profile is expected after the first sign-in.
    }
  } catch (e) {
    console.error("Session check failed", e);
  }
}
$("signupForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  const button = event.submitter;
  button.disabled = true; button.textContent = "Creating account…";
  show("signupStatus", "");
  try {
    const { data } = await client.auth.signUp.email({
      name: $("signupName").value.trim(),
      email: $("signupEmail").value.trim(),
      password: $("signupPassword").value
    });
    if (data?.user) await renderSession();
    show("signupStatus", "Account created. You can now continue to your student space.");
  } catch (error) {
    show("signupStatus", message(error));
  } finally {
    button.disabled = false; button.textContent = "Create student account";
  }
});
$("signinForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  const button = event.submitter;
  button.disabled = true; button.textContent = "Signing in…";
  show("signinStatus", "");
  try {
    await client.auth.signIn.email({
      email: $("signinEmail").value.trim(),
      password: $("signinPassword").value,
      rememberMe: $("rememberMe").checked
    });
    await renderSession();
    show("signinStatus", "Signed in successfully.");\n    if (new URLSearchParams(window.location.search).get("next") === "admin" && $("signinEmail").value.trim().toLowerCase() === "mkbaialsanibabu@gmail.com") window.location.replace("./admin.html");
  } catch (error) {
    show("signinStatus", message(error));
  } finally {
    button.disabled = false; button.textContent = "Sign in";
  }
});
$("premiumForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  const button = event.submitter;
  button.disabled = true; button.textContent = "Sending request…";
  show("premiumStatus", "");
  try {
    const { data } = await client.auth.getSession();
    const user = data?.user;
    if (!user) throw new Error("Please sign in again.");
    const { error } = await client.from("premium_requests").insert({
      user_id: user.id,
      full_name: $("premiumName").value.trim(),
      transfer_reference: $("premiumReference").value.trim(),
      status: "pending"
    });
    if (error) throw error;
    show("premiumStatus", "Your request was submitted and is pending admin verification. Payment is not confirmed automatically.");
    $("premiumForm").reset();
    $("premiumName").value = user.name || "";
  } catch (error) {
    show("premiumStatus", message(error));
  } finally {
    button.disabled = false; button.textContent = "Send Premium request";
  }
});
$("signoutBtn").addEventListener("click", async () => {
  try { await client.auth.signOut(); window.location.reload(); }
  catch (error) { show("premiumStatus", message(error)); }
});
renderSession();
