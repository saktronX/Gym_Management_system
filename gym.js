
    // ─── CONFIG ────────────────────────────────────────────────────────────────
    const API_BASE = location.port === "8080" && ["localhost", "127.0.0.1"].includes(location.hostname)
      ? `${location.protocol}//${location.hostname}:5001`
      : "";
    const MEMBERS_API = `${API_BASE}/members`;
    const TRAINERS_API = `${API_BASE}/trainers`;
    const PAYMENTS_API = `${API_BASE}/payments`;
    const PLANS_API = `${API_BASE}/plans`;

    const GYM_ID = 1; // Default Gym_ID for all records

    // ─── LOCAL STATE ───────────────────────────────────────────────────────────
    // Trainers and payments stored locally as fallback
    const PAYMENTS_KEY = "gms_payments";
    let trainers = [];
    let payments = [];
    let plans = [];
    let planCatalogLoaded = false;
    let planRequestVersion = 0;
    let planBeingEdited = null;

    const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    const PHONE_REGEX = /^\d{10}$/;

    // ─── DOM REFS ──────────────────────────────────────────────────────────────
    const $ = id => document.getElementById(id);
    const appContainer = $("appContainer");
    const loginScreen = $("loginScreen");
    const loginForm = $("loginForm");
    const loginSubmit = $("loginSubmit");
    const loginUsername = $("loginUsername");
    const loginPassword = $("loginPassword");
    const loginNotice = $("loginNotice");
    const logoutBtn = $("logoutBtn");
    const trainerForm = $("trainerForm");
    const trainerNotice = $("trainerNotice");
    const trainerList = $("trainerList");
    const trainerEmptyState = $("trainerEmptyState");
    const trainerModal = $("trainerFormModal");
    const trainerFormNotice = $("trainerFormNotice");
    const trainerSubmitButton = $("submitTrainerFormBtn");
    const trainerSearch = $("trainerSearch");
    const trainerSpecialtyFilter = $("trainerSpecialtyFilter");
    const refreshTrainersButton = $("refreshTrainersBtn");
    let trainerBeingEdited = null;
    let trainerRequestVersion = 0;
    let trainerLoadFailed = false;
    const deletingTrainerIds = new Set();
    const paymentForm = $("paymentForm");
    const paymentNotice = $("paymentNotice");
    const paymentHistory = $("paymentHistory");
    const paymentEmptyState = $("paymentEmptyState");
    const paymentDrawer = $("paymentDrawer");
    const paymentSearch = $("paymentSearch");
    const paymentStatusFilter = $("paymentStatusFilter");
    const paymentFrom = $("paymentFrom");
    const paymentTo = $("paymentTo");
    const deletePaymentButton = $("deleteDrawerPayment");
    let paymentSort = { key: "date", direction: "descending" };
    let selectedPaymentId = null;
    let paymentsRequestVersion = 0;
    const totalTrainersCount = $("totalTrainersCount");
    const totalRevenueValue = $("totalRevenueValue");
    const totalMembersCount = $("totalMembersCount");
    const revenueRange = $("revenueRange");
    const toastContainer = $("toastContainer");
    const plansGrid = $("plansGrid");
    const refreshPlansButton = $("refreshPlansBtn");
    const addPlanButton = $("addPlanBtn");
    const planDialog = $("planFormDialog");
    const planForm = $("planForm");
    const planFormNotice = $("planFormNotice");
    const savePlanButton = $("savePlanBtn");
    const tabButtons = document.querySelectorAll(".tab-btn");
    const tabContents = document.querySelectorAll("[data-tab-content]");
    const sidebar = $("sidebar");
    const sidebarToggle = $("toggleSidebar");
    const sidebarBackdrop = $("sidebarBackdrop");

    // ─── CHART INSTANCES ───────────────────────────────────────────────────────
    let revenueChartInstance = null;

    // ─── TABS ──────────────────────────────────────────────────────────────────
    function setSidebarOpen(open, restoreFocus = true) {
      sidebar.classList.toggle("open", open);
      sidebarToggle.setAttribute("aria-expanded", String(open));
      sidebarBackdrop.hidden = !open;
      if (open) {
        requestAnimationFrame(() => {
          if (sidebar.classList.contains("open")) sidebar.querySelector(".tab-btn.active")?.focus({ preventScroll: true });
        });
      } else if (restoreFocus) {
        sidebarToggle.focus();
      }
    }

    sidebarToggle.addEventListener("click", () => setSidebarOpen(!sidebar.classList.contains("open")));
    sidebarBackdrop.addEventListener("click", () => setSidebarOpen(false));
    window.matchMedia("(max-width: 768px)").addEventListener("change", event => {
      if (!event.matches && sidebar.classList.contains("open")) setSidebarOpen(false, false);
    });

    function setActiveTab(targetTab) {
      if (sidebar.classList.contains("open")) setSidebarOpen(false);
      tabButtons.forEach(btn => {
        const active = btn.dataset.tabTarget === targetTab;
        btn.classList.toggle("active", active);
        btn.setAttribute("aria-selected", String(active));
      });
      tabContents.forEach(sec => {
        const show = sec.dataset.tabContent === targetTab;
        sec.classList.toggle("active-tab", show);
        if (show) {
          sec.classList.remove("tab-content-enter");
          void sec.offsetWidth;
          sec.classList.add("tab-content-enter");
        } else {
          sec.classList.remove("tab-content-enter");
        }
      });
      window.scrollTo({ top: 0, behavior: "smooth" });
    }

    tabButtons.forEach(btn => btn.addEventListener("click", () => setActiveTab(btn.dataset.tabTarget)));
    $("qaExpiringMembers").addEventListener("click", () => {
      setActiveTab("members");
      window.MembersModule?.showExpiring();
    });

    // ─── AUTH ──────────────────────────────────────────────────────────────────
    let signedIn = false;

    async function apiFetch(url, options) {
      const response = await fetch(url, { ...options, credentials: "include" });
      if (response.status === 401 && signedIn) {
        signedIn = false;
        window.location.reload();
      }
      return response;
    }

    function startSession() {
      signedIn = true;
      showApp();
      window.MembersModule?.load();
      fetchTrainers();
      fetchPayments();
      fetchPlans();
    }

    function showApp() {
      loginScreen.style.display = "none";
      appContainer.style.display = "";
      setActiveTab("dashboard");
    }
    function showLogin() {
      if (sidebar.classList.contains("open")) setSidebarOpen(false, false);
      appContainer.style.display = "none";
      loginScreen.style.display = "flex";
      loginUsername.focus();
    }

    loginForm.addEventListener("submit", async event => {
      event.preventDefault();
      if (loginSubmit.disabled) return;
      clearNotice(loginNotice);
      if (!loginUsername.value.trim() || !loginPassword.value) {
        showNotice(loginNotice, "Please enter username and password.", "error");
        return;
      }
      setButtonLoading(loginSubmit, true, "Signing in…");
      try {
        const response = await apiFetch(`${API_BASE}/auth/login`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ username: loginUsername.value.trim(), password: loginPassword.value }),
        });
        if (!response.ok) {
          const result = await response.json().catch(() => ({}));
          throw new Error(result.message || "Could not sign in.");
        }
        loginForm.reset();
        startSession();
      } catch (error) {
        showNotice(loginNotice, error instanceof TypeError ? "Could not reach the GymOS server." : error.message, "error");
      } finally {
        setButtonLoading(loginSubmit, false);
      }
    });

    logoutBtn.addEventListener("click", async () => {
      logoutBtn.disabled = true;
      try {
        const response = await apiFetch(`${API_BASE}/auth/logout`, { method: "POST" });
        if (!response.ok) throw new Error("Could not sign out.");
        window.location.reload();
      } catch {
        showToast("Could not sign out. Try again.", "error");
      } finally {
        logoutBtn.disabled = false;
      }
    });

    // ─── TOAST ─────────────────────────────────────────────────────────────────
    function showToast(message, type = "success") {
      const toast = document.createElement("div");
      toast.className = `toast ${type}`;
      toast.textContent = message;
      toastContainer.appendChild(toast);
      setTimeout(() => toast.remove(), 2400);
    }

    // ─── NOTICE / FIELD ERRORS ─────────────────────────────────────────────────
    function showNotice(el, msg, type) { el.textContent = msg; el.className = `notice ${type}`; el.style.display = "block"; }
    function clearNotice(el) { el.textContent = ""; el.className = "notice"; el.style.display = "none"; }

    function setFieldError(input, msg) {
      const field = input.closest(".field");
      if (!field) return;
      field.classList.add("has-error");
      let err = field.querySelector(".error-text");
      if (!err) { err = document.createElement("p"); err.className = "error-text"; field.appendChild(err); }
      err.textContent = msg;
    }
    function clearFieldError(input) {
      const field = input.closest(".field");
      if (!field) return;
      field.classList.remove("has-error");
      field.querySelector(".error-text")?.remove();
    }
    function clearFormErrors(form) {
      form.querySelectorAll(".field.has-error").forEach(f => f.classList.remove("has-error"));
      form.querySelectorAll(".error-text").forEach(e => e.remove());
    }

    function validateRequiredField(input, label) {
      if (!input.value.trim()) { setFieldError(input, `${label} is required.`); return false; }
      clearFieldError(input); return true;
    }
    function validateEmailField(input, required = false) {
      const v = input.value.trim();
      if (!v) { if (required) { setFieldError(input, "Email is required."); return false; } clearFieldError(input); return true; }
      if (!EMAIL_REGEX.test(v)) { setFieldError(input, "Please enter a valid email address."); return false; }
      clearFieldError(input); return true;
    }
    function validatePhoneField(input) {
      const v = input.value.trim();
      if (!v) { setFieldError(input, "Phone is required."); return false; }
      if (!PHONE_REGEX.test(v)) { setFieldError(input, "Phone must be numeric and exactly 10 digits."); return false; }
      clearFieldError(input); return true;
    }

    // ─── LOCAL STORAGE HELPERS ─────────────────────────────────────────────────
    function loadArr(key) {
      try { const r = localStorage.getItem(key); if (!r) return []; const p = JSON.parse(r); return Array.isArray(p) ? p : []; }
      catch { return []; }
    }

    // ─── ESCAPE / HIGHLIGHT ────────────────────────────────────────────────────
    function escapeHtml(v) {
      return String(v || "").replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#39;");
    }
    function highlightMatch(text, term) {
      const safe = escapeHtml(text || "Unknown");
      if (!term) return safe;
      return safe.replace(new RegExp(`(${term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")})`, "ig"), '<span class="highlight">$1</span>');
    }

    // ─── BUTTON LOADING ────────────────────────────────────────────────────────
    function setButtonLoading(btn, loading, text) {
      if (!btn) return;
      if (loading) { btn.dataset.origText = btn.textContent; btn.textContent = text; btn.disabled = true; }
      else { btn.disabled = false; btn.textContent = btn.dataset.origText || btn.textContent; }
    }

    // ─── CHART FUNCTIONS ───────────────────────────────────────────────────────
    const revenueCurrency = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" });
    const revenueDayLabel = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", timeZone: "UTC" });
    const revenueMonthLabel = new Intl.DateTimeFormat("en-IN", { month: "short", year: "numeric", timeZone: "UTC" });
    const paymentDateLabel = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

    function paymentStatus(payment) {
      return String(payment.status || payment.Status || "").trim();
    }

    function isCompletedPayment(payment) {
      return paymentStatus(payment).toLowerCase() === "completed";
    }

    function paymentDay(payment) {
      const day = String(payment.payment_date || payment.created_at || "").slice(0, 10);
      const date = new Date(day + "T00:00:00Z");
      return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === day ? day : "";
    }

    function paymentId(payment) {
      return String(payment.payment_id ?? payment.id ?? "");
    }

    function paymentBadgeClass(status) {
      switch (status.toLowerCase()) {
        case "completed": return "badge-completed";
        case "pending": return "badge-pending";
        default: return "badge-inactive";
      }
    }

    function revenueSeries(range, now = new Date()) {
      const today = new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
      const end = today.toISOString().slice(0, 10);
      const start = new Date(today);
      const daily = range !== "all";
      if (daily) start.setUTCDate(start.getUTCDate() - (Number(range) - 1));
      const firstDay = start.toISOString().slice(0, 10);
      const totalsByBucket = new Map();
      let total = 0;

      for (const payment of payments) {
        if (!isCompletedPayment(payment)) continue;
        const day = paymentDay(payment);
        if (!day || (daily && (day < firstDay || day > end))) continue;
        const amount = Number(payment.amount) || 0;
        const key = daily ? day : day.slice(0, 7);
        totalsByBucket.set(key, (totalsByBucket.get(key) || 0) + amount);
        total += amount;
      }

      const labels = [];
      const data = [];
      if (totalsByBucket.size === 0) return { labels, data, total };
      if (!daily) {
        const months = [...totalsByBucket.keys()].sort();
        start.setTime(new Date(months[0] + "-01T00:00:00Z").getTime());
        today.setTime(new Date(months.at(-1) + "-01T00:00:00Z").getTime());
      }
      for (const date = new Date(start); date <= today;) {
        const iso = date.toISOString();
        labels.push((daily ? revenueDayLabel : revenueMonthLabel).format(date));
        data.push(totalsByBucket.get(iso.slice(0, daily ? 10 : 7)) || 0);
        if (daily) date.setUTCDate(date.getUTCDate() + 1);
        else date.setUTCMonth(date.getUTCMonth() + 1);
      }
      return { labels, data, total };
    }

    function updateRevenueChart() {
      const revenueCtx = $("revenueChart");
      const plot = $("revenueChartPlot");
      const empty = $("revenueChartEmpty");
      const summary = $("revenueChartSummary");
      const { labels, data, total } = revenueSeries(revenueRange.value);
      const canDraw = typeof Chart !== "undefined" && data.length > 0;

      summary.textContent = `${revenueCurrency.format(total)} from dated, completed payments`;
      plot.hidden = !canDraw;
      empty.hidden = canDraw;
      if (!canDraw) {
        empty.textContent = data.length === 0
          ? "No dated, completed payments in this range."
          : "The revenue chart could not load.";
        return;
      }
      if (revenueChartInstance) {
        revenueChartInstance.data.labels = labels;
        revenueChartInstance.data.datasets[0].data = data;
        revenueChartInstance.update();
      } else {
        revenueChartInstance = new Chart(revenueCtx, {
          type: "line",
          data: {
            labels,
            datasets: [{
              label: "Revenue (₹)",
              data,
              borderColor: "#2563EB",
              backgroundColor: "rgba(37,99,235,0.08)",
              borderWidth: 2.5,
              fill: true,
              pointRadius: 2,
              pointHoverRadius: 6,
              pointBackgroundColor: "#2563EB",
              pointBorderColor: "#fff",
              pointBorderWidth: 2,
            }],
          },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
              legend: { display: false },
              tooltip: {
                callbacks: {
                  label: ctx => revenueCurrency.format(ctx.parsed.y),
                },
              },
            },
            scales: {
              x: {
                grid: { display: false },
                ticks: { font: { size: 11 }, color: "#64748B", maxTicksLimit: 8 },
                border: { display: false },
              },
              y: {
                grid: { color: "#F3F4F6", drawBorder: false },
                ticks: {
                  font: { size: 11 }, color: "#64748B",
                  callback: v => "₹" + Number(v).toLocaleString("en-IN"),
                },
                border: { display: false },
              },
            },
          },
        });
      }
    }

    revenueRange.addEventListener("change", updateRevenueChart);

    function updateRecentPayments() {
      const panel = document.getElementById("recentPaymentsList");
      if (!panel) return;

      const recent = payments.slice().sort((a, b) =>
        paymentDay(b).localeCompare(paymentDay(a)) || Number(b.payment_id || b.id || 0) - Number(a.payment_id || a.id || 0)
      ).slice(0, 6);

      if (recent.length === 0) {
        panel.innerHTML = '<div class="empty" style="padding:32px 16px">No payments yet — go to Payments to record one.</div>';
        return;
      }

      const colors = ["#2563EB", "#22C55E", "#F97316", "#8B5CF6", "#EF4444", "#0EA5E9"];
      panel.innerHTML = recent.map((p, i) => {
        const name = escapeHtml(p.memberName || `Member #${p.member_id}`);
        const initials = name.replace(/[^A-Za-z]/g, "").slice(0, 2).toUpperCase() || "M";
        const amount = revenueCurrency.format(Number(p.amount) || 0);
        const ps = paymentStatus(p);
        const color = colors[i % colors.length];
        return `
          <button type="button" class="recent-item" data-payment-id="${escapeHtml(paymentId(p))}">
            <span class="avatar" style="background:${color}" aria-hidden="true">${initials}</span>
            <span class="recent-info">
              <span class="recent-name">${name}</span>
              <span class="recent-sub">${escapeHtml(p.payment_mode || "—")} &nbsp;·&nbsp; <span class="badge ${paymentBadgeClass(ps)}">${escapeHtml(ps || "—")}</span></span>
            </span>
            <span class="recent-amount">${amount}</span>
          </button>`;
      }).join("");
    }

    // ─── DASHBOARD STATS ───────────────────────────────────────────────────────
    function updateDashboardStats() {
      const members = window.MembersModule ? MembersModule.getMembers() : [];
      totalMembersCount.textContent = String(members.length);
      totalTrainersCount.textContent = String(trainers.length);
      const total = payments.reduce((sum, payment) =>
        sum + (isCompletedPayment(payment) ? Number(payment.amount) || 0 : 0), 0);
      totalRevenueValue.textContent = revenueCurrency.format(total);
      updateRevenueChart();
      updateRecentPayments();

    }

    // ─── MEMBERSHIP PLANS ──────────────────────────────────────────────────────
    async function fetchPlans() {
      const version = ++planRequestVersion;
      const notice = $("planCatalogNotice");
      refreshPlansButton.disabled = true;
      notice.hidden = false;
      notice.textContent = "Loading membership plans…";
      let rows;
      try {
        const res = await apiFetch(PLANS_API);
        if (!res.ok) throw new Error("Backend plans unavailable");
        const json = await res.json();
        rows = json.data ?? json;
        if (!Array.isArray(rows)) throw new Error("Expected a plan catalog");
      } catch {
        if (version !== planRequestVersion) return;
        notice.textContent = plans.length
          ? "Could not refresh plans. Showing the last loaded catalog."
          : "Could not load plans. Select Refresh to try again.";
        return;
      } finally {
        if (version === planRequestVersion) refreshPlansButton.disabled = false;
      }

      if (version === planRequestVersion) applyPlanCatalog(rows);
    }

    function applyPlanCatalog(rows) {
      plans = rows;
      planCatalogLoaded = true;
      const notice = $("planCatalogNotice");
      notice.hidden = plans.length > 0;
      notice.textContent = plans.length ? "" : "No membership plans are configured.";
      renderPlans();
      populatePlanDropdowns();
      window.MembersModule?.setPlans(plans);
    }

    function renderPlans() {
      $("dashActivePlans").textContent = planCatalogLoaded ? String(plans.length) : "—";
      plansGrid.innerHTML = plans.map(plan => {
        const id = catalogPlanId(plan);
        const name = escapeHtml(plan.plan_name ?? plan.Plan_Name);
        const fee = revenueCurrency.format(Number(plan.fee ?? plan.Fee) || 0);
        const months = Number(plan.duration ?? plan.Duration);
        const duration = months > 0 ? `${months} ${months === 1 ? "month" : "months"}` : "Duration not set";
        const description = escapeHtml(plan.description ?? plan.Description);
        return `<article class="plan-card">
          <h3>${name}</h3>
          <p class="plan-price">${fee}</p>
          <p class="plan-duration">${duration}</p>
          ${description ? `<p class="plan-description">${description}</p>` : ""}
          <div class="plan-actions">
            <button type="button" class="btn btn-secondary btn-sm" data-plan-id="${escapeHtml(id)}"
              data-plan-action="members" aria-label="View members on ${name}">View members</button>
            <button type="button" class="btn btn-secondary btn-sm" data-plan-id="${escapeHtml(id)}"
              data-plan-action="edit" aria-label="Edit ${name}">Edit</button>
          </div>
        </article>`;
      }).join("");
    }

    function catalogPlanId(plan) {
      return String(plan.plan_id ?? plan.Plan_ID ?? "");
    }

    function openPlanForm(plan = null) {
      if (planDialog.open) return;
      planBeingEdited = plan;
      planForm.reset();
      clearNotice(planFormNotice);
      $("planFormTitle").textContent = plan ? "Edit Plan" : "Add Plan";
      $("planName").value = plan?.plan_name ?? plan?.Plan_Name ?? "";
      const fee = plan?.fee ?? plan?.Fee;
      $("planFee").value = fee ?? "";
      $("planFee").min = fee != null && Number(fee) === 0 ? "0" : "0.01";
      const duration = plan?.duration ?? plan?.Duration;
      $("planDuration").value = duration ?? "";
      $("planDuration").required = !plan || duration != null;
      $("planDescription").value = plan?.description ?? plan?.Description ?? "";
      planDialog.showModal();
    }

    async function savePlan(event) {
      event.preventDefault();
      if (savePlanButton.disabled) return;
      clearNotice(planFormNotice);
      const name = $("planName");
      if (!name.value.trim()) {
        showNotice(planFormNotice, "Enter a plan name.", "error");
        name.focus();
        return;
      }
      if (!planForm.reportValidity()) return;

      const editing = planBeingEdited;
      const id = editing ? catalogPlanId(editing) : "";
      const duration = $("planDuration").value;
      const payload = {
        plan_name: name.value.trim(),
        fee: Number($("planFee").value),
        duration: duration === "" ? null : Number(duration),
        description: $("planDescription").value.trim() || null,
        branch_id: editing ? editing.branch_id ?? null : 1,
      };
      setButtonLoading(savePlanButton, true, "Saving…");
      let result;
      try {
        const res = await apiFetch(id ? `${PLANS_API}/${encodeURIComponent(id)}` : PLANS_API, {
          method: id ? "PUT" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        result = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(result.message || "Could not save the plan.");
      } catch (err) {
        showNotice(planFormNotice, err.message || "Could not save the plan.", "error");
        return;
      } finally {
        setButtonLoading(savePlanButton, false);
      }

      planDialog.close();
      if (id) {
        applyPlanCatalog(plans.map(row => catalogPlanId(row) === id ? { ...row, ...payload } : row));
        payments = payments.map(payment => String(payment.plan_id) === id ? { ...payment, planName: payload.plan_name } : payment);
        renderPayments();
        addPlanButton.focus();
      } else if (result.id != null) {
        applyPlanCatalog([...plans, { ...payload, plan_id: result.id }]);
      }
      showToast(id ? "Plan updated." : "Plan added.");
      await fetchPlans();
    }

    refreshPlansButton.addEventListener("click", fetchPlans);
    addPlanButton.addEventListener("click", () => openPlanForm());
    planForm.addEventListener("submit", savePlan);
    [$("closePlanDialog"), $("cancelPlanForm")].forEach(button => button.addEventListener("click", () => {
      if (!savePlanButton.disabled) planDialog.close();
    }));
    planDialog.addEventListener("cancel", event => {
      if (savePlanButton.disabled) event.preventDefault();
    });
    plansGrid.addEventListener("click", event => {
      const button = event.target.closest("[data-plan-id]");
      if (!button) return;
      if (button.dataset.planAction === "edit") {
        const plan = plans.find(row => catalogPlanId(row) === button.dataset.planId);
        if (plan) openPlanForm(plan);
        return;
      }
      if (!window.MembersModule) return;
      setActiveTab("members");
      window.MembersModule.showPlan(button.dataset.planId);
    });

    function populatePlanDropdowns() {
      const sel = $("paymentPlanId");
      if (!sel) return;
      const prev = sel.value;
      sel.innerHTML = `<option value="">${plans.length || !planCatalogLoaded ? "Select Plan" : "No plans available"}</option>`;
      plans.forEach(p => {
        const opt = document.createElement("option");
        opt.value = p.plan_id || p.Plan_ID;
        opt.textContent = `${p.plan_name || p.Plan_Name} (${p.duration || p.Duration}mo — ₹${parseFloat(p.fee || p.Fee || 0).toFixed(0)})`;
        sel.appendChild(opt);
      });
      if (prev) sel.value = prev;
    }

    // ─── MEMBER DROPDOWN POPULATE ──────────────────────────────────────────────
    function populateMemberDropdowns() {
      const allMembers = window.MembersModule ? MembersModule.getMembers() : [];
      const sel = $("paymentMemberId");
      if (!sel) return;
      const prev = sel.value;
      sel.innerHTML = '<option value="">Select Member</option>';
      allMembers.forEach(m => {
        const opt = document.createElement("option");
        opt.value = m.id || m.member_id;
        opt.textContent = `${m.name} (ID: ${m.id || m.member_id})`;
        sel.appendChild(opt);
      });
      if (prev) sel.value = prev;
    }

    // ─── TRAINERS ──────────────────────────────────────────────────────────────
    async function fetchTrainers() {
      const version = ++trainerRequestVersion;
      refreshTrainersButton.disabled = true;
      trainerLoadFailed = false;
      clearNotice(trainerNotice);
      if (trainers.length === 0) {
        trainerEmptyState.hidden = true;
        $("trainerCountBadge").textContent = "Loading…";
      }
      try {
        const res = await apiFetch(TRAINERS_API);
        if (!res.ok) throw new Error("Backend unavailable");
        const json = await res.json();
        if (version !== trainerRequestVersion) return;
        const rows = json.data ?? (Array.isArray(json) ? json : []);
        trainers = rows;
      } catch {
        if (version !== trainerRequestVersion) return;
        trainerLoadFailed = true;
        showNotice(trainerNotice, "Could not load trainers. Try refreshing.", "error");
      } finally {
        if (version === trainerRequestVersion) {
          refreshTrainersButton.disabled = false;
          populateTrainerSpecialties();
          renderTrainers();
          updateDashboardStats();
        }
      }
    }

    async function fetchPayments() {
      const version = ++paymentsRequestVersion;
      const loader = $("paymentsLoader");
      const refreshButton = $("fetchPaymentsBtn");
      const error = $("paymentsFetchError");
      refreshButton.disabled = true;
      loader.style.display = "flex";
      error.hidden = true;
      if (payments.length === 0) {
        paymentEmptyState.hidden = true;
        $("paymentCountBadge").textContent = "Loading…";
      }
      try {
        const res = await apiFetch(PAYMENTS_API);
        if (!res.ok) throw new Error("Backend unavailable");
        const json = await res.json();
        if (version !== paymentsRequestVersion) return;
        const rows = json.data ?? (Array.isArray(json) ? json : []);
        payments = rows.map(p => ({
          ...p,
          id: p.payment_id || p.id,
          payment_id: p.payment_id || p.id,
          memberName: p.memberName || `Member #${p.member_id}`,
          planName: p.planName || (p.plan_id ? `Plan #${p.plan_id}` : "—"),
        }));
      } catch {
        if (version !== paymentsRequestVersion) return;
        error.textContent = "Could not load payments. Try refreshing.";
        error.hidden = false;
      } finally {
        if (version === paymentsRequestVersion) {
          refreshButton.disabled = false;
          loader.style.display = "none";
          renderPayments();
          updateDashboardStats();
        }
      }
    }
    function trainerId(trainer) {
      return String(trainer.trainer_id ?? trainer.id ?? "");
    }

    function trainerSpecialty(trainer) {
      return String(trainer.specialization || "").trim();
    }

    function populateTrainerSpecialties() {
      const selected = trainerSpecialtyFilter.value;
      const specialties = new Map();
      trainers.forEach(trainer => {
        const label = trainerSpecialty(trainer);
        if (label) specialties.set(label.toLowerCase(), label);
      });
      const options = Array.from(specialties, ([value, label]) => new Option(label, value));
      options.sort((a, b) => a.text.localeCompare(b.text));
      trainerSpecialtyFilter.replaceChildren(new Option("All specializations", ""), ...options);
      trainerSpecialtyFilter.value = specialties.has(selected) ? selected : "";
    }

    function renderTrainers() {
      const term = trainerSearch.value.trim().toLowerCase();
      const specialty = trainerSpecialtyFilter.value;
      const rows = trainers.filter(trainer =>
        (!term || [trainer.name, trainer.email, trainer.phone].some(value => String(value || "").toLowerCase().includes(term)))
        && (!specialty || trainerSpecialty(trainer).toLowerCase() === specialty)
      );

      const noData = !trainers.length && (trainerLoadFailed || refreshTrainersButton.disabled);
      $("trainerCountBadge").textContent = noData ? (trainerLoadFailed ? "" : "Loading…")
        : `${rows.length} of ${trainers.length} trainers`;
      trainerEmptyState.hidden = rows.length > 0 || noData;
      trainerEmptyState.textContent = trainers.length
        ? "No trainers match these filters."
        : "No trainers yet. Select Add Trainer to get started.";
      trainerList.innerHTML = rows.map(trainer => {
        const id = trainerId(trainer);
        const name = String(trainer.name || "Trainer");
        const initials = name.trim().split(/\s+/).slice(0, 2).map(part => part[0] || "").join("").toUpperCase();
        const experience = trainer.experience == null ? "—"
          : `${escapeHtml(String(trainer.experience))} ${Number(trainer.experience) === 1 ? "year" : "years"}`;
        const busy = deletingTrainerIds.has(id);
        return `<article class="trainer-card" data-trainer-id="${escapeHtml(id)}">
          <div class="trainer-card-header">
            <span class="avatar trainer-card-avatar" aria-hidden="true">${escapeHtml(initials)}</span>
            <div>
              <h3>${escapeHtml(name)}</h3>
              <p class="trainer-card-specialty">${escapeHtml(trainerSpecialty(trainer) || "No specialization")}</p>
            </div>
          </div>
          <dl class="trainer-card-details">
            <div><dt>Phone</dt><dd>${escapeHtml(trainer.phone || "—")}</dd></div>
            <div><dt>Email</dt><dd>${escapeHtml(trainer.email || "—")}</dd></div>
            <div><dt>Experience</dt><dd>${experience}</dd></div>
          </dl>
          <div class="trainer-card-actions">
            <button type="button" class="btn btn-secondary btn-sm" data-trainer-action="edit" aria-label="Edit ${escapeHtml(name)}" ${id && !busy ? "" : "disabled"}>Edit</button>
            <button type="button" class="btn btn-danger-soft" data-trainer-action="delete" aria-label="Delete ${escapeHtml(name)}" ${id && !busy ? "" : "disabled"}>${busy ? "Deleting…" : "Delete"}</button>
          </div>
        </article>`;
      }).join("");
    }

    function openTrainerForm(trainer = null) {
      if (trainerModal.open) return;
      trainerBeingEdited = trainer;
      trainerForm.reset();
      clearFormErrors(trainerForm);
      clearNotice(trainerFormNotice);
      $("trainerFormTitle").textContent = trainer ? "Edit Trainer" : "Add New Trainer";
      if (trainer) {
        $("trainerName").value = trainer.name ?? "";
        $("specialization").value = trainer.specialization ?? "";
        $("trainerPhone").value = trainer.phone ?? "";
        $("trainerEmail").value = trainer.email ?? "";
        $("trainerExperience").value = trainer.experience ?? "";
      }
      trainerModal.showModal();
    }

    async function saveTrainer(event) {
      event.preventDefault();
      if (trainerSubmitButton.disabled) return;
      clearNotice(trainerFormNotice);
      clearFormErrors(trainerForm);

      const name = $("trainerName");
      const phone = $("trainerPhone");
      const email = $("trainerEmail");
      const experienceField = $("trainerExperience");
      const experience = Number(experienceField.value || 0);
      const validFields = [
        validateRequiredField(name, "Name"),
        validatePhoneField(phone),
        validateEmailField(email, true),
      ];
      if (!experienceField.validity.valid || !Number.isInteger(experience) || experience < 0 || experience > 50) {
        setFieldError(experienceField, "Enter a whole number from 0 to 50.");
        validFields.push(false);
      }
      if (validFields.includes(false)) {
        showNotice(trainerFormNotice, "Please fix the highlighted fields.", "error");
        return;
      }

      const editing = trainerBeingEdited;
      const id = editing ? trainerId(editing) : "";
      const payload = {
        name: name.value.trim(),
        specialization: $("specialization").value.trim() || null,
        phone: phone.value.trim(),
        email: email.value.trim(),
        experience,
        gym_id: editing ? editing.gym_id ?? null : GYM_ID,
      };
      setButtonLoading(trainerSubmitButton, true, "Saving…");
      let result;
      try {
        const res = await apiFetch(id ? `${TRAINERS_API}/${encodeURIComponent(id)}` : TRAINERS_API, {
          method: id ? "PUT" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        result = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(result.message || "Could not save the trainer.");
      } catch (err) {
        showNotice(trainerFormNotice, err.message, "error");
        return;
      } finally {
        setButtonLoading(trainerSubmitButton, false);
      }

      if (editing) trainers = trainers.map(row => trainerId(row) === id ? {...row, ...payload} : row);
      else if (result.id != null) trainers = [{ trainer_id: result.id, ...payload }, ...trainers];
      trainerModal.close();
      populateTrainerSpecialties();
      renderTrainers();
      updateDashboardStats();
      if (editing) trainerSearch.focus();
      showToast(editing ? "Trainer updated." : "Trainer added.");
      await fetchTrainers();
    }

    async function deleteTrainer(trainer) {
      const id = trainerId(trainer);
      if (!id || deletingTrainerIds.has(id) || !confirm(`Delete ${trainer.name || "this trainer"}?`)) return;
      deletingTrainerIds.add(id);
      renderTrainers();
      try {
        const res = await apiFetch(`${TRAINERS_API}/${encodeURIComponent(id)}`, { method: "DELETE" });
        if (!res.ok) throw new Error("Could not delete the trainer.");
      } catch {
        showToast("Could not delete the trainer. Try again.", "error");
        deletingTrainerIds.delete(id);
        renderTrainers();
        return;
      }
      deletingTrainerIds.delete(id);
      trainers = trainers.filter(row => trainerId(row) !== id);
      populateTrainerSpecialties();
      renderTrainers();
      updateDashboardStats();
      trainerSearch.focus();
      showToast("Trainer deleted.");
      await fetchTrainers();
    }

    function initTrainerDirectory() {
      trainerSearch.addEventListener("input", renderTrainers);
      trainerSpecialtyFilter.addEventListener("change", renderTrainers);
      $("clearTrainerFilters").addEventListener("click", () => {
        trainerSearch.value = "";
        trainerSpecialtyFilter.value = "";
        renderTrainers();
      });
      refreshTrainersButton.addEventListener("click", fetchTrainers);
      trainerList.addEventListener("click", event => {
        const button = event.target.closest("[data-trainer-action]");
        if (!button) return;
        const id = button.closest("[data-trainer-id]").dataset.trainerId;
        const trainer = trainers.find(row => trainerId(row) === id);
        if (!trainer) return;
        if (button.dataset.trainerAction === "edit") openTrainerForm(trainer);
        else return deleteTrainer(trainer);
      });

      const addTrainerButton = $("openTrainerFormBtn");
      addTrainerButton.addEventListener("click", () => openTrainerForm());
      $("qaAddTrainer").addEventListener("click", () => {
        setActiveTab("trainers");
        addTrainerButton.focus();
        openTrainerForm();
      });
      const close = () => { if (!trainerSubmitButton.disabled) trainerModal.close(); };
      $("closeTrainerFormBtn").addEventListener("click", close);
      $("cancelTrainerFormBtn").addEventListener("click", close);
      trainerModal.addEventListener("cancel", event => {
        if (trainerSubmitButton.disabled) event.preventDefault();
      });
      trainerForm.addEventListener("submit", saveTrainer);
    }

    // ─── PAYMENTS ──────────────────────────────────────────────────────────────
    // DB: payment(payment_id, amount, payment_mode, status, member_id, plan_id, payment_date)
    paymentForm.addEventListener("submit", async e => {
      e.preventDefault();
      clearNotice(paymentNotice);
      clearFormErrors(paymentForm);
      const fd = new FormData(paymentForm);

      const memberId = fd.get("paymentMemberId")?.toString().trim();
      const planId = fd.get("paymentPlanId")?.toString().trim();
      const amountVal = fd.get("paymentAmount")?.toString().trim();
      const mode = fd.get("paymentMode")?.toString().trim();
      const payDate = fd.get("paymentDate")?.toString().trim() || null;
      const status = fd.get("paymentStatus")?.toString().trim();
      const amount = parseFloat(amountVal || "0");

      const memberIdSel = $("paymentMemberId");
      const planIdSel = $("paymentPlanId");
      const amountInput = $("paymentAmount");
      const modeSel = $("paymentMode");
      const statusSel = $("paymentStatus");

      let valid = true;
      if (!validateRequiredField(memberIdSel, "Member")) valid = false;
      if (!validateRequiredField(planIdSel, "Plan")) valid = false;
      if (!validateRequiredField(modeSel, "Payment Mode")) valid = false;
      if (!validateRequiredField(statusSel, "Status")) valid = false;
      if (!amountVal) { setFieldError(amountInput, "Amount is required."); valid = false; }
      else if (isNaN(amount) || amount <= 0) { setFieldError(amountInput, "Amount must be greater than zero."); valid = false; }
      else clearFieldError(amountInput);
      if (!valid) { showNotice(paymentNotice, "Please fix the highlighted fields.", "error"); return; }

      // Payload matches actual payment table columns exactly (after migration)
      const payload = {
        amount: amount,
        payment_mode: mode,
        status: status,
        member_id: parseInt(memberId, 10),
        plan_id: parseInt(planId, 10),
        payment_date: payDate || null,
      };

      const submitBtn = paymentForm.querySelector('button[type="submit"]');
      setButtonLoading(submitBtn, true, "Adding...");

      try {
        const res = await apiFetch(PAYMENTS_API, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        if (!res.ok) { const d = await res.json().catch(() => ({})); throw new Error(d.message || "Failed to save payment."); }
        showNotice(paymentNotice, "Payment added successfully.", "success");
        paymentForm.reset();
        await fetchPayments();
        showToast("Payment added successfully.");
      } catch (err) {
        showNotice(paymentNotice, `Backend unavailable — ${err.message}`, "error");
        showToast(`Backend unavailable — ${err.message}`, "error");
      } finally {
        setButtonLoading(submitBtn, false, "Adding...");
      }
    });

    const paymentSortValues = {
      member: payment => payment.memberName || "",
      plan: payment => payment.planName || "",
      amount: payment => Number(payment.amount) || 0,
      date: paymentDay,
      method: payment => payment.payment_mode || "",
      status: paymentStatus,
    };

    function comparePayments(a, b) {
      const value = paymentSortValues[paymentSort.key];
      const left = value(a);
      const right = value(b);
      if (paymentSort.key === "date" && Boolean(left) !== Boolean(right)) return left ? -1 : 1;
      const order = typeof left === "number" ? left - right : left.localeCompare(right, "en-IN", { sensitivity: "base" });
      return order * (paymentSort.direction === "ascending" ? 1 : -1)
        || Number(paymentId(b)) - Number(paymentId(a));
    }

    function renderPayments() {
      const search = paymentSearch.value.trim().toLowerCase();
      const status = paymentStatusFilter.value;
      const from = paymentFrom.value;
      const to = paymentTo.value;
      const invalidRange = from && to && from > to;
      const rows = invalidRange ? [] : payments.filter(payment => {
        const day = paymentDay(payment);
        return (!search || String(payment.memberName || "").toLowerCase().includes(search))
          && (!status || paymentStatus(payment).toLowerCase() === status)
          && (!from || day >= from)
          && (!to || (day && day <= to));
      }).sort(comparePayments);

      const error = !$("paymentsFetchError").hidden;
      const loading = $("fetchPaymentsBtn").disabled;
      $("paymentTableScroll").hidden = rows.length === 0;
      $("paymentCountBadge").textContent = loading && !payments.length ? "Loading…" :
        (error && !payments.length ? "" : `${rows.length} of ${payments.length} payments`);
      paymentEmptyState.hidden = rows.length > 0 || (!payments.length && (error || loading));
      paymentEmptyState.textContent = invalidRange ? "The end date must be on or after the start date."
        : payments.length ? "No payments match these filters."
        : "No payments yet. Select Record Payment to log a transaction.";

      paymentHistory.innerHTML = rows.map(payment => {
        const day = paymentDay(payment);
        const statusLabel = paymentStatus(payment);
        const amount = revenueCurrency.format(Number(payment.amount) || 0);
        return `<tr data-payment-id="${escapeHtml(paymentId(payment))}">
          <td><button type="button" class="payment-open" aria-haspopup="dialog">${escapeHtml(payment.memberName || "—")}</button></td>
          <td>${escapeHtml(payment.planName || "—")}</td>
          <td class="payment-amount">${amount}</td>
          <td>${day ? `<time datetime="${day}">${paymentDateLabel.format(new Date(day))}</time>` : "—"}</td>
          <td>${escapeHtml(payment.payment_mode || "—")}</td>
          <td><span class="badge ${paymentBadgeClass(statusLabel)}">${escapeHtml(statusLabel || "—")}</span></td>
        </tr>`;
      }).join("");
    }

    function clearPaymentFilters() {
      [paymentSearch, paymentStatusFilter, paymentFrom, paymentTo].forEach(input => { input.value = ""; });
      renderPayments();
    }

    function openPaymentDetails(id) {
      const payment = payments.find(row => paymentId(row) === id);
      if (!id || !payment || paymentDrawer.open) return;

      selectedPaymentId = id;
      const day = paymentDay(payment);
      const status = paymentStatus(payment);
      $("paymentDrawerReference").textContent = `Transaction #${id}`;
      $("paymentDrawerAmount").textContent = revenueCurrency.format(Number(payment.amount) || 0);
      $("paymentDrawerStatus").textContent = status || "Unknown";
      $("paymentDrawerStatus").className = `badge ${paymentBadgeClass(status)}`;
      $("paymentDrawerMember").textContent = payment.memberName || "—";
      $("paymentDrawerPlan").textContent = payment.planName || "—";
      $("paymentDrawerDate").textContent = day ? paymentDateLabel.format(new Date(day)) : "—";
      $("paymentDrawerMethod").textContent = payment.payment_mode || "—";
      $("paymentDrawerError").hidden = true;
      paymentDrawer.showModal();
    }

    async function deleteSelectedPayment() {
      const id = selectedPaymentId;
      if (!id || deletePaymentButton.disabled || !confirm("Delete this payment?")) return;

      const error = $("paymentDrawerError");
      error.hidden = true;
      deletePaymentButton.disabled = true;
      $("closePaymentDrawer").disabled = true;
      try {
        const response = await apiFetch(`${PAYMENTS_API}/${encodeURIComponent(id)}`, { method: "DELETE" });
        if (!response.ok) throw new Error("Could not delete this payment. Try again.");
      } catch {
        error.textContent = "Could not delete this payment. Try again.";
        error.hidden = false;
        return;
      } finally {
        deletePaymentButton.disabled = false;
        $("closePaymentDrawer").disabled = false;
      }
      payments = payments.filter(payment => paymentId(payment) !== id);
      paymentDrawer.close();
      renderPayments();
      updateDashboardStats();
      paymentSearch.focus();
      showToast("Payment deleted.");
      await fetchPayments();
    }

    function registerPaymentHistory() {
      paymentSearch.addEventListener("input", renderPayments);
      [paymentStatusFilter, paymentFrom, paymentTo].forEach(input => input.addEventListener("change", renderPayments));
      $("clearPaymentFilters").addEventListener("click", clearPaymentFilters);
      $("fetchPaymentsBtn").addEventListener("click", fetchPayments);
      $("paymentSortHeaders").addEventListener("click", event => {
        const button = event.target.closest("[data-payment-sort]");
        if (!button) return;
        const key = button.dataset.paymentSort;
        const direction = key === paymentSort.key && paymentSort.direction === "ascending" ? "descending" : "ascending";
        paymentSort = { key, direction };
        $("paymentSortHeaders").querySelector("[aria-sort]")?.removeAttribute("aria-sort");
        button.closest("th").setAttribute("aria-sort", direction);
        renderPayments();
      });
      paymentHistory.addEventListener("click", event => {
        const row = event.target.closest("tr[data-payment-id]");
        if (!row) return;
        row.querySelector("button").focus();
        openPaymentDetails(row.dataset.paymentId);
      });

      const showPaymentHistory = () => {
        setActiveTab("payments");
        clearPaymentFilters();
        paymentSearch.focus();
      };
      $("viewAllPaymentsBtn").addEventListener("click", showPaymentHistory);
      $("recentPaymentsList").addEventListener("click", event => {
        const button = event.target.closest("[data-payment-id]");
        if (!button) return;
        showPaymentHistory();
        openPaymentDetails(button.dataset.paymentId);
      });
      $("closePaymentDrawer").addEventListener("click", () => paymentDrawer.close());
      paymentDrawer.addEventListener("click", event => {
        if (event.target === paymentDrawer && !deletePaymentButton.disabled) paymentDrawer.close();
      });
      paymentDrawer.addEventListener("cancel", event => {
        if (deletePaymentButton.disabled) event.preventDefault();
      });
      paymentDrawer.addEventListener("close", () => {
        if (!paymentHistory.contains(document.activeElement)) paymentSearch.focus();
      });
      deletePaymentButton.addEventListener("click", deleteSelectedPayment);
    }

    // ─── MODAL FUNCTIONS ───────────────────────────────────────────────────────
    function initPaymentFormModal() {
      const modal     = document.getElementById('paymentFormModal');
      const openBtn   = document.getElementById('openPaymentFormBtn');
      const closeBtn  = document.getElementById('closePaymentFormBtn');
      const cancelBtn = document.getElementById('cancelPaymentFormBtn');

      if (!modal) return;

      function openPaymentModal() {
        modal.classList.add('active');
        // Pre-select today's date if blank
        const dateInput = document.getElementById('paymentDate');
        if (dateInput && !dateInput.value) {
          dateInput.value = new Date().toISOString().split('T')[0];
        }
        setTimeout(() => document.getElementById('paymentMemberId')?.focus(), 80);
      }
      function closePaymentModal() {
        modal.classList.remove('active');
        clearNotice(paymentNotice);
      }

      if (openBtn)   openBtn.addEventListener('click', openPaymentModal);
      if (closeBtn)  closeBtn.addEventListener('click', closePaymentModal);
      if (cancelBtn) cancelBtn.addEventListener('click', closePaymentModal);
      modal.addEventListener('click', e => { if (e.target === modal) closePaymentModal(); });

      // Auto-close after successful payment add
      paymentForm.addEventListener('submit', () => {
        setTimeout(() => {
          if (paymentNotice.classList.contains('success')) closePaymentModal();
        }, 600);
      });
    }

    function registerGlobalEscapeKey() {
      document.addEventListener("keydown", e => {
        if (e.key === "Tab" && sidebar.classList.contains("open")) {
          const first = tabButtons[0];
          const last = logoutBtn;
          const current = document.activeElement;
          if (!sidebar.contains(current) || (current === first && e.shiftKey) || (current === last && !e.shiftKey)) {
            e.preventDefault();
            (e.shiftKey ? last : first)?.focus();
          }
          return;
        }
        if (e.key !== "Escape") return;
        if (sidebar.classList.contains("open")) setSidebarOpen(false);
        const modals = document.querySelectorAll(".modal-overlay.active, .modal-overlay.show");
        modals.forEach(m => m.classList.remove("active", "show"));
      });
    }

    // ─── INIT ──────────────────────────────────────────────────────────────────
    async function init() {
      loginSubmit.disabled = true;
      initTrainerDirectory();
      initPaymentFormModal();
      registerPaymentHistory();
      registerGlobalEscapeKey();

      renderPlans();
      populatePlanDropdowns();
      updateDashboardStats();

      if (window.MembersModule) {
        await MembersModule.init({
          API_BASE,
          MEMBERS_API,
          apiFetch,
          GYM_ID,
          showToast,
          plans,
          onMembersUpdate: () => {
            populateMemberDropdowns();
            updateDashboardStats();
          },
          onPaymentsRefresh: fetchPayments,
        });
      }

      try {
        const response = await apiFetch(`${API_BASE}/auth/session`);
        if (response.ok) startSession();
        else {
          showLogin();
          if (response.status !== 401) showNotice(loginNotice, "Could not check your GymOS session.", "error");
        }
      } catch {
        showLogin();
        showNotice(loginNotice, "Could not reach the GymOS server.", "error");
      } finally {
        loginSubmit.disabled = false;
      }
    }

    init();
