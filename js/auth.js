/* Frontend-only mock authentication using localStorage.
 * Note: This is strictly for UI demonstration — do not store real credentials.
 */
const Auth = (() => {
  const USERS_KEY = "grouphub_demo_users";
  const SESSION_KEY = "grouphub_demo_session";

  function readUsers() {
    try {
      const raw = localStorage.getItem(USERS_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  }

  function writeUsers(users) {
    localStorage.setItem(USERS_KEY, JSON.stringify(users));
  }

  function getCurrentUser() {
    try {
      const raw =
        localStorage.getItem(SESSION_KEY) ||
        sessionStorage.getItem(SESSION_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  function setSession(user, remember = true) {
    const payload = JSON.stringify({
      id: user.id,
      name: user.name,
      email: user.email
    });
    localStorage.removeItem(SESSION_KEY);
    sessionStorage.removeItem(SESSION_KEY);
    if (remember) {
      localStorage.setItem(SESSION_KEY, payload);
    } else {
      sessionStorage.setItem(SESSION_KEY, payload);
    }
  }

  function logout() {
    localStorage.removeItem(SESSION_KEY);
    sessionStorage.removeItem(SESSION_KEY);
    window.location.href = "index.html";
  }

  function isValidEmail(email) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  }

  function setFieldError(id, message) {
    const el = document.getElementById(id);
    if (el) el.textContent = message || "";
  }

  function showFormError(message) {
    const el = document.getElementById("authError");
    if (!el) return;
    if (!message) {
      el.classList.add("hidden");
      el.textContent = "";
      return;
    }
    el.textContent = message;
    el.classList.remove("hidden");
  }

  function attachPasswordToggle(buttonId, inputIds) {
    const btn = document.getElementById(buttonId);
    if (!btn) return;
    btn.addEventListener("click", () => {
      const firstInput = document.getElementById(inputIds[0]);
      if (!firstInput) return;
      const shouldShow = firstInput.type === "password";
      inputIds.forEach((id) => {
        const input = document.getElementById(id);
        if (input) input.type = shouldShow ? "text" : "password";
      });
      btn.textContent = shouldShow ? "Hide" : "Show";
    });
  }

  function initLoginPage() {
    const form = document.getElementById("loginForm");
    if (!form) return;

    attachPasswordToggle("togglePasswordBtn", ["loginPassword"]);

    form.addEventListener("submit", (event) => {
      event.preventDefault();
      showFormError("");
      setFieldError("loginEmailError", "");
      setFieldError("loginPasswordError", "");

      const email = document.getElementById("loginEmail").value.trim().toLowerCase();
      const password = document.getElementById("loginPassword").value;
      const remember = document.getElementById("rememberMe").checked;

      let hasError = false;
      if (!isValidEmail(email)) {
        setFieldError("loginEmailError", "Enter a valid email address.");
        hasError = true;
      }
      if (!password) {
        setFieldError("loginPasswordError", "Enter your password.");
        hasError = true;
      }
      if (hasError) return;

      const users = readUsers();
      const user = users.find((u) => u.email === email && u.password === password);
      if (!user) {
        showFormError("No matching demo account found. Please check your details or register first.");
        return;
      }

      setSession(user, remember);
      window.location.href = "index.html";
    });
  }

  function initRegisterPage() {
    const form = document.getElementById("registerForm");
    if (!form) return;

    attachPasswordToggle("togglePasswordBtn", ["registerPassword", "confirmPassword"]);

    form.addEventListener("submit", (event) => {
      event.preventDefault();
      showFormError("");
      setFieldError("fullNameError", "");
      setFieldError("registerEmailError", "");
      setFieldError("registerPasswordError", "");
      setFieldError("confirmPasswordError", "");
      setFieldError("acceptTermsError", "");

      const name = document.getElementById("fullName").value.trim();
      const email = document.getElementById("registerEmail").value.trim().toLowerCase();
      const password = document.getElementById("registerPassword").value;
      const confirmPassword = document.getElementById("confirmPassword").value;
      const accepted = document.getElementById("acceptTerms").checked;

      let hasError = false;
      if (name.length < 2) {
        setFieldError("fullNameError", "Enter your full name.");
        hasError = true;
      }
      if (!isValidEmail(email)) {
        setFieldError("registerEmailError", "Enter a valid email address.");
        hasError = true;
      }
      if (password.length < 6) {
        setFieldError("registerPasswordError", "Password must be at least 6 characters.");
        hasError = true;
      }
      if (confirmPassword !== password) {
        setFieldError("confirmPasswordError", "Passwords do not match.");
        hasError = true;
      }
      if (!accepted) {
        setFieldError("acceptTermsError", "Please confirm to continue.");
        hasError = true;
      }
      if (hasError) return;

      const users = readUsers();
      if (users.some((u) => u.email === email)) {
        showFormError("An account with this email already exists in this browser.");
        return;
      }

      const newUser = {
        id: "usr_" + Date.now(),
        name,
        email,
        password
      };
      users.push(newUser);
      writeUsers(users);
      setSession(newUser, true);
      window.location.href = "index.html";
    });
  }

  return {
    getCurrentUser,
    logout,
    initLoginPage,
    initRegisterPage
  };
})();
