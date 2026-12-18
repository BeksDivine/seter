/* Frontend client for the Meta WhatsApp Cloud API verification endpoints.
 *
 * Calls server.js (/api/whatsapp/*) so Meta API credentials, CSPRNG code
 * generation, HMAC-SHA256 hashing, expiration, and rate limiting stay strictly
 * on the backend server.
 */
const WhatsAppVerify = (() => {
  let tickerId = null;
  let onStateChangeCallback = null;

  let step = "idle"; // "idle" | "phone" | "code"
  let draftCountryCode = "+1";
  let draftPhone = "";

  let serverReachable = true;
  let apiConfigured = false;
  let demoFallbackEnabled = false;
  let templateMode = false;

  let connection = null; // Verified connection returned by the server
  let challengeMeta = null; // { formattedPhone, expiresAt, cooldownUntil, sendsRemaining, attemptsRemaining, demoCode }

  function sanitizeDigits(value) {
    return String(value || "").replace(/\D/g, "");
  }

  function isFileProtocol() {
    return window.location.protocol === "file:";
  }

  function formatCountdown(ms) {
    const totalSec = Math.max(0, Math.ceil(ms / 1000));
    const min = Math.floor(totalSec / 60);
    const sec = totalSec % 60;
    return `${String(min).padStart(2, "0")}:${String(sec).padStart(2, "0")}`;
  }

  function notifyChange() {
    if (typeof onStateChangeCallback === "function") onStateChangeCallback();
  }

  function setInlineMessage(type, text) {
    const el = document.getElementById("waVerifyMessage");
    if (!el) return;
    if (!text) {
      el.className = "alert hidden";
      el.textContent = "";
      return;
    }
    el.className = `alert alert-${type}`;
    el.textContent = text;
  }

  function showLocalToast(message) {
    const container = document.getElementById("toastContainer");
    if (!container) return;
    const toast = document.createElement("div");
    toast.className = "toast";
    toast.textContent = message;
    container.appendChild(toast);
    setTimeout(() => toast.remove(), 3200);
  }

  function stopTicker() {
    if (tickerId) {
      clearInterval(tickerId);
      tickerId = null;
    }
  }

  function startTicker() {
    stopTicker();
    tickerId = setInterval(updateTimers, 1000);
  }

  function updateTimers() {
    if (step !== "code" || !challengeMeta) {
      stopTicker();
      return;
    }
    const now = Date.now();
    const expiryEl = document.getElementById("waExpiryTimer");
    const resendBtn = document.getElementById("waResendBtn");
    const rateHintEl = document.getElementById("waRateHint");

    const remainingExpiry = challengeMeta.expiresAt - now;
    const remainingCooldown = challengeMeta.cooldownUntil - now;
    const sendsLeft = Number(challengeMeta.sendsRemaining || 0);
    const attemptsLeft = Number(challengeMeta.attemptsRemaining ?? 5);

    if (expiryEl) {
      if (attemptsLeft <= 0) {
        expiryEl.textContent = "Locked — too many attempts";
        expiryEl.classList.add("expired");
      } else if (remainingExpiry <= 0) {
        expiryEl.textContent = "Code expired";
        expiryEl.classList.add("expired");
      } else {
        expiryEl.textContent = `Expires in ${formatCountdown(remainingExpiry)}`;
        expiryEl.classList.remove("expired");
      }
    }

    if (resendBtn) {
      if (sendsLeft <= 0) {
        resendBtn.disabled = true;
        resendBtn.textContent = "Resend limit reached";
      } else if (remainingCooldown > 0) {
        resendBtn.disabled = true;
        resendBtn.textContent = `Resend code (${Math.ceil(remainingCooldown / 1000)}s)`;
      } else {
        resendBtn.disabled = false;
        resendBtn.textContent = "Resend code";
      }
    }

    if (rateHintEl) {
      rateHintEl.textContent = `${sendsLeft} resend${sendsLeft === 1 ? "" : "s"} remaining · ${Math.max(
        0,
        attemptsLeft
      )} attempt${attemptsLeft === 1 ? "" : "s"} left`;
    }
  }

  async function apiRequest(url, options = {}) {
    if (isFileProtocol()) {
      throw new Error("SERVER_REQUIRED");
    }
    const response = await fetch(url, {
      ...options,
      headers: {
        "Content-Type": "application/json",
        ...(options.headers || {})
      }
    });
    const data = await response.json().catch(() => ({}));
    return { status: response.status, ok: response.ok, data };
  }

  async function refreshStatus() {
    const user = Auth.getCurrentUser();
    if (isFileProtocol()) {
      serverReachable = false;
      apiConfigured = false;
      connection = null;
      render();
      return;
    }

    try {
      const qs = user ? `?userId=${encodeURIComponent(user.id)}` : "";
      const res = await apiRequest(`/api/whatsapp/status${qs}`);
      if (!res.ok) throw new Error("STATUS_FAILED");
      serverReachable = true;
      apiConfigured = Boolean(res.data.apiConfigured);
      demoFallbackEnabled = Boolean(res.data.demoFallbackEnabled);
      templateMode = Boolean(res.data.templateMode);
      connection = res.data.connection || null;
      if (connection) {
        step = "idle";
        challengeMeta = null;
      }
    } catch {
      serverReachable = false;
      apiConfigured = false;
      connection = null;
    }

    render();
    notifyChange();
  }

  function getConnection(userId) {
    if (!userId || !connection || connection.userId !== userId) return null;
    return connection;
  }

  function startFlow() {
    const user = Auth.getCurrentUser();
    if (!user) {
      window.location.href = "login.html";
      return;
    }
    if (connection && connection.userId === user.id) return;
    step = "phone";
    render();
    const phoneInput = document.getElementById("waVerifyPhone");
    if (phoneInput) phoneInput.focus();
  }

  async function sendCodeRequest(user, countryCode, phone) {
    try {
      const res = await apiRequest("/api/whatsapp/send-code", {
        method: "POST",
        body: JSON.stringify({ userId: user.id, countryCode, phone })
      });
      if (!res.ok) {
        if (res.data.cooldownUntil && challengeMeta) {
          challengeMeta.cooldownUntil = res.data.cooldownUntil;
        }
        return {
          ok: false,
          error: res.data.error || "Could not send verification code."
        };
      }
      challengeMeta = {
        countryCode,
        phone,
        formattedPhone: res.data.formattedPhone,
        expiresAt: res.data.expiresAt,
        cooldownUntil: res.data.cooldownUntil,
        sendsRemaining: res.data.sendsRemaining,
        attemptsRemaining: res.data.maxAttempts || 5,
        demoCode: res.data.demoCode || null,
        deliveryMode: res.data.deliveryMode || "meta"
      };
      return { ok: true };
    } catch (err) {
      if (err.message === "SERVER_REQUIRED") {
        return {
          ok: false,
          error: "Open this app via http://localhost:3000 after running `node server.js`."
        };
      }
      return {
        ok: false,
        error: "Unable to reach the verification server. Make sure `node server.js` is running."
      };
    }
  }

  async function verifyCodeRequest(user, code) {
    try {
      const res = await apiRequest("/api/whatsapp/verify-code", {
        method: "POST",
        body: JSON.stringify({ userId: user.id, code })
      });
      if (!res.ok) {
        if (typeof res.data.attemptsRemaining === "number" && challengeMeta) {
          challengeMeta.attemptsRemaining = res.data.attemptsRemaining;
        }
        return {
          ok: false,
          error: res.data.error || "Verification failed."
        };
      }
      connection = res.data.connection;
      challengeMeta = null;
      step = "idle";
      stopTicker();
      return { ok: true };
    } catch {
      return {
        ok: false,
        error: "Unable to reach the verification server. Make sure `node server.js` is running."
      };
    }
  }

  async function disconnect(userId) {
    if (!userId) return;
    try {
      await apiRequest("/api/whatsapp/disconnect", {
        method: "POST",
        body: JSON.stringify({ userId })
      });
    } catch {
      showLocalToast("Could not reach server to disconnect.");
      return;
    }
    connection = null;
    challengeMeta = null;
    step = "idle";
    stopTicker();
    render();
    notifyChange();
    showLocalToast("WhatsApp account disconnected.");
  }

  function appendConfigNotice(body) {
    if (!serverReachable) {
      const warn = document.createElement("div");
      warn.className = "alert alert-error";
      warn.innerHTML =
        "<strong>Backend server not reachable.</strong> Start <code>node server.js</code> in the project folder and open <code>http://localhost:3000</code> so the Meta WhatsApp Cloud API can send codes.";
      body.appendChild(warn);
      return false;
    }
    if (!apiConfigured && !demoFallbackEnabled) {
      const warn = document.createElement("div");
      warn.className = "alert alert-info";
      warn.innerHTML =
        "<strong>Meta API setup required:</strong> Copy <code>.env.example</code> to <code>.env</code>, add your <code>WHATSAPP_PHONE_NUMBER_ID</code> and <code>WHATSAPP_ACCESS_TOKEN</code>, then restart <code>node server.js</code>.";
      body.appendChild(warn);
      return false;
    }
    return true;
  }

  function render() {
    const statusBadge = document.getElementById("waSectionBadge");
    const body = document.getElementById("waSectionBody");
    if (!body || !statusBadge) return;

    body.innerHTML = "";
    stopTicker();

    const user = Auth.getCurrentUser();
    if (!user) {
      statusBadge.className = "wa-status-pill wa-status-idle";
      statusBadge.textContent = "Sign in required";

      const row = document.createElement("div");
      row.className = "wa-idle-row";

      const copy = document.createElement("p");
      copy.className = "wa-copy";
      copy.textContent =
        "Log in or create an account to connect your WhatsApp number via Meta WhatsApp Cloud API verification.";

      const loginBtn = document.createElement("a");
      loginBtn.href = "login.html";
      loginBtn.className = "btn btn-primary";
      loginBtn.textContent = "Log in to Connect";

      row.append(copy, loginBtn);
      body.appendChild(row);
      return;
    }

    // Connected state (only entered after server verification succeeds)
    if (connection && connection.status === "connected" && connection.userId === user.id) {
      statusBadge.className = "wa-status-pill wa-status-connected";
      statusBadge.textContent = "Connected";

      const row = document.createElement("div");
      row.className = "wa-connected-row";

      const info = document.createElement("div");
      info.className = "wa-connected-info";

      const dot = document.createElement("span");
      dot.className = "status-dot";
      dot.setAttribute("aria-hidden", "true");

      const details = document.createElement("div");
      const numberEl = document.createElement("strong");
      numberEl.className = "wa-connected-number";
      numberEl.textContent = connection.formattedPhone;

      const metaEl = document.createElement("p");
      metaEl.className = "wa-copy";
      const dateStr = new Intl.DateTimeFormat(undefined, {
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit"
      }).format(new Date(connection.verifiedAt));
      metaEl.textContent = `Verified via Meta WhatsApp API & connected on ${dateStr}`;

      details.append(numberEl, metaEl);
      info.append(dot, details);

      const actions = document.createElement("div");
      actions.className = "wa-actions-inline";

      const chatLink = document.createElement("a");
      chatLink.className = "btn btn-secondary btn-sm";
      chatLink.href = `https://wa.me/${connection.phoneDigits}`;
      chatLink.target = "_blank";
      chatLink.rel = "noopener noreferrer";
      chatLink.textContent = "Open WhatsApp";

      const editCardBtn = document.createElement("button");
      editCardBtn.type = "button";
      editCardBtn.className = "btn btn-secondary btn-sm";
      editCardBtn.textContent = "Edit Directory Card";
      editCardBtn.addEventListener("click", () => {
        const trigger = document.getElementById("openLinkAccountBtn");
        if (trigger) trigger.click();
      });

      const disconnectBtn = document.createElement("button");
      disconnectBtn.type = "button";
      disconnectBtn.className = "btn btn-danger-ghost btn-sm";
      disconnectBtn.textContent = "Disconnect";
      disconnectBtn.addEventListener("click", () => disconnect(user.id));

      actions.append(chatLink, editCardBtn, disconnectBtn);
      row.append(info, actions);
      body.appendChild(row);
      return;
    }

    // Idle state
    if (step === "idle") {
      statusBadge.className = "wa-status-pill wa-status-idle";
      statusBadge.textContent = "Not connected";

      appendConfigNotice(body);

      const row = document.createElement("div");
      row.className = "wa-idle-row";

      const copy = document.createElement("p");
      copy.className = "wa-copy";
      copy.textContent =
        "Connect your personal WhatsApp number by verifying a one-time 6-digit code sent via the Meta WhatsApp Business Cloud API.";

      const connectBtn = document.createElement("button");
      connectBtn.type = "button";
      connectBtn.className = "btn btn-primary";
      connectBtn.id = "connectWhatsAppBtn";
      connectBtn.textContent = "Connect WhatsApp";
      connectBtn.addEventListener("click", () => {
        step = "phone";
        render();
        const phoneInput = document.getElementById("waVerifyPhone");
        if (phoneInput) phoneInput.focus();
      });

      row.append(copy, connectBtn);
      body.appendChild(row);
      return;
    }

    // Steps indicator
    const stepsEl = document.createElement("div");
    stepsEl.className = "wa-steps";
    stepsEl.innerHTML = `
      <span class="wa-step ${step === "phone" ? "active" : "done"}">1. Phone number</span>
      <span class="wa-step-sep" aria-hidden="true">→</span>
      <span class="wa-step ${step === "code" ? "active" : ""}">2. Verify code</span>
    `;
    body.appendChild(stepsEl);

    const msgBox = document.createElement("div");
    msgBox.id = "waVerifyMessage";
    msgBox.className = "alert hidden";
    msgBox.setAttribute("role", "alert");
    body.appendChild(msgBox);

    // Step 1: Enter WhatsApp number
    if (step === "phone") {
      statusBadge.className = "wa-status-pill wa-status-pending";
      statusBadge.textContent = "Verification pending";

      appendConfigNotice(body);

      const form = document.createElement("form");
      form.className = "wa-verify-form";
      form.noValidate = true;

      const modeHint = apiConfigured
        ? templateMode
          ? "Code will be sent through your configured Meta Authentication template."
          : "Code will be sent as a WhatsApp text message (requires an active 24h window or approved template)."
        : "Configure WHATSAPP_PHONE_NUMBER_ID and WHATSAPP_ACCESS_TOKEN in .env to send live WhatsApp messages.";

      form.innerHTML = `
        <div class="form-group">
          <label for="waVerifyPhone">WhatsApp phone number (with country code)</label>
          <div class="phone-row">
            <input type="text" id="waVerifyCountryCode" maxlength="5" aria-label="Country code" />
            <input type="tel" id="waVerifyPhone" placeholder="5550101234" inputmode="numeric" required />
          </div>
          <span class="field-hint" id="waModeHint"></span>
        </div>
        <div class="wa-form-actions">
          <button type="button" class="btn btn-secondary" id="waCancelBtn">Cancel</button>
          <button type="submit" class="btn btn-primary" id="waSendCodeBtn">Send Code to WhatsApp</button>
        </div>
      `;

      form.querySelector("#waVerifyCountryCode").value = draftCountryCode;
      form.querySelector("#waVerifyPhone").value = draftPhone;
      form.querySelector("#waModeHint").textContent = modeHint;

      body.appendChild(form);

      form.querySelector("#waCancelBtn").addEventListener("click", () => {
        step = "idle";
        render();
      });

      form.addEventListener("submit", async (event) => {
        event.preventDefault();
        setInlineMessage("", "");
        const ccVal = form.querySelector("#waVerifyCountryCode").value.trim();
        const phoneVal = form.querySelector("#waVerifyPhone").value.trim();
        draftCountryCode = ccVal;
        draftPhone = phoneVal;

        const sendBtn = form.querySelector("#waSendCodeBtn");
        sendBtn.disabled = true;
        sendBtn.textContent = "Sending via Meta API…";

        const result = await sendCodeRequest(user, ccVal, phoneVal);
        if (!result.ok) {
          sendBtn.disabled = false;
          sendBtn.textContent = "Send Code to WhatsApp";
          setInlineMessage("error", result.error);
          return;
        }

        step = "code";
        render();
        setInlineMessage(
          "info",
          challengeMeta.deliveryMode === "meta"
            ? `Verification code sent to ${challengeMeta.formattedPhone} via WhatsApp.`
            : `Demo fallback active — code generated for ${challengeMeta.formattedPhone}.`
        );
        const codeInput = document.getElementById("waOtpInput");
        if (codeInput) codeInput.focus();
      });
      return;
    }

    // Step 2: Verify OTP code
    if (!challengeMeta) {
      step = "phone";
      render();
      return;
    }

    statusBadge.className = "wa-status-pill wa-status-pending";
    statusBadge.textContent = "Awaiting code";

    if (challengeMeta.demoCode) {
      const sandbox = document.createElement("div");
      sandbox.className = "wa-sandbox-box";

      const left = document.createElement("div");
      const label = document.createElement("span");
      label.className = "wa-sandbox-label";
      label.textContent = "Demo Fallback Enabled (WHATSAPP_ALLOW_DEMO_FALLBACK=true)";

      const text = document.createElement("p");
      text.className = "wa-sandbox-text";
      const strongPhone = document.createElement("strong");
      strongPhone.textContent = challengeMeta.formattedPhone;
      text.append("Code for ", strongPhone, " — stored on server only as an HMAC-SHA256 hash:");
      left.append(label, text);

      const codeEl = document.createElement("code");
      codeEl.className = "wa-sandbox-code";
      codeEl.textContent = challengeMeta.demoCode;

      sandbox.append(left, codeEl);
      body.appendChild(sandbox);
    }

    const form = document.createElement("form");
    form.className = "wa-verify-form";
    form.noValidate = true;

    form.innerHTML = `
      <div class="wa-code-meta">
        <span>Enter the 6-digit code sent to <strong id="waFormattedTarget"></strong></span>
        <span class="wa-expiry-pill" id="waExpiryTimer">Expires in 05:00</span>
      </div>
      <div class="form-group">
        <label for="waOtpInput">Verification code</label>
        <input
          type="text"
          id="waOtpInput"
          class="wa-otp-input"
          inputmode="numeric"
          autocomplete="one-time-code"
          maxlength="6"
          placeholder="000000"
          required
        />
        <span class="field-hint" id="waRateHint"></span>
      </div>
      <div class="wa-form-actions wa-form-actions-split">
        <div class="wa-actions-inline">
          <button type="button" class="btn btn-ghost btn-sm" id="waChangeNumberBtn">Change number</button>
          <button type="button" class="btn btn-secondary btn-sm" id="waResendBtn">Resend code</button>
        </div>
        <div class="wa-actions-inline">
          <button type="button" class="btn btn-secondary" id="waCancelVerifyBtn">Cancel</button>
          <button type="submit" class="btn btn-primary" id="waConfirmCodeBtn">Verify &amp; Connect</button>
        </div>
      </div>
    `;

    form.querySelector("#waFormattedTarget").textContent = challengeMeta.formattedPhone;
    body.appendChild(form);

    form.querySelector("#waOtpInput").addEventListener("input", (event) => {
      event.target.value = sanitizeDigits(event.target.value).slice(0, 6);
    });

    form.querySelector("#waChangeNumberBtn").addEventListener("click", () => {
      challengeMeta = null;
      step = "phone";
      render();
    });

    form.querySelector("#waCancelVerifyBtn").addEventListener("click", () => {
      step = "idle";
      render();
    });

    form.querySelector("#waResendBtn").addEventListener("click", async () => {
      const btn = form.querySelector("#waResendBtn");
      btn.disabled = true;
      const result = await sendCodeRequest(user, challengeMeta.countryCode, challengeMeta.phone);
      if (!result.ok) {
        setInlineMessage("error", result.error);
        updateTimers();
        return;
      }
      render();
      setInlineMessage("info", "A new verification code has been sent to your WhatsApp.");
    });

    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      const btn = form.querySelector("#waConfirmCodeBtn");
      btn.disabled = true;
      btn.textContent = "Verifying…";

      const rawCode = form.querySelector("#waOtpInput").value;
      const result = await verifyCodeRequest(user, rawCode);
      if (!result.ok) {
        btn.disabled = false;
        btn.textContent = "Verify & Connect";
        setInlineMessage("error", result.error);
        updateTimers();
        return;
      }

      render();
      notifyChange();
      showLocalToast("WhatsApp account verified and connected!");
    });

    updateTimers();
    startTicker();
  }

  function init({ onStateChange } = {}) {
    onStateChangeCallback = onStateChange || null;
    refreshStatus();
  }

  return {
    init,
    render,
    refreshStatus,
    getConnection,
    startFlow,
    disconnect
  };
})();

