/* =========================================================
   KREDZA — Live IFSC Finder (Razorpay + JustinClicks API)
   Supports Search by State/District/City/Centre/Branch AND Direct IFSC Code
   ========================================================= */
(function () {
  "use strict";

  const JUSTIN_BASE = "https://bank-apis.justinclicks.com/API/V1/STATE/";
  const RZP_BASE = "https://ifsc.razorpay.com/";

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

  const renderResult = (d) => {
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
    resCityDistCell.textContent = city === dist ? city : `${city} / ${dist}`;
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
     MODE 1: Cascading State -> District -> City -> Centre -> Branch
     ------------------------------------------------------- */
  const stateSelect = document.getElementById("stateSelect");
  const districtSelect = document.getElementById("districtSelect");
  const citySelect = document.getElementById("citySelect");
  const centreSelect = document.getElementById("centreSelect");
  const branchSearchInput = document.getElementById("branchSearchInput");
  const branchSelect = document.getElementById("branchSelect");
  const detailsStatusMsg = document.getElementById("detailsStatusMsg");

  let currentBranches = [];
  let branchMetaCache = new Map();
  let indexingPromise = null;

  const buildBranchOptions = (sel, items, placeholder) => {
    const opts = [`<option value="">${placeholder}</option>`];
    items.forEach((raw) => {
      const cached = branchMetaCache.get(raw);
      const label = cached
        ? `${cached.BANK} — ${cached.BRANCH} (${cached.IFSC})`
        : raw.replace(/\.json$/i, "");
      opts.push(`<option value="${raw.replace(/"/g, "&quot;")}">${label}</option>`);
    });
    sel.innerHTML = opts.join("");
    sel.disabled = items.length === 0;
  };

  const ensureBranchIndex = async (st, dist, city, centre) => {
    if (indexingPromise) return indexingPromise;
    const base =
      JUSTIN_BASE +
      encodeURIComponent(st) +
      "/" +
      encodeURIComponent(dist) +
      "/" +
      encodeURIComponent(city) +
      "/" +
      encodeURIComponent(centre) +
      "/";

    const subset = currentBranches.slice(0, 120);
    indexingPromise = (async () => {
      for (let i = 0; i < subset.length; i += 20) {
        const batch = subset.slice(i, i + 20);
        await Promise.all(
          batch.map(async (file) => {
            if (branchMetaCache.has(file)) return;
            try {
              const info = await fetchJson(base + encodeURIComponent(file));
              branchMetaCache.set(file, info);
            } catch {
              // ignore individual branch fetch error
            }
          })
        );
      }
    })();
    return indexingPromise;
  };

  const setDetailsStatus = (msg, isErr = false) => {
    detailsStatusMsg.textContent = msg;
    detailsStatusMsg.classList.toggle("is-error", isErr);
  };

  const resetSelect = (sel, placeholder) => {
    sel.innerHTML = `<option value="">${placeholder}</option>`;
    sel.disabled = true;
  };

  const fillSelect = (sel, items, placeholder, isFileList = false) => {
    const opts = [`<option value="">${placeholder}</option>`];
    items.forEach((raw) => {
      const label = isFileList ? raw.replace(/\.json$/i, "") : raw;
      opts.push(`<option value="${raw.replace(/"/g, "&quot;")}">${label}</option>`);
    });
    sel.innerHTML = opts.join("");
    sel.disabled = items.length === 0;
  };

  const fetchJson = async (url) => {
    const resp = await fetch(url);
    if (!resp.ok) throw new Error("HTTP " + resp.status);
    return resp.json();
  };

  const loadStates = async () => {
    setDetailsStatus("Loading Indian States...");
    try {
      const list = await fetchJson(JUSTIN_BASE);
      if (Array.isArray(list)) {
        fillSelect(stateSelect, list, "Select State");
        setDetailsStatus("Select State, District, City & Branch to find the exact IFSC code.");
      }
    } catch {
      setDetailsStatus("Could not load States automatically. You can also search directly by IFSC Code.", true);
    }
  };
  loadStates();

  stateSelect.addEventListener("change", async () => {
    const st = stateSelect.value;
    resetSelect(districtSelect, "Select District");
    resetSelect(citySelect, "Select City");
    resetSelect(centreSelect, "Select Centre");
    resetSelect(branchSelect, "Select Branch");
    branchSearchInput.value = "";
    branchSearchInput.disabled = true;
    currentBranches = [];
    if (!st) return;

    setDetailsStatus("Loading Districts in " + st + "...");
    try {
      const list = await fetchJson(JUSTIN_BASE + encodeURIComponent(st) + "/");
      fillSelect(districtSelect, list, "Select District");
      setDetailsStatus(`Loaded ${list.length} districts in ${st}.`);
    } catch {
      setDetailsStatus("Unable to fetch districts for " + st + ".", true);
    }
  });

  districtSelect.addEventListener("change", async () => {
    const st = stateSelect.value;
    const dist = districtSelect.value;
    resetSelect(citySelect, "Select City");
    resetSelect(centreSelect, "Select Centre");
    resetSelect(branchSelect, "Select Branch");
    branchSearchInput.value = "";
    branchSearchInput.disabled = true;
    currentBranches = [];
    if (!dist) return;

    setDetailsStatus("Loading Cities in " + dist + "...");
    try {
      const list = await fetchJson(JUSTIN_BASE + encodeURIComponent(st) + "/" + encodeURIComponent(dist) + "/");
      fillSelect(citySelect, list, "Select City");
      setDetailsStatus(`Select a City in ${dist}.`);
      if (list.length === 1) {
        citySelect.value = list[0];
        citySelect.dispatchEvent(new Event("change"));
      }
    } catch {
      setDetailsStatus("Unable to fetch cities for " + dist + ".", true);
    }
  });

  citySelect.addEventListener("change", async () => {
    const st = stateSelect.value;
    const dist = districtSelect.value;
    const city = citySelect.value;
    resetSelect(centreSelect, "Select Centre");
    resetSelect(branchSelect, "Select Branch");
    branchSearchInput.value = "";
    branchSearchInput.disabled = true;
    currentBranches = [];
    if (!city) return;

    setDetailsStatus("Loading Centres in " + city + "...");
    try {
      const list = await fetchJson(
        JUSTIN_BASE + encodeURIComponent(st) + "/" + encodeURIComponent(dist) + "/" + encodeURIComponent(city) + "/"
      );
      fillSelect(centreSelect, list, "Select Centre");
      setDetailsStatus(`Select Centre in ${city}.`);
      if (list.length === 1) {
        centreSelect.value = list[0];
        centreSelect.dispatchEvent(new Event("change"));
      }
    } catch {
      setDetailsStatus("Unable to fetch centres for " + city + ".", true);
    }
  });

  centreSelect.addEventListener("change", async () => {
    const st = stateSelect.value;
    const dist = districtSelect.value;
    const city = citySelect.value;
    const centre = centreSelect.value;
    resetSelect(branchSelect, "Select Branch");
    branchSearchInput.value = "";
    branchSearchInput.disabled = true;
    currentBranches = [];
    if (!centre) return;

    setDetailsStatus("Loading Branches in " + centre + "...");
    try {
      const list = await fetchJson(
        JUSTIN_BASE +
          encodeURIComponent(st) +
          "/" +
          encodeURIComponent(dist) +
          "/" +
          encodeURIComponent(city) +
          "/" +
          encodeURIComponent(centre) +
          "/"
      );
      currentBranches = Array.isArray(list) ? list : [];
      branchMetaCache = new Map();
      indexingPromise = null;
      fillSelect(branchSelect, currentBranches, `Select Branch (${currentBranches.length} available)`, true);
      branchSearchInput.disabled = currentBranches.length === 0;
      setDetailsStatus(`Loaded ${currentBranches.length} branches. Pick a branch or type a Bank/Branch name to filter.`);
    } catch {
      setDetailsStatus("Unable to fetch branches for " + centre + ".", true);
    }
  });

  branchSearchInput.addEventListener("input", async () => {
    const q = branchSearchInput.value.trim().toLowerCase();
    if (!q) {
      buildBranchOptions(branchSelect, currentBranches, `Select Branch (${currentBranches.length} available)`);
      return;
    }

    if (branchMetaCache.size === 0 && currentBranches.length > 0) {
      setDetailsStatus("Indexing bank names & branches...");
      await ensureBranchIndex(stateSelect.value, districtSelect.value, citySelect.value, centreSelect.value);
    }

    const filtered = currentBranches.filter((raw) => {
      if (raw.toLowerCase().includes(q)) return true;
      const meta = branchMetaCache.get(raw);
      if (!meta) return false;
      return `${meta.BANK || ""} ${meta.BRANCH || ""} ${meta.IFSC || ""}`.toLowerCase().includes(q);
    });
    buildBranchOptions(branchSelect, filtered, `Select Branch (${filtered.length} matching)`);
    setDetailsStatus(
      filtered.length
        ? `Showing ${filtered.length} matching branch(es) for "${branchSearchInput.value.trim()}".`
        : `No indexed branches matched "${branchSearchInput.value.trim()}". Clear filter to view all.`
    );
  });

  branchSelect.addEventListener("change", async () => {
    const branchFile = branchSelect.value;
    if (!branchFile) return;
    const st = stateSelect.value;
    const dist = districtSelect.value;
    const city = citySelect.value;
    const centre = centreSelect.value;

    setDetailsStatus("Fetching IFSC & Bank details...");
    try {
      const data = await fetchJson(
        JUSTIN_BASE +
          encodeURIComponent(st) +
          "/" +
          encodeURIComponent(dist) +
          "/" +
          encodeURIComponent(city) +
          "/" +
          encodeURIComponent(centre) +
          "/" +
          encodeURIComponent(branchFile)
      );
      renderResult(data);
      setDetailsStatus(`✓ Found ${data.BANK} — ${data.BRANCH} (IFSC: ${data.IFSC})`);
    } catch {
      setDetailsStatus("Could not load details for the selected branch.", true);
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
})();
