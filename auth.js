/* SilverTV authentication and account panel — Supabase Auth. */
(() => {
  const SUPABASE_URL = "https://wfcspqztqaarvqemdxgt.supabase.co";
  const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_iNYlVsk3ygtS1CKOA11ZJw_ccjQmGCc";
  const AVATAR_BUCKET = "Silvertv profile";
  // Replace with the public Cloudflare Turnstile Site Key for silvertv24.vercel.app.
  const TURNSTILE_SITE_KEY = "0x4AAAAAAGYNNGMuOmi8hTKD";
  const AVATAR_LIMIT = 3 * 1024 * 1024;
  const $ = (id) => document.getElementById(id);
  const backdrop = $("authBackdrop");
  if (!backdrop) return;

  const client = window.supabase?.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);
  window.silverTvSupabase = client || null;
  window.silverTvOpenLogin = () => openAuth("login");
  window.showSilverTvPage = (pageId) => { if (pageId === "profile") { document.querySelectorAll(".page").forEach(p => p.classList.toggle("active", p.id === "profile")); document.querySelectorAll(".nav button[data-page]").forEach(b => b.classList.remove("active")); $("profileNavItem")?.classList.add("active"); $("pageTitle").textContent = "Profile"; history.pushState({pageId:"profile"}, "", "/profile/"); } };
  const accountBtn = $("accountBtn");
  const accountLabel = $("accountBtnLabel");
  const loginTab = $("loginTab");
  const registerTab = $("registerTab");
  const authTabs = document.querySelector(".auth-tabs");
  const loginForm = $("loginForm");
  const registerForm = $("registerForm");
  const message = $("authMessage");
  const accountManagement = $("accountManagement");
  let currentSession = null;
  let turnstileWidgetId = null;
  let captchaToken = null;

  function resetLoginCaptcha() {
    captchaToken = null;
    if (window.turnstile && turnstileWidgetId !== null) {
      try { window.turnstile.reset(turnstileWidgetId); } catch (_) {}
    }
  }
  function renderLoginCaptcha() {
    const container = $("loginTurnstile");
    if (!container || turnstileWidgetId !== null || !window.turnstile) return;
    if (!TURNSTILE_SITE_KEY || TURNSTILE_SITE_KEY === "PASTE_CLOUDFLARE_SITE_KEY_HERE") {
      container.textContent = "Security verification is not configured yet.";
      return;
    }
    turnstileWidgetId = window.turnstile.render(container, {
      sitekey: TURNSTILE_SITE_KEY,
      theme: "auto",
      callback: (token) => { captchaToken = token; },
      "expired-callback": () => { captchaToken = null; },
      "error-callback": () => { captchaToken = null; say("Security verification failed. Please try again.", "error"); }
    });
  }

  function say(text, kind = "") {
    message.textContent = text;
    message.className = `auth-message ${kind}`.trim();
    const modalMessage = $("authModalMessage");
    if (modalMessage) { modalMessage.textContent = text; modalMessage.className = `auth-message ${kind}`.trim(); }
  }
  function openAuth(mode = "login") {
    backdrop.classList.remove("profile-mode");
    backdrop.classList.add("open");
    backdrop.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";
    setMode(mode);
    if (mode === "login") renderLoginCaptcha();
    window.setTimeout(() => $(mode === "register" ? "googleSignUp" : "loginEmail")?.focus(), 50);
  }
  function closeAuth() {
    backdrop.classList.remove("open", "profile-mode");
    backdrop.setAttribute("aria-hidden", "true");
    document.body.style.overflow = "";
  }
  function setMode(mode) {
    const registering = mode === "register";
    if (authTabs) authTabs.hidden = false;
    loginForm.hidden = registering;
    registerForm.hidden = !registering;
    if (accountManagement) accountManagement.hidden = true;
    loginTab.classList.toggle("active", !registering);
    registerTab.classList.toggle("active", registering);
    loginTab.setAttribute("aria-selected", String(!registering));
    registerTab.setAttribute("aria-selected", String(registering));
    $("authTitle").textContent = registering ? "Create Account" : (currentSession ? "Your Account" : "Welcome Back");
    $("authSubtitle").textContent = registering ? "Create your account securely with Google." : "Sign in with your email address and password.";
    if (!registering) say("");
  }
  function updateAccount(session) {
    currentSession = session;
    const user = session?.user;
    if (!user) { if ($("profilePageSignedOut")) $("profilePageSignedOut").hidden = false; if (accountManagement) accountManagement.hidden = true; }
    else if ($("profile")?.classList.contains("active")) {
      accountManagement.hidden = false;
      $("profilePageSignedOut").hidden = true;
      const displayName = user.user_metadata?.username || user.user_metadata?.name || user.email?.split("@")[0] || "Account";
      $("profileName").value = user.user_metadata?.username || user.user_metadata?.name || "";
      $("profilePageName").textContent = displayName;
      $("profilePageEmail").textContent = user.email || "Manage your SilverTV account";
      setAvatarPreview(user.user_metadata?.avatar_url || user.user_metadata?.picture || "");
    }
    const avatarImg = $("accountAvatarImage");
    const avatarFallback = $("accountAvatarFallback");
    if (user) {
      const avatar = user.user_metadata?.avatar_url || user.user_metadata?.picture || "";
      accountLabel.textContent = user.user_metadata?.username || user.user_metadata?.name || user.email?.split("@")[0] || "Account";
      accountLabel.hidden = true;
      if (avatar) {
        avatarImg.src = avatar;
        avatarImg.hidden = false;
        avatarFallback.hidden = true;
      } else {
        avatarImg.hidden = true;
        avatarImg.removeAttribute("src");
        avatarFallback.textContent = (accountLabel.textContent.trim().slice(0, 1) || "♙").toUpperCase();
        avatarFallback.hidden = false;
      }
      accountBtn.classList.add("account-btn-profile");
      accountBtn.title = "View account profile";
    } else {
      accountLabel.hidden = false;
      accountLabel.textContent = "Sign In";
      avatarImg.hidden = true;
      avatarImg.removeAttribute("src");
      avatarFallback.hidden = false;
      avatarFallback.textContent = "♙";
      accountBtn.classList.remove("account-btn-profile");
      accountBtn.title = "Sign in or create an account";
    }
  }
  function showAccountPanel() {
    if (!currentSession?.user) {
      $("profilePageSignedOut").hidden = false;
      accountManagement.hidden = true;
      window.showSilverTvPage?.("profile");
      document.getElementById("sidebar")?.classList.remove("open");
      document.getElementById("overlay")?.classList.remove("show");
      return openAuth("login");
    }
    const user = currentSession.user;
    accountManagement.hidden = false;
    $("profilePageSignedOut").hidden = true;
    const displayName = user.user_metadata?.username || user.user_metadata?.name || user.email?.split("@")[0] || "Account";
    $("profileName").value = user.user_metadata?.username || user.user_metadata?.name || "";
    $("profilePageName").textContent = displayName;
    $("profilePageEmail").textContent = user.email || "Manage your SilverTV account";
    const avatar = user.user_metadata?.avatar_url || user.user_metadata?.picture || "";
    setAvatarPreview(avatar);
    say("");
    window.showSilverTvPage?.("profile");
    document.getElementById("sidebar")?.classList.remove("open");
    document.getElementById("overlay")?.classList.remove("show");
  }
  // Make Settings > Edit Profile use the same fast account-panel path as the Profile nav.
  window.showSilverTvAccountPanel = showAccountPanel;

  function setAvatarPreview(url) {
    const img = $("profileAvatarPreview");
    const fallback = $("profileAvatarFallback");
    if (url) {
      img.src = url;
      img.hidden = false;
      fallback.hidden = true;
    } else {
      img.removeAttribute("src");
      img.hidden = true;
      fallback.hidden = false;
    }
  }

  const accountMenu = $("accountMenu");
  const accountMenuWrap = $("accountMenuWrap");
  function toggleAccountMenu(force) {
    if (!currentSession?.user || !accountMenu) return;
    const open = typeof force === "boolean" ? force : accountMenu.hidden;
    accountMenu.hidden = !open;
    accountBtn?.setAttribute("aria-expanded", String(open));
  }
  accountBtn?.addEventListener("click", () => {
    if (currentSession?.user) toggleAccountMenu();
    else openAuth("login");
  });
  accountMenu?.addEventListener("click", (event) => {
    const item = event.target.closest("[data-account-page], [data-account-action]");
    if (!item) return;
    toggleAccountMenu(false);
    if (item.dataset.accountAction === "profile") { showAccountPanel(); return; }
    if (item.dataset.accountAction === "signout") { $("authLogout")?.click(); return; }
    const page = item.dataset.accountPage;
    if (page === "setting") { $("settingNavItem")?.click(); return; }
    document.querySelector(`.nav button[data-page="${page}"]`)?.click();
  });
  document.addEventListener("click", (event) => {
    if (!accountMenuWrap?.contains(event.target)) toggleAccountMenu(false);
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && accountMenu && !accountMenu.hidden) {
      toggleAccountMenu(false);
      accountBtn?.focus();
    }
  });
  $("profileNavItem")?.addEventListener("click", showAccountPanel);
  $("profilePageLogin")?.addEventListener("click", () => openAuth("login"));
  loginTab?.addEventListener("click", () => setMode("login"));
  registerTab?.addEventListener("click", () => setMode("register"));
  $("authClose")?.addEventListener("click", closeAuth);
  backdrop.addEventListener("click", (event) => { if (event.target === backdrop) closeAuth(); });
  document.addEventListener("keydown", (event) => { if (event.key === "Escape" && backdrop.classList.contains("open")) closeAuth(); });

  loginForm?.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!client) return say("Could not connect to the sign-in service. Please refresh the page.", "error");
    const submit = loginForm.querySelector("[type=submit]");
    submit.disabled = true;
    if (!captchaToken) {
      renderLoginCaptcha();
      submit.disabled = false;
      return say("Please complete the security verification before signing in.", "error");
    }
    say("Signing in…");
    const submittedCaptchaToken = captchaToken;
    try {
      const { data, error } = await client.auth.signInWithPassword({ email: $("loginEmail").value.trim(), password: $("loginPassword").value, options: { captchaToken: submittedCaptchaToken } });
      submit.disabled = false;
      if (error) { resetLoginCaptcha(); return say(error.message === "Invalid login credentials" ? "Account not found or password is incorrect." : error.message, "error"); }
      captchaToken = null;
      updateAccount(data.session);
      say("You’re signed in successfully.", "success");
      window.setTimeout(closeAuth, 700);
    } catch {
      submit.disabled = false;
      resetLoginCaptcha();
      say("Could not sign in. Please check your connection and try again.", "error");
    }
  });

  // Google signup, then name/password setup for first-time users.
  const googleButton = $("googleSignUp");
  const termsConsent = $("termsConsent");
  const termsConsentLink = $("termsConsentLink");
  if (termsConsent && googleButton) {
    googleButton.disabled = !termsConsent.checked;
    termsConsent.addEventListener("change", () => {
      googleButton.disabled = !termsConsent.checked;
    });
  }
  termsConsentLink?.addEventListener("click", (event) => {
    event.preventDefault();
    closeAuth();
    document.querySelector('.nav button[data-page="termsConditions"]')?.click();
  });
  const googleProfileForm = $("googleProfileForm");
  function showGoogleProfileSetup(user) {
    if (!user || user.user_metadata?.username) return;
    setMode("register");
    googleButton.hidden = true;
    googleProfileForm.hidden = false;
    $("googleProfileName").value = user.user_metadata?.full_name || user.user_metadata?.name || user.email?.split("@")[0] || "";
    $("authTitle").textContent = "Finish Your Account";
    $("authSubtitle").textContent = "Choose a name and password for future sign-ins.";
    say("");
    openAuth("register");
  }
  googleButton?.addEventListener("click", async () => {
    if (!termsConsent?.checked) return say("Please accept the Terms & Conditions before continuing.", "error");
    if (!client) return say("Could not connect to the sign-in service. Please refresh the page.", "error");
    googleButton.disabled = true;
    say("Redirecting to Google…");
    const { error } = await client.auth.signInWithOAuth({ provider: "google", options: { redirectTo: window.location.origin } });
    googleButton.disabled = false;
    if (error) say(error.message, "error");
  });
  googleProfileForm?.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!client || !currentSession?.user) return say("Please sign in with Google again to finish setup.", "error");
    const username = $("googleProfileName").value.trim();
    const password = $("googleProfilePassword").value;
    const confirmation = $("googleProfilePasswordConfirm").value;
    const submit = googleProfileForm.querySelector("[type=submit]");
    if (!username) return say("Please choose a display name.", "error");
    if (password.length < 6) return say("Password must be at least 6 characters.", "error");
    if (password !== confirmation) return say("Passwords do not match.", "error");
    submit.disabled = true;
    say("Saving your account…");
    try {
      const { data, error } = await client.auth.updateUser({ password, data: { username, name: username } });
      submit.disabled = false;
      if (error) return say(error.message, "error");
      updateAccount(data.user ? { ...currentSession, user: data.user } : currentSession);
      googleProfileForm.hidden = true;
      googleButton.hidden = false;
      googleProfileForm.reset();
      say("Your account is ready. You can now sign in with email and password.", "success");
      window.setTimeout(closeAuth, 1000);
    } catch {
      submit.disabled = false;
      say("Could not save your profile. Please try again.", "error");
    }
  });

  // Profile name editing is stored in Supabase Auth user metadata.
  $("saveProfileName")?.addEventListener("click", async () => {
    if (!client || !currentSession?.user) return;
    const name = $("profileName").value.trim();
    const button = $("saveProfileName");
    if (!name) return say("Display name cannot be empty.", "error");
    button.disabled = true;
    const { data, error } = await client.auth.updateUser({ data: { username: name, name } });
    button.disabled = false;
    if (error) return say(error.message, "error");
    updateAccount({ ...currentSession, user: data.user });
    say("Display name saved.", "success");
  });

  // User-selected PNG/JPG profile image; requires the Storage bucket named Silvertv profile and policies.
  $("profileAvatarFile")?.addEventListener("change", async (event) => {
    const file = event.target.files?.[0];
    if (!file || !client || !currentSession?.user) return;
    if (!["image/png", "image/jpeg"].includes(file.type)) { event.target.value = ""; return say("Please choose a PNG or JPG image.", "error"); }
    if (file.size > AVATAR_LIMIT) { event.target.value = ""; return say("Image must be 3 MB or smaller.", "error"); }
    const uid = currentSession.user.id;
    const ext = file.type === "image/png" ? "png" : "jpg";
    const path = `${uid}/avatar.${ext}`;
    say("Uploading profile photo…");
    try {
      const { error: uploadError } = await client.storage.from(AVATAR_BUCKET).upload(path, file, { upsert: true, contentType: file.type, cacheControl: "3600" });
      if (uploadError) { console.error("Supabase avatar upload error:", uploadError); return say(`Photo upload failed: ${uploadError.message || uploadError.error || "Unknown Storage error"} (code: ${uploadError.statusCode || uploadError.status || "n/a"})`, "error"); }
      const { data: publicData } = client.storage.from(AVATAR_BUCKET).getPublicUrl(path);
      const avatarUrl = `${publicData.publicUrl}?v=${Date.now()}`;
      const { data, error } = await client.auth.updateUser({ data: { avatar_url: avatarUrl, picture: avatarUrl } });
      if (error) return say(error.message, "error");
      updateAccount({ ...currentSession, user: data.user });
      setAvatarPreview(avatarUrl);
      say("Profile photo updated.", "success");
    } catch (err) {
      console.error("Supabase avatar upload exception:", err);
      say(`Photo upload failed: ${err?.message || String(err)}`, "error");
    }
  });


  const passwordModal = $("passwordModal");
  const passwordModalNote = $("passwordModalNote");
  function closePasswordModal() {
    passwordModal?.classList.remove("open");
    passwordModal?.setAttribute("aria-hidden", "true");
    $("profileNewPassword").value = "";
    $("profileConfirmPassword").value = "";
    passwordModalNote.textContent = "";
    document.querySelectorAll("[data-password-toggle]").forEach((button) => {
      const input = $(button.dataset.passwordToggle);
      if (input) input.type = "password";
      button.setAttribute("aria-pressed", "false");
    });
  }
  $("openPasswordModal")?.addEventListener("click", () => {
    passwordModal?.classList.add("open");
    passwordModal?.setAttribute("aria-hidden", "false");
    window.setTimeout(() => $("profileNewPassword")?.focus(), 80);
  });
  $("passwordModalClose")?.addEventListener("click", closePasswordModal);
  passwordModal?.addEventListener("click", (event) => { if (event.target === passwordModal) closePasswordModal(); });
  document.querySelectorAll("[data-password-toggle]").forEach((button) => {
    button.addEventListener("click", () => {
      const input = $(button.dataset.passwordToggle);
      if (!input) return;
      const reveal = input.type === "password";
      input.type = reveal ? "text" : "password";
      button.setAttribute("aria-pressed", String(reveal));
      button.setAttribute("aria-label", reveal ? "Hide password" : "Show password");
    });
  });
  $("saveProfilePassword")?.addEventListener("click", async () => {
    if (!client || !currentSession?.user) return;
    const pass = $("profileNewPassword").value;
    const confirm = $("profileConfirmPassword").value;
    const button = $("saveProfilePassword");
    if (pass.length < 6) { passwordModalNote.textContent = "Password must be at least 6 characters."; return; }
    if (pass !== confirm) { passwordModalNote.textContent = "Passwords do not match."; return; }
    button.disabled = true;
    passwordModalNote.textContent = "Saving password…";
    try {
      const { error } = await client.auth.updateUser({ password: pass });
      if (error) { passwordModalNote.textContent = error.message; return; }
      passwordModalNote.textContent = "Password changed successfully.";
      say("Password changed successfully.", "success");
      window.setTimeout(closePasswordModal, 1100);
    } catch {
      passwordModalNote.textContent = "Password change failed. Please try again.";
    } finally { button.disabled = false; }
  });
  document.addEventListener("keydown", (event) => { if (event.key === "Escape" && passwordModal?.classList.contains("open")) closePasswordModal(); });

  $("authLogout")?.addEventListener("click", async () => {
    if (!client) return;
    const confirmed = window.confirm("Are you sure you want to sign out of your SilverTV account?");
    if (!confirmed) return;
    const button = $("authLogout");
    button.disabled = true;
    const { error } = await client.auth.signOut();
    button.disabled = false;
    if (error) return say(error.message, "error");
    updateAccount(null);
    closeAuth();
  });

  $("deleteAccount")?.addEventListener("click", async () => {
    if (!client || !currentSession?.user) return;
    const confirmed = window.confirm("Delete your SilverTV account permanently? This action cannot be undone.");
    if (!confirmed) return;
    const button = $("deleteAccount");
    button.disabled = true;
    say("Deleting account…");
    const { error } = await client.rpc("delete_my_account");
    button.disabled = false;
    if (error) return say(`Account deletion failed: ${error.message}. If the delete function has not been installed, run supabase/sql/delete_my_account.sql in the Supabase SQL Editor.`, "error");
    updateAccount(null);
    closeAuth();
    say("Account deleted.", "success");
  });

  if (!client) {
    accountBtn?.addEventListener("click", () => say("The Supabase library did not load. Please check your internet connection.", "error"));
  } else {
    client.auth.getSession().then(({ data }) => {
      updateAccount(data.session);
      window.dispatchEvent(new CustomEvent("silverTvAuthChange", { detail: { session: data.session } }));
      if (data.session?.user?.app_metadata?.provider === "google" && !data.session.user.user_metadata?.username) showGoogleProfileSetup(data.session.user);
    });
    client.auth.onAuthStateChange((event, session) => {
      updateAccount(session);
      window.dispatchEvent(new CustomEvent("silverTvAuthChange", { detail: { session } }));
      if (event === "SIGNED_IN" && session?.user?.app_metadata?.provider === "google" && !session.user.user_metadata?.username) {
        window.setTimeout(() => showGoogleProfileSetup(session.user), 0);
      }
    });
  }
})();
