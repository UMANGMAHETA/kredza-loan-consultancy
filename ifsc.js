/* =========================================================
   KREDZA — Live IFSC Finder (Bank -> City -> Branch + IFSC Code)
   Powered by India IFSC API (api.dharun.dev) + Razorpay IFSC API
   ========================================================= */
(function () {
  "use strict";

  const DHARUN_BASE = "https://api.dharun.dev/v1";
  const RZP_BASE = "https://ifsc.razorpay.com/";
  const BANK_CITIES_INDEX_URL = "assets/ifsc-bank-cities.json";

  // Mobile menu drawer toggle
  const mobileMenuBtn = document.getElementById("mobileMenuBtn");
  const mobileDrawer = document.getElementById("mobileDrawer");
  if (mobileMenuBtn && mobileDrawer) {
    mobileMenuBtn.addEventListener("click", () => {
      const open = mobileDrawer.hidden;
      mobileDrawer.hidden = !open;
      mobileMenuBtn.setAttribute("aria-expanded", String(open));
    });
  }

  // Tab switcher
  const tabByDetails = document.getElementById("tabByDetails");
  const tabByIfsc = document.getElementById("tabByIfsc");
  const panelByDetails = document.getElementById("panelByDetails");
  const panelByIfsc = document.getElementById("panelByIfsc");

  const switchTab = (mode) => {
    const isDetails = mode === "details";
    tabByDetails.classList.toggle("is-active", isDetails);
    tabByIfsc.classList.toggle("is-active", !isDetails);
    tabByDetails.setAttribute("aria-selected", String(isDetails));
    tabByIfsc.setAttribute("aria-selected", String(!isDetails));
    panelByDetails.hidden = !isDetails;
    panelByIfsc.hidden = isDetails;
  };

  if (tabByDetails) tabByDetails.addEventListener("click", () => switchTab("details"));
  if (tabByIfsc) tabByIfsc.addEventListener("click", () => switchTab("ifsc"));

  // Result Elements
  const resultCard = document.getElementById("ifscResultCard");
  const resBankName = document.getElementById("resBankName");
  const resBranchSubtitle = document.getElementById("resBranchSubtitle");
  const resIfscCode = document.getElementById("resIfscCode");
  const copyIfscBtn = document.getElementById("copyIfscBtn");
  const resBankCell = document.getElementById("resBankCell");
  const resBranchCell = document.getElementById("resBranchCell");
  const resMicrCell = document.getElementById("resMicrCell");
  const resCityDistCell = document.getElementById("resCityDistCell");
  const resStateCell = document.getElementById("resStateCell");
  const resContactCell = document.getElementById("resContactCell");
  const resAddressCell = document.getElementById("resAddressCell");
  const resRailsWrap = document.getElementById("resRailsWrap");

  // Normalize Razorpay API response OR Dharun API response into unified branch record
  const normalizeRecord = (raw) => {
    if (!raw) return null;
    if (raw.BANK && raw.IFSC) return raw;
    const bankObj = raw.bank || {};
    return {
      IFSC: raw.ifsc,
      BANK: bankObj.name || raw.bankName || "—",
      BANKCODE: bankObj.code || raw.bankCode || "",
      BRANCH: raw.branch || "—",
      ADDRESS: raw.address || "—",
      CITY: raw.city || "—",
      DISTRICT: raw.district || raw.city || "—",
      STATE: raw.state || "—",
      MICR: raw.micr || "",
      CONTACT: raw.contact || "",
      SWIFT: raw.swift || "",
      NEFT: Boolean(raw.neft),
      RTGS: Boolean(raw.rtgs),
      IMPS: Boolean(raw.imps),
      UPI: Boolean(raw.upi),
    };
  };

  const renderResult = (raw) => {
    const d = normalizeRecord(raw);
    if (!d) return;
    const bank = d.BANK || "—";
    const branch = d.BRANCH || "—";
    const ifsc = d.IFSC || "—";
    const city = d.CITY || "—";
    const dist = d.DISTRICT || "—";
    const state = d.STATE || "—";
    const micr = d.MICR || "Not Listed";
    const contact = d.CONTACT || "Not Listed";
    const swift = d.SWIFT ? ` • SWIFT: ${d.SWIFT}` : "";

    resBankName.textContent = bank;
    resBranchSubtitle.textContent = `${branch} • ${city}, ${state}`;
    resIfscCode.textContent = ifsc;
    resBankCell.textContent = bank + (d.BANKCODE ? ` (${d.BANKCODE})` : "");
    resBranchCell.textContent = branch;
    resMicrCell.textContent = micr;
    resCityDistCell.textContent = city.toLowerCase() === dist.toLowerCase() ? city : `${city} / ${dist}`;
    resStateCell.textContent = state;
    resContactCell.textContent = contact + swift;
    resAddressCell.textContent = d.ADDRESS || "—";

    const rails = [
      ["NEFT", d.NEFT],
      ["RTGS", d.RTGS],
      ["IMPS", d.IMPS],
      ["UPI", d.UPI],
    ];
    resRailsWrap.innerHTML = rails
      .map(
        ([label, ok]) =>
          `<span class="rail-pill ${ok ? "" : "is-off"}">${ok ? "✓" : "×"} ${label}</span>`
      )
      .join("");

    resultCard.hidden = false;
    resultCard.scrollIntoView({ behavior: "smooth", block: "nearest" });
  };

  if (copyIfscBtn) {
    copyIfscBtn.addEventListener("click", () => {
      const code = resIfscCode.textContent.trim();
      if (!code || code === "—") return;
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(code).catch(() => {});
      }
      copyIfscBtn.textContent = "Copied!";
      setTimeout(() => (copyIfscBtn.textContent = "Copy"), 1500);
    });
  }

  /* -------------------------------------------------------
     MODE 1: 3 Dropdowns Only — Bank -> City -> Branch (API)
     ------------------------------------------------------- */
  const bankSelect = document.getElementById("bankSelect");
  const citySelect = document.getElementById("citySelect");
  const branchSelect = document.getElementById("branchSelect");
  const detailsStatusMsg = document.getElementById("detailsStatusMsg");

  let bankCitiesIndex = {};
  let currentBranchesByIfsc = new Map();

  const setDetailsStatus = (msg, isErr = false) => {
    detailsStatusMsg.textContent = msg;
    detailsStatusMsg.classList.toggle("is-error", isErr);
  };

  const resetSelect = (sel, placeholder) => {
    sel.innerHTML = `<option value="">${placeholder}</option>`;
    sel.disabled = true;
  };

  const escapeAttr = (str) => String(str).replace(/"/g, "&quot;").replace(/</g, "&lt;");

  const fetchJson = async (url) => {
    const resp = await fetch(url);
    if (!resp.ok) throw new Error("HTTP " + resp.status);
    return resp.json();
  };

  const loadInitialBankData = async () => {
    setDetailsStatus("Loading RBI-listed banks...");
    try {
      const [b0, b1, b2, indexRes] = await Promise.all([
        fetchJson(`${DHARUN_BASE}/banks?limit=100&offset=0`),
        fetchJson(`${DHARUN_BASE}/banks?limit=100&offset=100`).catch(() => ({ data: [] })),
        fetchJson(`${DHARUN_BASE}/banks?limit=100&offset=200`).catch(() => ({ data: [] })),
        fetchJson(BANK_CITIES_INDEX_URL).catch(() => ({})),
      ]);

      bankCitiesIndex = indexRes || {};
      const seen = new Set();
      const banks = [];
      [...(b0?.data || []), ...(b1?.data || []), ...(b2?.data || [])].forEach((b) => {
        if (b && b.code && !seen.has(b.code)) {
          seen.add(b.code);
          banks.push(b);
        }
      });

      const opts = ['<option value="">Select Bank</option>'];
      banks.forEach((b) => {
        const label = `${b.name} (${b.code})`;
        opts.push(`<option value="${escapeAttr(b.code)}" data-name="${escapeAttr(b.name)}">${escapeAttr(label)}</option>`);
      });

      bankSelect.innerHTML = opts.join("");
      bankSelect.disabled = banks.length === 0;
      setDetailsStatus(`Loaded ${banks.length} Indian banks. Select a bank to list its cities.`);
    } catch {
      setDetailsStatus("Unable to connect to IFSC API right now. Please try Search by IFSC Code tab.", true);
    }
  };

  bankSelect.addEventListener("change", async () => {
    const bankCode = bankSelect.value;
    const bankName = bankSelect.options[bankSelect.selectedIndex]?.dataset?.name || bankCode;

    resetSelect(citySelect, "Select City");
    resetSelect(branchSelect, "Select Branch");
    currentBranchesByIfsc.clear();
    if (!bankCode) return;

    setDetailsStatus(`Loading cities for ${bankName}...`);
    let cities = Array.isArray(bankCitiesIndex[bankCode]) ? bankCitiesIndex[bankCode] : [];

    // Live API fallback if bank cities are not pre-indexed
    if (cities.length === 0) {
      try {
        const citySet = new Set();
        for (let offset = 0; offset < 500; offset += 100) {
          const res = await fetchJson(`${DHARUN_BASE}/ifsc?bank=${encodeURIComponent(bankCode)}&limit=100&offset=${offset}`);
          const rows = Array.isArray(res && res.data) ? res.data : [];
          rows.forEach((r) => {
            if (r.city) citySet.add(r.city.trim());
          });
          const total = (res.meta && res.meta.total) || rows.length;
          if (offset + rows.length >= total || rows.length === 0) break;
        }
        cities = Array.from(citySet).sort((a, b) => a.localeCompare(b));
      } catch {
        setDetailsStatus(`Unable to fetch cities for ${bankName}.`, true);
        return;
      }
    }

    const opts = ['<option value="">Select City</option>'];
    cities.forEach((c) => {
      opts.push(`<option value="${escapeAttr(c)}">${escapeAttr(c)}</option>`);
    });
    citySelect.innerHTML = opts.join("");
    citySelect.disabled = cities.length === 0;
    setDetailsStatus(
      cities.length
        ? `Loaded ${cities.length} cities for ${bankName}. Select a city to list branches.`
        : `No active cities found for ${bankName}.`
    );
  });

  citySelect.addEventListener("change", async () => {
    const bankCode = bankSelect.value;
    const bankName = bankSelect.options[bankSelect.selectedIndex]?.dataset?.name || bankCode;
    const city = citySelect.value;

    resetSelect(branchSelect, "Select Branch");
    currentBranchesByIfsc.clear();
    if (!bankCode || !city) return;

    setDetailsStatus(`Fetching ${bankName} branches in ${city}...`);
    try {
      const allBranches = [];
      for (let offset = 0; offset < 600; offset += 100) {
        const res = await fetchJson(
          `${DHARUN_BASE}/ifsc?bank=${encodeURIComponent(bankCode)}&city=${encodeURIComponent(city)}&limit=100&offset=${offset}`
        );
        const rows = Array.isArray(res && res.data) ? res.data : [];
        allBranches.push(...rows);
        const total = (res.meta && res.meta.total) || allBranches.length;
        if (allBranches.length >= total || rows.length === 0) break;
      }

      allBranches.sort((a, b) => (a.branch || "").localeCompare(b.branch || ""));
      const opts = ['<option value="">Select Branch</option>'];
      allBranches.forEach((b) => {
        currentBranchesByIfsc.set(b.ifsc, b);
        opts.push(`<option value="${escapeAttr(b.ifsc)}">${escapeAttr(b.branch)} (${escapeAttr(b.ifsc)})</option>`);
      });

      branchSelect.innerHTML = opts.join("");
      branchSelect.disabled = allBranches.length === 0;
      setDetailsStatus(
        allBranches.length
          ? `Found ${allBranches.length} branch(es) of ${bankName} in ${city}. Select a branch for full IFSC details.`
          : `No branches matched ${city} for ${bankName}.`
      );
    } catch {
      setDetailsStatus(`Unable to fetch branches in ${city} for ${bankName}.`, true);
    }
  });

  branchSelect.addEventListener("change", async () => {
    const ifsc = branchSelect.value;
    if (!ifsc) return;

    const cached = currentBranchesByIfsc.get(ifsc);
    if (cached) {
      renderResult(cached);
    }
    setDetailsStatus(`Verifying live details for ${ifsc}...`);
    try {
      const rzp = await fetchJson(RZP_BASE + encodeURIComponent(ifsc));
      renderResult(rzp);
      setDetailsStatus(`✓ Found ${rzp.BANK} — ${rzp.BRANCH} (IFSC: ${rzp.IFSC})`);
    } catch {
      if (cached) {
        const norm = normalizeRecord(cached);
        setDetailsStatus(`✓ Found ${norm.BANK} — ${norm.BRANCH} (IFSC: ${norm.IFSC})`);
      } else {
        setDetailsStatus("Could not load details for the selected branch.", true);
      }
    }
  });

  /* -------------------------------------------------------
     MODE 2: Search Directly by IFSC Code (Razorpay IFSC API)
     ------------------------------------------------------- */
  const ifscCodeForm = document.getElementById("ifscCodeForm");
  const ifscCodeInput = document.getElementById("ifscCodeInput");
  const codeStatusMsg = document.getElementById("codeStatusMsg");

  const setCodeStatus = (msg, isErr = false) => {
    codeStatusMsg.textContent = msg;
    codeStatusMsg.classList.toggle("is-error", isErr);
  };

  const lookupByIfsc = async (rawCode) => {
    const code = rawCode.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 11);
    ifscCodeInput.value = code;
    if (!/^[A-Z]{4}0[A-Z0-9]{6}$/.test(code)) {
      setCodeStatus("Please enter a valid 11-character IFSC code (e.g. HDFC0000001).", true);
      return;
    }
    setCodeStatus("Fetching live branch details for " + code + "...");
    try {
      const data = await fetchJson(RZP_BASE + encodeURIComponent(code));
      renderResult(data);
      setCodeStatus(`✓ Verified ${data.BANK} — ${data.BRANCH}`);
    } catch {
      try {
        const fallback = await fetchJson(`${DHARUN_BASE}/ifsc/${encodeURIComponent(code)}`);
        if (fallback && fallback.data) {
          renderResult(fallback.data);
          setCodeStatus(`✓ Verified ${fallback.data.bank?.name || ""} — ${fallback.data.branch}`);
          return;
        }
      } catch {
        // ignore fallback failure
      }
      setCodeStatus("IFSC code not found. Please verify and try again.", true);
    }
  };

  if (ifscCodeForm) {
    ifscCodeForm.addEventListener("submit", (e) => {
      e.preventDefault();
      lookupByIfsc(ifscCodeInput.value);
    });
  }

  document.querySelectorAll("[data-sample-ifsc]").forEach((btn) => {
    btn.addEventListener("click", () => {
      lookupByIfsc(btn.dataset.sampleIfsc);
    });
  });

  // Boot Mode 1
  loadInitialBankData();
})();
