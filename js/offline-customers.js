(function () {
  const CACHE_KEY = "mahso_customers_state_v1";
  const QUEUE_KEY = "mahso_customers_queue_v1";

  function readJSON(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (_) {
      return fallback;
    }
  }

  function writeJSON(key, val) {
    try {
      localStorage.setItem(key, JSON.stringify(val));
      return true;
    } catch (_) {
      return false;
    }
  }

  window.MahsoCustomerOffline = {
    saveState(state) {
      return writeJSON(CACHE_KEY, { updatedAt: new Date().toISOString(), ...state });
    },
    loadState() {
      return readJSON(CACHE_KEY, null);
    },
    getQueue() {
      return readJSON(QUEUE_KEY, []);
    },
    enqueue(job) {
      const q = this.getQueue();
      q.push({ id: "q_" + Date.now() + "_" + Math.random().toString(36).slice(2, 7), ...job });
      writeJSON(QUEUE_KEY, q);
      return q.length;
    },
    async flush(dbClient) {
      if (!dbClient || navigator.onLine === false) return { synced: 0, left: this.getQueue().length };
      const q = this.getQueue();
      if (!q.length) return { synced: 0, left: 0 };
      const left = [];
      let synced = 0;

      for (const job of q) {
        try {
          if (job.op === "insert") {
            const { error } = await dbClient.from("customers").insert(job.payload);
            if (error) throw error;
            synced++;
          } else if (job.op === "update") {
            const { error } = await dbClient
              .from("customers")
              .update(job.payload)
              .eq("id", job.idTarget)
              .eq("user_id", job.userId);
            if (error) throw error;
            synced++;
          }
        } catch (_) {
          left.push(job);
        }
      }

      writeJSON(QUEUE_KEY, left);
      return { synced, left: left.length };
    }
  };

  function snapshotState() {
    if (typeof customersCache === "undefined" || !Array.isArray(customersCache) || !customersCache.length) return;
    window.MahsoCustomerOffline.saveState({
      userId: typeof currentUserId !== "undefined" ? currentUserId : null,
      customers: customersCache,
      sales: typeof salesCache !== "undefined" ? salesCache : [],
      items: typeof itemsCache !== "undefined" ? itemsCache : [],
      products: typeof productsCache !== "undefined" ? productsCache : [],
      variants: typeof variantsCache !== "undefined" ? variantsCache : [],
      contracts: typeof contractsCache !== "undefined" ? contractsCache : [],
      payments: typeof paymentsCache !== "undefined" ? paymentsCache : [],
      schedules: typeof installmentScheduleCache !== "undefined" ? installmentScheduleCache : []
    });
  }

  function applyCachedState() {
    const saved = window.MahsoCustomerOffline.loadState();
    if (!saved || !Array.isArray(saved.customers) || !saved.customers.length) return false;
    if (typeof customersCache !== "undefined") customersCache = saved.customers;
    if (typeof salesCache !== "undefined") salesCache = saved.sales || [];
    if (typeof itemsCache !== "undefined") itemsCache = saved.items || [];
    if (typeof productsCache !== "undefined") productsCache = saved.products || [];
    if (typeof variantsCache !== "undefined") variantsCache = saved.variants || [];
    if (typeof contractsCache !== "undefined") contractsCache = saved.contracts || [];
    if (typeof paymentsCache !== "undefined") paymentsCache = saved.payments || [];
    if (typeof installmentScheduleCache !== "undefined") installmentScheduleCache = saved.schedules || [];
    if (typeof currentUserId !== "undefined" && saved.userId) currentUserId = saved.userId;
    if (typeof renderDashboard === "function") renderDashboard();
    if (typeof renderCustomers === "function") renderCustomers();
    if (typeof showMessage === "function" && typeof customerMessage !== "undefined") {
      showMessage(customerMessage, "حالت آفلاین فعال است (اطلاعات ذخیره‌شده) — تعداد مشتریان: " + saved.customers.length, "#9b7830");
    }
    return true;
  }

  function startOfflineWatcher() {
    const listEl = document.getElementById("customerList");
    if (listEl && window.MutationObserver) {
      const obs = new MutationObserver(() => {
        if (navigator.onLine !== false && typeof customersCache !== "undefined" && customersCache.length) {
          snapshotState();
        }
      });
      obs.observe(listEl, { childList: true });
    }

    if (navigator.onLine !== false && typeof customersCache !== "undefined" && customersCache.length) {
      snapshotState();
    }

    setTimeout(() => {
      const isEmptyOrError =
        !listEl ||
        listEl.textContent.includes("خطا") ||
        listEl.textContent.includes("در حال دریافت") ||
        (typeof customersCache !== "undefined" && !customersCache.length);

      if (navigator.onLine === false || isEmptyOrError) {
        applyCachedState();
      }
    }, 900);

    window.addEventListener("offline", () => {
      applyCachedState();
    });

    window.addEventListener("online", async () => {
      const client = window.db || window.supabaseClient;
      if (client) {
        const res = await window.MahsoCustomerOffline.flush(client);
        if (res.synced > 0 && typeof loadCustomers === "function") {
          loadCustomers();
        }
      }
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", startOfflineWatcher);
  } else {
    startOfflineWatcher();
  }
})();
