(() => {
  const GROUPS_KEY = "sparkmeet_demo_groups";
  const ACCOUNTS_KEY = "sparkmeet_demo_accounts";

  const SEED_GROUPS = [
    {
      id: "grp_1",
      name: "Friday Drinks & Casual Mixers",
      category: "Coffee & Drinks",
      location: "Austin · 21+",
      link: "https://chat.whatsapp.com/ExampleDrinksMixer1",
      description: "Relaxed evening meetups for singles looking to grab drinks, chat, and make new casual connections.",
      ownerId: "seed",
      ownerName: "SparkMeet Team",
      createdAt: Date.now() - 1000 * 60 * 60 * 48
    },
    {
      id: "grp_2",
      name: "Honest FWB & Friends First",
      category: "Friends First",
      location: "Global · 18+",
      link: "https://chat.whatsapp.com/ExampleFriendsFirst2",
      description: "Respectful space for consenting adults (18+) who value honesty, good vibes, and clear boundaries.",
      ownerId: "seed",
      ownerName: "SparkMeet Team",
      createdAt: Date.now() - 1000 * 60 * 60 * 30
    },
    {
      id: "grp_3",
      name: "Weekend Hangouts & Rooftops",
      category: "Weekend Hangouts",
      location: "Chicago · 21+",
      link: "https://chat.whatsapp.com/ExampleWeekendHangout3",
      description: "Plan spontaneous brunch dates, patio nights, concerts, and low-pressure group hangouts.",
      ownerId: "seed",
      ownerName: "SparkMeet Team",
      createdAt: Date.now() - 1000 * 60 * 60 * 18
    },
    {
      id: "grp_4",
      name: "Late Night Local Chat",
      category: "Local Chat",
      location: "Miami · 18+",
      link: "https://chat.whatsapp.com/ExampleLocalChat4",
      description: "Casual conversation, icebreakers, and meetup planning with verified adults in the area.",
      ownerId: "seed",
      ownerName: "SparkMeet Team",
      createdAt: Date.now() - 1000 * 60 * 60 * 6
    }
  ];

  const SEED_ACCOUNTS = [
    {
      id: "acc_1",
      ownerId: "seed_1",
      displayName: "Maya, 26",
      accountType: "Single",
      category: "Casual Dating",
      countryCode: "+1",
      phoneDigits: "15550101234",
      greeting: "Hey Maya! Saw your profile on SparkMeet.",
      bio: "Example profile — big on espresso martinis, live music, and honest, low-pressure connections.",
      isPublic: true,
      createdAt: Date.now() - 1000 * 60 * 60 * 36
    },
    {
      id: "acc_2",
      ownerId: "seed_2",
      displayName: "Devon & Rae, 28/27",
      accountType: "Couple",
      category: "Weekend Hangouts",
      countryCode: "+1",
      phoneDigits: "15550105678",
      greeting: "Hi Devon & Rae, connecting from SparkMeet!",
      bio: "Example profile — outgoing couple organizing relaxed patio hangouts and game nights (18+).",
      isPublic: true,
      createdAt: Date.now() - 1000 * 60 * 60 * 20
    },
    {
      id: "acc_3",
      ownerId: "seed_3",
      displayName: "Chris, 29",
      accountType: "Single",
      category: "Friends First",
      countryCode: "+1",
      phoneDigits: "15550109012",
      greeting: "Hey Chris, saw you on SparkMeet.",
      bio: "Example profile — easygoing, respectful, always down for coffee first and seeing where the vibe goes.",
      isPublic: true,
      createdAt: Date.now() - 1000 * 60 * 60 * 10
    }
  ];

  const state = {
    view: "groups",
    groups: [],
    accounts: [],
    category: "All",
    search: "",
    sort: "newest"
  };

  function loadStorage(key, seed) {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) {
        localStorage.setItem(key, JSON.stringify(seed));
        return [...seed];
      }
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [...seed];
    } catch {
      return [...seed];
    }
  }

  function saveGroups() {
    localStorage.setItem(GROUPS_KEY, JSON.stringify(state.groups));
  }

  function saveAccounts() {
    localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(state.accounts));
  }

  function showToast(message) {
    const container = document.getElementById("toastContainer");
    if (!container) return;
    const toast = document.createElement("div");
    toast.className = "toast";
    toast.textContent = message;
    container.appendChild(toast);
    setTimeout(() => toast.remove(), 2800);
  }

  function getInitials(name) {
    return (name || "U")
      .split(/[\s,&]+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0].toUpperCase())
      .join("");
  }

  function sanitizeDigits(value) {
    return String(value || "").replace(/\D/g, "");
  }

  function buildWhatsAppUrl(phoneDigits, greeting) {
    const clean = sanitizeDigits(phoneDigits);
    if (!clean) return "https://wa.me/...";
    const base = `https://wa.me/${clean}`;
    const text = (greeting || "").trim();
    return text ? `${base}?text=${encodeURIComponent(text)}` : base;
  }

  function formatDisplayPhone(countryCode, fullDigits) {
    const ccDigits = sanitizeDigits(countryCode);
    if (ccDigits && fullDigits.startsWith(ccDigits) && fullDigits.length > ccDigits.length) {
      return `+${ccDigits} ${fullDigits.slice(ccDigits.length)}`;
    }
    return `+${fullDigits}`;
  }

  function getMyLinkedAccount() {
    const user = Auth.getCurrentUser();
    if (!user) return null;
    return state.accounts.find((acc) => acc.ownerId === user.id) || null;
  }

  function getPublicAccounts() {
    const user = Auth.getCurrentUser();
    return state.accounts.filter((acc) => acc.isPublic || (user && acc.ownerId === user.id));
  }

  function renderNav() {
    const nav = document.getElementById("navActions");
    if (!nav) return;
    const user = Auth.getCurrentUser();
    const myAccount = getMyLinkedAccount();
    nav.innerHTML = "";

    if (user) {
      const verifiedConn =
        typeof WhatsAppVerify !== "undefined" ? WhatsAppVerify.getConnection(user.id) : null;

      const pill = document.createElement("span");
      pill.className = "user-pill";
      const avatar = document.createElement("span");
      avatar.className = "user-avatar";
      avatar.textContent = getInitials(user.name);
      const label = document.createElement("span");
      label.textContent = user.name;
      pill.append(avatar, label);

      const linkBtn = document.createElement("button");
      linkBtn.type = "button";
      linkBtn.className = "btn btn-secondary btn-sm";
      linkBtn.textContent = verifiedConn
        ? "WhatsApp Connected"
        : myAccount
          ? "Connect WhatsApp"
          : "Connect WhatsApp";
      linkBtn.addEventListener("click", () => {
        const section = document.getElementById("whatsappConnectSection");
        if (section) section.scrollIntoView({ behavior: "smooth", block: "center" });
        if (!verifiedConn && typeof WhatsAppVerify !== "undefined") {
          WhatsAppVerify.startFlow();
        }
      });

      const addBtn = document.createElement("button");
      addBtn.type = "button";
      addBtn.className = "btn btn-primary btn-sm";
      addBtn.textContent = "List a Group";
      addBtn.addEventListener("click", openGroupModal);

      const logoutBtn = document.createElement("button");
      logoutBtn.type = "button";
      logoutBtn.className = "btn btn-ghost btn-sm";
      logoutBtn.textContent = "Log out";
      logoutBtn.addEventListener("click", () => Auth.logout());

      nav.append(pill, linkBtn, addBtn, logoutBtn);
    } else {
      const loginLink = document.createElement("a");
      loginLink.href = "login.html";
      loginLink.className = "btn btn-ghost";
      loginLink.textContent = "Log in";

      const registerLink = document.createElement("a");
      registerLink.href = "register.html";
      registerLink.className = "btn btn-primary";
      registerLink.textContent = "Join Free";

      nav.append(loginLink, registerLink);
    }
  }

  function renderLinkedBanner() {
    const banner = document.getElementById("linkedBanner");
    const title = document.getElementById("linkedBannerTitle");
    const text = document.getElementById("linkedBannerText");
    const heroBtn = document.getElementById("openLinkAccountBtn");
    if (!banner || !title || !text) return;

    const myAccount = getMyLinkedAccount();
    if (heroBtn) {
      heroBtn.textContent = myAccount ? "Edit Your Profile" : "Post Your Profile";
    }

    if (!myAccount) {
      banner.classList.add("hidden");
      return;
    }

    const visibility = myAccount.isPublic ? "Visible in Member Profiles" : "Hidden from directory";
    title.textContent = `Profile card active: ${myAccount.displayName}`;
    text.textContent = `${myAccount.accountType} · ${myAccount.category} · ${formatDisplayPhone(myAccount.countryCode, myAccount.phoneDigits)} · ${visibility}`;
    banner.classList.remove("hidden");
  }

  function updateCounts() {
    const publicAccounts = getPublicAccounts();
    const statGroups = document.getElementById("statTotalGroups");
    const statAccounts = document.getElementById("statTotalAccounts");
    const groupsTabCount = document.getElementById("groupsTabCount");
    const accountsTabCount = document.getElementById("accountsTabCount");

    if (statGroups) statGroups.textContent = String(state.groups.length);
    if (statAccounts) statAccounts.textContent = String(publicAccounts.length);
    if (groupsTabCount) groupsTabCount.textContent = String(state.groups.length);
    if (accountsTabCount) accountsTabCount.textContent = String(publicAccounts.length);
  }

  function isValidWhatsAppUrl(value) {
    try {
      const url = new URL(value);
      return (
        url.protocol === "https:" &&
        (url.hostname === "chat.whatsapp.com" || url.hostname === "whatsapp.com") &&
        url.pathname.length > 1
      );
    } catch {
      return false;
    }
  }

  function formatDate(timestamp) {
    try {
      return new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric" }).format(
        new Date(timestamp)
      );
    } catch {
      return "Recently";
    }
  }

  function getFilteredGroups() {
    const query = state.search.trim().toLowerCase();
    let list = state.groups.filter((group) => {
      const matchesCategory = state.category === "All" || group.category === state.category;
      const matchesQuery =
        !query ||
        group.name.toLowerCase().includes(query) ||
        group.description.toLowerCase().includes(query) ||
        group.category.toLowerCase().includes(query) ||
        (group.location || "").toLowerCase().includes(query);
      return matchesCategory && matchesQuery;
    });

    if (state.sort === "name") {
      list = [...list].sort((a, b) => a.name.localeCompare(b.name));
    } else if (state.sort === "category") {
      list = [...list].sort((a, b) => a.category.localeCompare(b.category) || a.name.localeCompare(b.name));
    } else {
      list = [...list].sort((a, b) => b.createdAt - a.createdAt);
    }
    return list;
  }

  function getFilteredAccounts() {
    const query = state.search.trim().toLowerCase();
    let list = getPublicAccounts().filter((acc) => {
      const matchesCategory = state.category === "All" || acc.category === state.category;
      const matchesQuery =
        !query ||
        acc.displayName.toLowerCase().includes(query) ||
        acc.bio.toLowerCase().includes(query) ||
        acc.category.toLowerCase().includes(query) ||
        acc.accountType.toLowerCase().includes(query);
      return matchesCategory && matchesQuery;
    });

    if (state.sort === "name") {
      list = [...list].sort((a, b) => a.displayName.localeCompare(b.displayName));
    } else if (state.sort === "category") {
      list = [...list].sort((a, b) => a.category.localeCompare(b.category) || a.displayName.localeCompare(b.displayName));
    } else {
      list = [...list].sort((a, b) => b.createdAt - a.createdAt);
    }
    return list;
  }

  function renderDirectory() {
    updateCounts();
    renderLinkedBanner();

    const grid = document.getElementById("groupsGrid");
    const emptyState = document.getElementById("emptyState");
    const emptyTitle = document.getElementById("emptyStateTitle");
    const emptyText = document.getElementById("emptyStateText");
    if (!grid || !emptyState) return;

    grid.innerHTML = "";
    const currentUser = Auth.getCurrentUser();

    if (state.view === "groups") {
      const filtered = getFilteredGroups();
      if (filtered.length === 0) {
        if (emptyTitle) emptyTitle.textContent = "No matching groups found";
        if (emptyText) emptyText.textContent = "Try clearing your filters or list a new meetup group.";
        emptyState.classList.remove("hidden");
        return;
      }

      emptyState.classList.add("hidden");
      filtered.forEach((group) => {
        const card = document.createElement("article");
        card.className = "group-card";

        const top = document.createElement("div");
        top.className = "group-card-top";

        const badge = document.createElement("span");
        badge.className = "badge";
        badge.textContent = group.category;

        const loc = document.createElement("span");
        loc.className = "group-location";
        loc.textContent = group.location || "18+ · Global";

        top.append(badge, loc);

        const title = document.createElement("h3");
        title.className = "group-title";
        title.textContent = group.name;

        const desc = document.createElement("p");
        desc.className = "group-desc";
        desc.textContent = group.description;

        const meta = document.createElement("div");
        meta.className = "group-meta";

        const owner = document.createElement("span");
        owner.textContent = `Hosted by ${group.ownerName || "Member"}`;

        const date = document.createElement("span");
        date.textContent = formatDate(group.createdAt);

        meta.append(owner, date);

        const actions = document.createElement("div");
        actions.className = "group-actions";

        const joinBtn = document.createElement("a");
        joinBtn.className = "btn btn-primary btn-sm";
        joinBtn.href = group.link;
        joinBtn.target = "_blank";
        joinBtn.rel = "noopener noreferrer";
        joinBtn.textContent = "Join on WhatsApp";

        const copyBtn = document.createElement("button");
        copyBtn.type = "button";
        copyBtn.className = "btn btn-secondary btn-sm";
        copyBtn.textContent = "Copy link";
        copyBtn.addEventListener("click", async () => {
          try {
            await navigator.clipboard.writeText(group.link);
            showToast("Invite link copied to clipboard.");
          } catch {
            showToast("Copy failed. You can open the link directly.");
          }
        });

        actions.append(joinBtn, copyBtn);

        if (currentUser && group.ownerId === currentUser.id) {
          const deleteBtn = document.createElement("button");
          deleteBtn.type = "button";
          deleteBtn.className = "btn btn-danger-ghost btn-sm";
          deleteBtn.textContent = "Delete";
          deleteBtn.addEventListener("click", () => {
            state.groups = state.groups.filter((item) => item.id !== group.id);
            saveGroups();
            renderDirectory();
            showToast("Group listing removed.");
          });
          actions.append(deleteBtn);
        }

        card.append(top, title, desc, meta, actions);
        grid.appendChild(card);
      });
      return;
    }

    // Member Profiles view
    const filteredAccounts = getFilteredAccounts();
    if (filteredAccounts.length === 0) {
      if (emptyTitle) emptyTitle.textContent = "No matching profiles found";
      if (emptyText) emptyText.textContent = "Try resetting your filters or post your own member profile.";
      emptyState.classList.remove("hidden");
      return;
    }

    emptyState.classList.add("hidden");
    filteredAccounts.forEach((acc) => {
      const card = document.createElement("article");
      card.className = "group-card";

      const top = document.createElement("div");
      top.className = "group-card-top";

      const badge = document.createElement("span");
      badge.className = "badge badge-account";
      badge.textContent = acc.accountType;

      const cat = document.createElement("span");
      cat.className = "group-location";
      cat.textContent = acc.category;

      top.append(badge, cat);

      const header = document.createElement("div");
      header.className = "account-header";

      const avatar = document.createElement("span");
      avatar.className = "account-avatar";
      avatar.textContent = getInitials(acc.displayName);

      const identity = document.createElement("div");
      identity.className = "account-identity";

      const title = document.createElement("h3");
      title.className = "group-title";
      title.textContent = acc.displayName;

      const handle = document.createElement("span");
      handle.className = "account-handle";
      const isVerifiedOwner =
        currentUser &&
        acc.ownerId === currentUser.id &&
        typeof WhatsAppVerify !== "undefined" &&
        WhatsAppVerify.getConnection(currentUser.id);
      handle.textContent = isVerifiedOwner
        ? `${formatDisplayPhone(acc.countryCode, acc.phoneDigits)} · Verified`
        : formatDisplayPhone(acc.countryCode, acc.phoneDigits);

      identity.append(title, handle);
      header.append(avatar, identity);

      const desc = document.createElement("p");
      desc.className = "group-desc";
      desc.textContent = acc.bio;

      const meta = document.createElement("div");
      meta.className = "group-meta";

      const status = document.createElement("span");
      const isOwner = currentUser && acc.ownerId === currentUser.id;
      status.textContent = acc.isPublic ? "18+ Member" : "Private (only you)";

      const date = document.createElement("span");
      date.textContent = formatDate(acc.createdAt);

      meta.append(status, date);

      const waUrl = buildWhatsAppUrl(acc.phoneDigits, acc.greeting);
      const actions = document.createElement("div");
      actions.className = "group-actions";

      const chatBtn = document.createElement("a");
      chatBtn.className = "btn btn-primary btn-sm";
      chatBtn.href = waUrl;
      chatBtn.target = "_blank";
      chatBtn.rel = "noopener noreferrer";
      chatBtn.textContent = "Chat on WhatsApp";

      const copyBtn = document.createElement("button");
      copyBtn.type = "button";
      copyBtn.className = "btn btn-secondary btn-sm";
      copyBtn.textContent = "Copy link";
      copyBtn.addEventListener("click", async () => {
        try {
          await navigator.clipboard.writeText(waUrl);
          showToast("wa.me link copied to clipboard.");
        } catch {
          showToast("Copy failed. You can open the link directly.");
        }
      });

      actions.append(chatBtn, copyBtn);

      if (isOwner) {
        const editBtn = document.createElement("button");
        editBtn.type = "button";
        editBtn.className = "btn btn-ghost btn-sm";
        editBtn.textContent = "Edit";
        editBtn.addEventListener("click", openAccountModal);
        actions.append(editBtn);
      }

      card.append(top, header, desc, meta, actions);
      grid.appendChild(card);
    });
  }

  function requireLogin() {
    const user = Auth.getCurrentUser();
    if (!user) {
      showToast("Please log in or create an account first.");
      setTimeout(() => {
        window.location.href = "login.html";
      }, 600);
      return null;
    }
    return user;
  }

  function openGroupModal() {
    if (!requireLogin()) return;
    const modal = document.getElementById("groupModal");
    if (!modal) return;
    modal.classList.remove("hidden");
    const nameInput = document.getElementById("groupName");
    if (nameInput) nameInput.focus();
  }

  function closeGroupModal() {
    const modal = document.getElementById("groupModal");
    if (!modal) return;
    modal.classList.add("hidden");
    clearErrors(["groupNameError", "groupLinkError", "groupDescriptionError"]);
  }

  function updateWaPreview() {
    const ccInput = document.getElementById("accountCountryCode");
    const phoneInput = document.getElementById("accountPhone");
    const greetingInput = document.getElementById("accountGreeting");
    const preview = document.getElementById("waLinkPreview");
    if (!ccInput || !phoneInput || !preview) return;

    const ccDigits = sanitizeDigits(ccInput.value);
    let phoneDigits = sanitizeDigits(phoneInput.value);
    if (ccDigits && phoneDigits.startsWith(ccDigits) && phoneDigits.length > ccDigits.length + 6) {
      phoneDigits = phoneDigits.slice(ccDigits.length);
    }
    preview.textContent = buildWhatsAppUrl(`${ccDigits}${phoneDigits}`, greetingInput ? greetingInput.value : "");
  }

  function openAccountModal() {
    const user = requireLogin();
    if (!user) return;
    const modal = document.getElementById("accountModal");
    if (!modal) return;

    const existing = getMyLinkedAccount();
    const title = document.getElementById("accountModalTitle");
    const nameEl = document.getElementById("accountDisplayName");
    const typeEl = document.getElementById("accountType");
    const ccEl = document.getElementById("accountCountryCode");
    const phoneEl = document.getElementById("accountPhone");
    const catEl = document.getElementById("accountCategory");
    const greetingEl = document.getElementById("accountGreeting");
    const bioEl = document.getElementById("accountBio");
    const publicEl = document.getElementById("accountPublic");
    const bioCount = document.getElementById("bioCharCount");

    if (existing) {
      if (title) title.textContent = "Edit Your Member Profile";
      nameEl.value = existing.displayName;
      typeEl.value = existing.accountType;
      ccEl.value = existing.countryCode || "+1";
      const ccDigits = sanitizeDigits(existing.countryCode);
      phoneEl.value =
        ccDigits && existing.phoneDigits.startsWith(ccDigits)
          ? existing.phoneDigits.slice(ccDigits.length)
          : existing.phoneDigits;
      catEl.value = existing.category;
      greetingEl.value = existing.greeting || "";
      bioEl.value = existing.bio;
      publicEl.checked = Boolean(existing.isPublic);
    } else {
      const verifiedConn =
        typeof WhatsAppVerify !== "undefined" ? WhatsAppVerify.getConnection(user.id) : null;
      if (title) title.textContent = "Post Your Member Profile";
      nameEl.value = user.name || "";
      typeEl.value = "Single";
      if (verifiedConn) {
        ccEl.value = verifiedConn.countryCode || "+1";
        const ccDigits = sanitizeDigits(verifiedConn.countryCode);
        phoneEl.value =
          ccDigits && verifiedConn.phoneDigits.startsWith(ccDigits)
            ? verifiedConn.phoneDigits.slice(ccDigits.length)
            : verifiedConn.phoneDigits;
      } else {
        ccEl.value = "+1";
        phoneEl.value = "";
      }
      catEl.value = "Casual Dating";
      greetingEl.value = "";
      bioEl.value = "";
      publicEl.checked = true;
    }

    if (bioCount) bioCount.textContent = `${bioEl.value.length} / 180`;
    updateWaPreview();
    modal.classList.remove("hidden");
    nameEl.focus();
  }

  function closeAccountModal() {
    const modal = document.getElementById("accountModal");
    if (!modal) return;
    modal.classList.add("hidden");
    clearErrors(["accountDisplayNameError", "accountPhoneError", "accountBioError"]);
  }

  function clearErrors(ids) {
    ids.forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.textContent = "";
    });
  }

  function unlinkMyAccount() {
    const user = Auth.getCurrentUser();
    if (!user) return;
    state.accounts = state.accounts.filter((acc) => acc.ownerId !== user.id);
    saveAccounts();
    renderNav();
    renderDirectory();
    showToast("Profile card removed from directory.");
  }

  function bindEvents() {
    const openModalBtn = document.getElementById("openModalBtn");
    const openLinkAccountBtn = document.getElementById("openLinkAccountBtn");
    const closeModalBtn = document.getElementById("closeModalBtn");
    const cancelModalBtn = document.getElementById("cancelModalBtn");
    const closeAccountModalBtn = document.getElementById("closeAccountModalBtn");
    const cancelAccountModalBtn = document.getElementById("cancelAccountModalBtn");
    const editLinkedBtn = document.getElementById("editLinkedBtn");
    const unlinkAccountBtn = document.getElementById("unlinkAccountBtn");

    const groupModal = document.getElementById("groupModal");
    const accountModal = document.getElementById("accountModal");
    const groupForm = document.getElementById("groupForm");
    const accountForm = document.getElementById("accountForm");

    const searchInput = document.getElementById("searchInput");
    const sortSelect = document.getElementById("sortSelect");
    const resetFiltersBtn = document.getElementById("resetFiltersBtn");
    const chips = document.querySelectorAll("#categoryChips .chip");
    const viewTabs = document.querySelectorAll(".view-tab");

    const descInput = document.getElementById("groupDescription");
    const descCount = document.getElementById("descCharCount");
    const bioInput = document.getElementById("accountBio");
    const bioCount = document.getElementById("bioCharCount");

    if (openModalBtn) openModalBtn.addEventListener("click", openGroupModal);
    if (openLinkAccountBtn) openLinkAccountBtn.addEventListener("click", openAccountModal);
    if (closeModalBtn) closeModalBtn.addEventListener("click", closeGroupModal);
    if (cancelModalBtn) cancelModalBtn.addEventListener("click", closeGroupModal);
    if (closeAccountModalBtn) closeAccountModalBtn.addEventListener("click", closeAccountModal);
    if (cancelAccountModalBtn) cancelAccountModalBtn.addEventListener("click", closeAccountModal);
    if (editLinkedBtn) editLinkedBtn.addEventListener("click", openAccountModal);
    if (unlinkAccountBtn) unlinkAccountBtn.addEventListener("click", unlinkMyAccount);

    if (groupModal) {
      groupModal.addEventListener("click", (event) => {
        if (event.target === groupModal) closeGroupModal();
      });
    }
    if (accountModal) {
      accountModal.addEventListener("click", (event) => {
        if (event.target === accountModal) closeAccountModal();
      });
    }

    document.addEventListener("keydown", (event) => {
      if (event.key !== "Escape") return;
      if (groupModal && !groupModal.classList.contains("hidden")) closeGroupModal();
      if (accountModal && !accountModal.classList.contains("hidden")) closeAccountModal();
    });

    viewTabs.forEach((tab) => {
      tab.addEventListener("click", () => {
        viewTabs.forEach((item) => {
          item.classList.remove("active");
          item.setAttribute("aria-selected", "false");
        });
        tab.classList.add("active");
        tab.setAttribute("aria-selected", "true");
        state.view = tab.dataset.view || "groups";
        renderDirectory();
      });
    });

    if (searchInput) {
      searchInput.addEventListener("input", () => {
        state.search = searchInput.value;
        renderDirectory();
      });
    }

    if (sortSelect) {
      sortSelect.addEventListener("change", () => {
        state.sort = sortSelect.value;
        renderDirectory();
      });
    }

    chips.forEach((chip) => {
      chip.addEventListener("click", () => {
        chips.forEach((item) => {
          item.classList.remove("active");
          item.setAttribute("aria-selected", "false");
        });
        chip.classList.add("active");
        chip.setAttribute("aria-selected", "true");
        state.category = chip.dataset.category || "All";
        renderDirectory();
      });
    });

    if (resetFiltersBtn) {
      resetFiltersBtn.addEventListener("click", () => {
        state.search = "";
        state.category = "All";
        state.sort = "newest";
        if (searchInput) searchInput.value = "";
        if (sortSelect) sortSelect.value = "newest";
        chips.forEach((item) => {
          const isAll = item.dataset.category === "All";
          item.classList.toggle("active", isAll);
          item.setAttribute("aria-selected", String(isAll));
        });
        renderDirectory();
      });
    }

    if (descInput && descCount) {
      descInput.addEventListener("input", () => {
        descCount.textContent = `${descInput.value.length} / 200`;
      });
    }

    if (bioInput && bioCount) {
      bioInput.addEventListener("input", () => {
        bioCount.textContent = `${bioInput.value.length} / 180`;
      });
    }

    ["accountCountryCode", "accountPhone", "accountGreeting"].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.addEventListener("input", updateWaPreview);
    });

    if (groupForm) {
      groupForm.addEventListener("submit", (event) => {
        event.preventDefault();
        clearErrors(["groupNameError", "groupLinkError", "groupDescriptionError"]);

        const user = Auth.getCurrentUser();
        if (!user) {
          closeGroupModal();
          openGroupModal();
          return;
        }

        const name = document.getElementById("groupName").value.trim();
        const category = document.getElementById("groupCategory").value;
        const location = document.getElementById("groupLocation").value.trim();
        const link = document.getElementById("groupLink").value.trim();
        const description = document.getElementById("groupDescription").value.trim();

        let hasError = false;
        if (name.length < 3) {
          document.getElementById("groupNameError").textContent = "Enter at least 3 characters.";
          hasError = true;
        }
        if (!isValidWhatsAppUrl(link)) {
          document.getElementById("groupLinkError").textContent =
            "Enter a valid https://chat.whatsapp.com/... invite link.";
          hasError = true;
        }
        if (description.length < 10) {
          document.getElementById("groupDescriptionError").textContent =
            "Add a short description (at least 10 characters).";
          hasError = true;
        }
        if (hasError) return;

        state.groups.unshift({
          id: "grp_" + Date.now(),
          name,
          category,
          location: location || "18+ · Global",
          link,
          description,
          ownerId: user.id,
          ownerName: user.name,
          createdAt: Date.now()
        });

        saveGroups();
        groupForm.reset();
        if (descCount) descCount.textContent = "0 / 200";
        closeGroupModal();
        state.view = "groups";
        syncViewTabs();
        renderDirectory();
        showToast("Your meetup group has been listed.");
      });
    }

    if (accountForm) {
      accountForm.addEventListener("submit", (event) => {
        event.preventDefault();
        clearErrors(["accountDisplayNameError", "accountPhoneError", "accountBioError"]);

        const user = Auth.getCurrentUser();
        if (!user) {
          closeAccountModal();
          openAccountModal();
          return;
        }

        const displayName = document.getElementById("accountDisplayName").value.trim();
        const accountType = document.getElementById("accountType").value;
        const rawCC = document.getElementById("accountCountryCode").value.trim();
        const rawPhone = document.getElementById("accountPhone").value.trim();
        const category = document.getElementById("accountCategory").value;
        const greeting = document.getElementById("accountGreeting").value.trim();
        const bio = document.getElementById("accountBio").value.trim();
        const isPublic = document.getElementById("accountPublic").checked;

        const ccDigits = sanitizeDigits(rawCC);
        let phoneDigits = sanitizeDigits(rawPhone);
        if (ccDigits && phoneDigits.startsWith(ccDigits) && phoneDigits.length > ccDigits.length + 6) {
          phoneDigits = phoneDigits.slice(ccDigits.length);
        }
        const combinedDigits = `${ccDigits}${phoneDigits}`;

        let hasError = false;
        if (displayName.length < 2) {
          document.getElementById("accountDisplayNameError").textContent = "Enter a display name.";
          hasError = true;
        }
        if (!ccDigits || ccDigits.length > 4) {
          document.getElementById("accountPhoneError").textContent = "Enter a valid country code (e.g. +1, +44).";
          hasError = true;
        } else if (combinedDigits.length < 8 || combinedDigits.length > 15) {
          document.getElementById("accountPhoneError").textContent =
            "Enter a valid phone number (8–15 digits including country code).";
          hasError = true;
        }
        if (bio.length < 10) {
          document.getElementById("accountBioError").textContent = "Add a short bio (at least 10 characters).";
          hasError = true;
        }
        if (hasError) return;

        const existingIndex = state.accounts.findIndex((acc) => acc.ownerId === user.id);
        const record = {
          id: existingIndex >= 0 ? state.accounts[existingIndex].id : "acc_" + Date.now(),
          ownerId: user.id,
          displayName,
          accountType,
          category,
          countryCode: `+${ccDigits}`,
          phoneDigits: combinedDigits,
          greeting,
          bio,
          isPublic,
          createdAt: Date.now()
        };

        if (existingIndex >= 0) {
          state.accounts[existingIndex] = record;
        } else {
          state.accounts.unshift(record);
        }

        saveAccounts();
        closeAccountModal();
        state.view = "accounts";
        syncViewTabs();
        renderNav();
        renderDirectory();
        showToast(existingIndex >= 0 ? "Profile card updated." : "Profile card posted to directory.");
      });
    }
  }

  function syncViewTabs() {
    document.querySelectorAll(".view-tab").forEach((tab) => {
      const active = tab.dataset.view === state.view;
      tab.classList.toggle("active", active);
      tab.setAttribute("aria-selected", String(active));
    });
  }

  function init() {
    state.groups = loadStorage(GROUPS_KEY, SEED_GROUPS);
    state.accounts = loadStorage(ACCOUNTS_KEY, SEED_ACCOUNTS);
    renderNav();
    renderDirectory();
    bindEvents();
    if (typeof WhatsAppVerify !== "undefined") {
      WhatsAppVerify.init({
        onStateChange: () => {
          renderNav();
          renderDirectory();
        }
      });
    }
  }

  init();
})();
