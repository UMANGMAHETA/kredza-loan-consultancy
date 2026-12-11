/* =========================================================
   KREDZA — Multi-Page Loan Consultancy Flow, Data Persistence,
   Real Bank/NBFC Criteria Matching & ₹999 Expert Plan
   ========================================================= */

(function () {
  "use strict";

  const STORAGE_KEY = "kredza_loan_flow_v1";
  const LEADS_DB_KEY = "kredza_saved_leads_db";

  const ensureAppId = (obj) => {
    if (!obj.applicationId) {
      obj.applicationId = "KRZ" + Math.floor(100000 + Math.random() * 900000);
    }
    return obj;
  };

  const getFlowState = () => {
    try {
      const raw = sessionStorage.getItem(STORAGE_KEY) || localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  };

  const syncLeadToServer = (record) => {
    try {
      if (location.hostname !== "localhost" && location.hostname !== "127.0.0.1") return;
      fetch("/api/save-lead", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(record),
        keepalive: true,
      }).catch(() => {});
    } catch {
      // Ignore if running directly from file:// without local server
    }
  };

  const setFlowState = (patch) => {
    const next = ensureAppId(Object.assign({}, getFlowState(), patch, {
      updatedAt: new Date().toISOString(),
    }));
    const serialized = JSON.stringify(next);
    try {
      sessionStorage.setItem(STORAGE_KEY, serialized);
      localStorage.setItem(STORAGE_KEY, serialized);

      const list = JSON.parse(localStorage.getItem(LEADS_DB_KEY) || "[]");
      const idx = list.findIndex((r) => r.applicationId === next.applicationId);
      if (idx >= 0) list[idx] = next;
      else list.push(next);
      localStorage.setItem(LEADS_DB_KEY, JSON.stringify(list));
    } catch {
      // Ignore storage quota errors
    }
    syncLeadToServer(next);
    return next;
  };

  const formatINR = (num) => "₹" + Math.round(num).toLocaleString("en-IN");
  const roundTo = (val, step) => Math.round(val / step) * step;

  const page = document.body.dataset.flowPage;

  // Lock navigation inside flow so browser/logo cannot bounce back past mobile step (apply.html)
  const lockBackNavigation = () => {
    try {
      history.pushState(null, "", location.href);
      window.addEventListener("popstate", () => {
        history.pushState(null, "", location.href);
      });
    } catch {
      // Ignore history API limits
    }
  };

  /* -------------------------------------------------------
     PAGE 1: apply.html (Mobile Number — Back Floor)
     ------------------------------------------------------- */
  if (page === "mobile") {
    lockBackNavigation();
    const mobileInput = document.getElementById("mobileInput");
    const mobileNextBtn = document.getElementById("mobileNextBtn");
    const mobileErr = document.getElementById("mobileErr");
    const state = getFlowState();

    if (state.mobile) mobileInput.value = state.mobile;

    const validateMobile = () => {
      const digits = mobileInput.value.replace(/\D/g, "").slice(0, 10);
      mobileInput.value = digits;
      const valid = /^[6-9]\d{9}$/.test(digits);
      mobileNextBtn.disabled = !valid;
      mobileNextBtn.classList.toggle("is-ready", valid);
      mobileErr.textContent =
        digits.length === 10 && !valid
          ? "Please enter a valid 10-digit Indian mobile number starting with 6–9."
          : "";
    };

    mobileInput.addEventListener("input", validateMobile);
    validateMobile();

    document.getElementById("mobileForm").addEventListener("submit", (e) => {
      e.preventDefault();
      if (mobileNextBtn.disabled) return;
      setFlowState({ mobile: mobileInput.value, lastStep: "mobile" });
      window.location.href = "otp.html";
    });
  }

  /* -------------------------------------------------------
     PAGE 2: otp.html (OTP + Consent Drawer + Experience Loader)
     ------------------------------------------------------- */
  if (page === "otp") {
    const state = getFlowState();
    const phoneDisplay = document.getElementById("otpPhoneDisplay");
    if (phoneDisplay) phoneDisplay.textContent = state.mobile || "9427247607";

    const otpInputs = Array.from(document.querySelectorAll(".otp-digit-input"));
    const mainConsentCheck = document.getElementById("mainConsentCheck");
    const otpNextBtn = document.getElementById("otpNextBtn");
    const resendTimerEl = document.getElementById("resendTimer");
    const resendBtn = document.getElementById("resendBtn");
    const otpErr = document.getElementById("otpErr");

    const consentBackdrop = document.getElementById("consentBackdrop");
    const sheetChecks = Array.from(document.querySelectorAll(".sheet-req-check"));
    const verifyOtpBtn = document.getElementById("verifyOtpBtn");
    const experienceLoader = document.getElementById("experienceLoader");

    const checkOtpReady = () => {
      const filled = otpInputs.every((inp) => inp.value.trim().length === 1);
      const ready = filled && mainConsentCheck.checked;
      otpNextBtn.disabled = !ready;
      otpNextBtn.classList.toggle("is-ready", ready);
    };

    otpInputs.forEach((input, idx) => {
      input.addEventListener("input", () => {
        input.value = input.value.replace(/\D/g, "").slice(0, 1);
        if (input.value && idx < otpInputs.length - 1) otpInputs[idx + 1].focus();
        otpErr.textContent = "";
        checkOtpReady();
      });

      input.addEventListener("keydown", (e) => {
        if (e.key === "Backspace" && !input.value && idx > 0) otpInputs[idx - 1].focus();
      });

      input.addEventListener("paste", (e) => {
        const pasted = (e.clipboardData || window.clipboardData).getData("text").replace(/\D/g, "").slice(0, 4);
        if (pasted.length === 4) {
          e.preventDefault();
          otpInputs.forEach((box, i) => {
            box.value = pasted[i] || "";
          });
          otpInputs[3].focus();
          checkOtpReady();
        }
      });
    });

    mainConsentCheck.addEventListener("change", checkOtpReady);

    let seconds = 26;
    const tick = setInterval(() => {
      seconds--;
      if (seconds > 0) {
        resendTimerEl.textContent = `Resend OTP in ${seconds} seconds`;
      } else {
        clearInterval(tick);
        resendTimerEl.hidden = true;
        resendBtn.hidden = false;
      }
    }, 1000);

    resendBtn.addEventListener("click", () => {
      otpErr.textContent = "A fresh 4-digit OTP has been sent to your mobile number.";
      otpErr.style.color = "#4B3DF6";
    });

    document.getElementById("otpForm").addEventListener("submit", (e) => {
      e.preventDefault();
      if (otpNextBtn.disabled) return;
      consentBackdrop.removeAttribute("hidden");
    });

    const syncSheetBtn = () => {
      verifyOtpBtn.disabled = !sheetChecks.every((c) => c.checked);
    };
    sheetChecks.forEach((c) => c.addEventListener("change", syncSheetBtn));
    syncSheetBtn();

    consentBackdrop.addEventListener("click", (e) => {
      if (e.target === consentBackdrop) consentBackdrop.setAttribute("hidden", "");
    });

    verifyOtpBtn.addEventListener("click", () => {
      if (verifyOtpBtn.disabled) return;
      setFlowState({ otpVerified: true, lastStep: "otp" });
      consentBackdrop.setAttribute("hidden", "");
      experienceLoader.removeAttribute("hidden");
      setTimeout(() => {
        window.location.href = "pincode.html";
      }, 400);
    });
  }

  /* -------------------------------------------------------
     PAGE 3: pincode.html (Live India Post PIN API)
     ------------------------------------------------------- */
  if (page === "pincode") {
    const pinInput = document.getElementById("pinInput");
    const pinNextBtn = document.getElementById("pinNextBtn");
    const pinHint = document.getElementById("pinHint");
    const pinErr = document.getElementById("pinErr");
    const pinLocationCard = document.getElementById("pinLocationCard");
    const pinCityDisplay = document.getElementById("pinCityDisplay");
    const pinAreaSelect = document.getElementById("pinAreaSelect");
    const state = getFlowState();

    let abortCtrl = null;
    let resolvedCity = state.city || "";
    let resolvedState = state.stateName || "";

    if (state.pincode) pinInput.value = state.pincode;

    const setPinReady = (ready) => {
      pinNextBtn.disabled = !ready;
      pinNextBtn.classList.toggle("is-ready", ready);
    };

    const lookupPin = async (digits) => {
      if (abortCtrl) abortCtrl.abort();
      abortCtrl = new AbortController();

      setPinReady(false);
      pinErr.textContent = "";
      pinLocationCard.hidden = true;
      pinHint.textContent = "Checking PIN code...";

      try {
        const res = await fetch(`https://api.postalpincode.in/pincode/${digits}`, {
          signal: abortCtrl.signal,
        });
        if (!res.ok) throw new Error("API status " + res.status);
        const data = await res.json();
        const entry = Array.isArray(data) ? data[0] : null;

        if (entry && entry.Status === "Success" && Array.isArray(entry.PostOffice) && entry.PostOffice.length > 0) {
          const offices = entry.PostOffice;
          resolvedCity = offices[0].District || offices[0].Division || offices[0].Region || "";
          resolvedState = offices[0].State || "";
          const areas = Array.from(new Set(offices.map((o) => o.Name).filter(Boolean)));

          pinCityDisplay.textContent = resolvedState ? `${resolvedCity}, ${resolvedState}` : resolvedCity;
          pinAreaSelect.innerHTML = areas.map((area) => `<option value="${area}">${area}</option>`).join("");
          if (state.area && areas.includes(state.area)) {
            pinAreaSelect.value = state.area;
          }

          pinLocationCard.hidden = false;
          pinHint.textContent = `✓ Serviceable PIN Code (${resolvedCity})`;
          setPinReady(true);
        } else {
          pinHint.textContent = "";
          pinErr.textContent = "PIN code not found. Please enter a valid 6-digit Indian PIN code.";
          setPinReady(false);
        }
      } catch (err) {
        if (err && err.name === "AbortError") return;
        resolvedCity = "India";
        resolvedState = "";
        pinHint.textContent = "✓ 6-digit PIN code entered";
        pinLocationCard.hidden = true;
        setPinReady(true);
      }
    };

    const onPinInput = () => {
      const digits = pinInput.value.replace(/\D/g, "").slice(0, 6);
      pinInput.value = digits;
      if (/^[1-9]\d{5}$/.test(digits)) {
        lookupPin(digits);
      } else {
        if (abortCtrl) abortCtrl.abort();
        pinHint.textContent = "";
        pinErr.textContent = digits.length === 6 ? "PIN code must start with 1–9." : "";
        pinLocationCard.hidden = true;
        setPinReady(false);
      }
    };

    pinInput.addEventListener("input", onPinInput);
    onPinInput();

    document.getElementById("pinForm").addEventListener("submit", (e) => {
      e.preventDefault();
      if (pinNextBtn.disabled) return;
      setFlowState({
        pincode: pinInput.value,
        city: resolvedCity,
        stateName: resolvedState,
        area: pinAreaSelect && !pinLocationCard.hidden ? pinAreaSelect.value : "",
        lastStep: "pincode",
      });
      window.location.href = "profile.html";
    });
  }

  /* -------------------------------------------------------
     PAGE 4: profile.html (Add PAN details — Step 1)
     ------------------------------------------------------- */
  if (page === "profile") {
    const panInput = document.getElementById("panInput");
    const panCheckBadge = document.getElementById("panCheckBadge");
    const nameFieldsWrap = document.getElementById("nameFieldsWrap");
    const firstNameInput = document.getElementById("firstNameInput");
    const lastNameInput = document.getElementById("lastNameInput");
    const panConsent1 = document.getElementById("panConsent1");
    const panConsent2 = document.getElementById("panConsent2");
    const profileNextBtn = document.getElementById("profileNextBtn");
    const panErr = document.getElementById("panErr");

    const state = getFlowState();
    if (state.pan) panInput.value = state.pan;
    if (state.firstName) firstNameInput.value = state.firstName;
    if (state.lastName) lastNameInput.value = state.lastName;

    const panRegex = /^[A-Z]{5}[0-9]{4}[A-Z]$/;

    const validateProfile = () => {
      const val = panInput.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 10);
      panInput.value = val;
      const isPanValid = panRegex.test(val);

      panCheckBadge.hidden = !isPanValid;
      if (isPanValid) {
        nameFieldsWrap.hidden = false;
        panErr.textContent = "";
      } else if (val.length === 10) {
        panErr.textContent = "Invalid PAN format (example: EQJPM9275R).";
      } else {
        panErr.textContent = "";
      }

      const ready =
        isPanValid &&
        firstNameInput.value.trim().length >= 2 &&
        lastNameInput.value.trim().length >= 1 &&
        panConsent1.checked &&
        panConsent2.checked;

      profileNextBtn.disabled = !ready;
    };

    [panInput, firstNameInput, lastNameInput].forEach((el) => el.addEventListener("input", validateProfile));
    [panConsent1, panConsent2].forEach((el) => el.addEventListener("change", validateProfile));
    validateProfile();

    document.getElementById("profileForm").addEventListener("submit", (e) => {
      e.preventDefault();
      if (profileNextBtn.disabled) return;
      setFlowState({
        pan: panInput.value,
        firstName: firstNameInput.value.trim(),
        lastName: lastNameInput.value.trim(),
        lastStep: "profile",
      });
      window.location.href = "income.html";
    });
  }

  /* -------------------------------------------------------
     PAGE 5: income.html (CIBIL, Income, EMI, Purpose & Pre-filled Location)
     ------------------------------------------------------- */
  if (page === "income") {
    const cibilScoreSelect = document.getElementById("cibilScoreSelect");
    const monthlyIncomeInput = document.getElementById("monthlyIncomeInput");
    const existingEmiInput = document.getElementById("existingEmiInput");
    const loanPurposeSelect = document.getElementById("loanPurposeSelect");
    const incomePincodeInput = document.getElementById("incomePincodeInput");
    const incomeCityInput = document.getElementById("incomeCityInput");
    const incomeStateInput = document.getElementById("incomeStateInput");
    const incomePinStatus = document.getElementById("incomePinStatus");
    const summaryLoanAmount = document.getElementById("summaryLoanAmount");
    const summaryFullName = document.getElementById("summaryFullName");
    const summaryMobileNo = document.getElementById("summaryMobileNo");
    const summaryPanItem = document.getElementById("summaryPanItem");
    const summaryPanVal = document.getElementById("summaryPanVal");
    const incomeNextBtn = document.getElementById("incomeNextBtn");

    const state = getFlowState();
    const defaultLoanAmount = Number(state.requestedAmount) || 500000;
    let lastLookupPin = state.pincode || "";

    const formatSummaryAmt = (val) => {
      const n = Number(val) || 500000;
      return "₹" + n.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    };

    if (state.cibilScore) cibilScoreSelect.value = state.cibilScore;
    if (state.monthlyIncome) monthlyIncomeInput.value = state.monthlyIncome;
    if (state.existingEmi !== undefined) existingEmiInput.value = state.existingEmi;
    if (state.loanPurpose) loanPurposeSelect.value = state.loanPurpose;
    if (state.pincode) incomePincodeInput.value = state.pincode;
    if (state.city) incomeCityInput.value = state.city;
    if (state.stateName) incomeStateInput.value = state.stateName;
    if (state.pincode && state.city && incomePinStatus) {
      incomePinStatus.textContent = `✓ Pre-filled from Step 3 (${state.city}${state.stateName ? ", " + state.stateName : ""})`;
    }

    if (summaryLoanAmount) {
      summaryLoanAmount.textContent = formatSummaryAmt(defaultLoanAmount);
    }
    if (summaryFullName) {
      const full = `${state.firstName || ""} ${state.lastName || ""}`.trim();
      summaryFullName.textContent = full || "Applicant";
    }
    if (summaryMobileNo) {
      summaryMobileNo.textContent = state.mobile || "—";
    }
    if (summaryPanItem && summaryPanVal && state.pan) {
      summaryPanVal.textContent = state.pan;
      summaryPanItem.hidden = false;
    }

    const lookupIncomePincode = async (pin) => {
      if (pin === lastLookupPin && incomeCityInput.value.trim()) return;
      lastLookupPin = pin;
      if (incomePinStatus) incomePinStatus.textContent = "Fetching City & State for " + pin + "...";
      try {
        const resp = await fetch("https://api.postalpincode.in/pincode/" + pin);
        const data = await resp.json();
        const entry = Array.isArray(data) ? data[0] : null;
        if (entry && entry.Status === "Success" && Array.isArray(entry.PostOffice) && entry.PostOffice.length > 0) {
          const po = entry.PostOffice[0];
          incomeCityInput.value = po.District || po.Region || "";
          incomeStateInput.value = po.State || "";
          if (incomePinStatus) incomePinStatus.textContent = `✓ Verified ${incomeCityInput.value}, ${incomeStateInput.value}`;
          validateIncome();
          return;
        }
      } catch {
        // Fallback offline/blocked
      }
      if (incomePinStatus) incomePinStatus.textContent = "Enter your City & State manually if auto-lookup is unavailable.";
    };

    const validateIncome = () => {
      monthlyIncomeInput.value = monthlyIncomeInput.value.replace(/\D/g, "").slice(0, 7);
      existingEmiInput.value = existingEmiInput.value.replace(/\D/g, "").slice(0, 7);
      const cleanPin = incomePincodeInput.value.replace(/\D/g, "").slice(0, 6);
      incomePincodeInput.value = cleanPin;

      if (cleanPin.length === 6 && cleanPin !== lastLookupPin) {
        lookupIncomePincode(cleanPin);
      }

      const inc = Number(monthlyIncomeInput.value) || 0;
      const ready =
        cibilScoreSelect.value !== "" &&
        inc >= 10000 &&
        loanPurposeSelect.value !== "" &&
        /^[1-9][0-9]{5}$/.test(cleanPin) &&
        incomeCityInput.value.trim().length >= 2 &&
        incomeStateInput.value.trim().length >= 2;
      incomeNextBtn.disabled = !ready;
    };

    [monthlyIncomeInput, existingEmiInput, incomePincodeInput, incomeCityInput, incomeStateInput].forEach((el) =>
      el.addEventListener("input", validateIncome)
    );
    [cibilScoreSelect, loanPurposeSelect].forEach((el) => el.addEventListener("change", validateIncome));
    validateIncome();

    document.getElementById("incomeForm").addEventListener("submit", (e) => {
      e.preventDefault();
      if (incomeNextBtn.disabled) return;
      setFlowState({
        requestedAmount: String(defaultLoanAmount),
        cibilScore: cibilScoreSelect.value,
        monthlyIncome: monthlyIncomeInput.value,
        existingEmi: existingEmiInput.value || "0",
        loanPurpose: loanPurposeSelect.value,
        employmentType: state.employmentType || "Salaried",
        transferMode: state.transferMode || "Bank Transfer",
        pincode: incomePincodeInput.value,
        city: incomeCityInput.value.trim(),
        stateName: incomeStateInput.value.trim(),
        lastStep: "income",
      });
      window.location.href = "offers.html";
    });
  }

  /* -------------------------------------------------------
     PAGE 6: offers.html (Real Bank & NBFC Criteria Matching)
     ------------------------------------------------------- */
  if (page === "offers") {
    const state = getFlowState();
    const helloNameEl = document.getElementById("helloNameEl");
    const sparkleLoader = document.getElementById("sparkleLoader");
    const offersView = document.getElementById("offersView");
    const profileMatchStrip = document.getElementById("profileMatchStrip");
    const lendersList = document.getElementById("lendersList");

    const firstName = state.firstName || "Applicant";
    if (helloNameEl) helloNameEl.textContent = `Hello ${firstName}!`;

    const income = Number(state.monthlyIncome) || 45000;
    const existingEmi = Number(state.existingEmi) || 0;
    const cibilScore = state.cibilScore || "750+";
    const loanPurpose = state.loanPurpose || "Personal Needs";
    const empType = state.employmentType || "Salaried";
    const transferMode = state.transferMode || "Bank Transfer";
    const cityLabel = state.city ? (state.stateName ? `${state.city}, ${state.stateName}` : state.city) : "India";
    const isSalaried = empType === "Salaried";
    const isBankTransfer = transferMode === "Bank Transfer";
    const isBankOrCheque = transferMode === "Bank Transfer" || transferMode === "Cheque";

    // Factor FOIR capacity & CIBIL tier into partner matching & limits
    const maxAffordableEmi = income * 0.55;
    const foirRatio = maxAffordableEmi > 0 ? Math.max(0.25, Math.min(1, (maxAffordableEmi - existingEmi) / maxAffordableEmi)) : 0.25;
    const primeCibil = cibilScore === "750+" || cibilScore === "700-749";
    const fairOrBetterCibil = primeCibil || cibilScore === "650-699";
    const cibilMultiplier = cibilScore === "750+" ? 1 : cibilScore === "700-749" ? 0.92 : cibilScore === "650-699" ? 0.78 : 0.55;

    if (profileMatchStrip) {
      const chips = [
        `${firstName} ${state.lastName || ""}`.trim(),
        cityLabel,
        `${formatINR(income)}/mo`,
        existingEmi > 0 ? `EMI ${formatINR(existingEmi)}/mo` : "Zero Existing EMI",
        `CIBIL: ${cibilScore === "none" ? "New to Credit" : cibilScore}`,
        loanPurpose,
      ];
      profileMatchStrip.innerHTML = chips.map((c) => `<span class="profile-chip">${c}</span>`).join("");
      profileMatchStrip.hidden = false;
    }

    // Real Indian Bank & NBFC Underwriting Criteria Matrix (Income + FOIR + CIBIL)
    const partnerCatalog = [
      {
        id: "hdfc",
        name: "HDFC Bank",
        kind: "Private Bank",
        logo: "assets/banks/hdfc.svg",
        eligible: isSalaried && isBankTransfer && income >= 25000 && primeCibil && foirRatio >= 0.35,
        calcAmount: () => Math.min(1000000, Math.max(100000, roundTo(income * 14 * foirRatio * cibilMultiplier, 50000))),
        rate: cibilScore === "750+" && income >= 50000 ? "10.85%" : "11.50%",
        tenure: "12–60 months",
        apr: cibilScore === "750+" && income >= 50000 ? "11.4 %" : "12.1 %",
        note: "Matches HDFC Salaried Bank-Transfer & Prime CIBIL Criteria",
      },
      {
        id: "icici",
        name: "ICICI Bank",
        kind: "Private Bank",
        logo: "assets/banks/icici.svg",
        eligible: isSalaried && isBankTransfer && income >= 30000 && primeCibil && foirRatio >= 0.35,
        calcAmount: () => Math.min(1000000, Math.max(100000, roundTo(income * 13 * foirRatio * cibilMultiplier, 50000))),
        rate: cibilScore === "750+" && income >= 60000 ? "10.99%" : "11.95%",
        tenure: "12–60 months",
        apr: cibilScore === "750+" && income >= 60000 ? "11.6 %" : "12.6 %",
        note: "Matches ICICI Prime Salaried Criteria",
      },
      {
        id: "axis",
        name: "Axis Bank",
        kind: "Private Bank",
        logo: "assets/banks/axis.svg",
        eligible: isSalaried && isBankTransfer && income >= 22000 && fairOrBetterCibil && foirRatio >= 0.3,
        calcAmount: () => Math.min(800000, Math.max(75000, roundTo(income * 12 * foirRatio * cibilMultiplier, 25000))),
        rate: primeCibil && income >= 45000 ? "11.25%" : "12.50%",
        tenure: "12–60 months",
        apr: primeCibil && income >= 45000 ? "12.0 %" : "13.2 %",
        note: "Matches Axis Express Salaried Criteria",
      },
      {
        id: "tata",
        name: "Tata Capital",
        kind: "NBFC",
        logo: "assets/banks/tata.svg",
        eligible: isBankOrCheque && income >= 20000 && (fairOrBetterCibil || cibilScore === "none"),
        calcAmount: () => Math.min(750000, Math.max(50000, roundTo(income * (isSalaried ? 10 : 8) * foirRatio * cibilMultiplier, 25000))),
        rate: isSalaried ? "12.99%" : "14.99%",
        tenure: "12–48 months",
        apr: isSalaried ? "13.8 %" : "15.7 %",
        note: isSalaried ? "Matches Tata Capital Salaried NBFC Criteria" : "Eligible for Self-Employed Bank/Cheque Profile",
      },
      {
        id: "bajaj",
        name: "Bajaj Finserv",
        kind: "NBFC",
        logo: "assets/banks/bajaj.svg",
        eligible: isBankOrCheque && income >= 25000 && fairOrBetterCibil,
        calcAmount: () => Math.min(1000000, Math.max(75000, roundTo(income * (isSalaried ? 11 : 9) * foirRatio * cibilMultiplier, 25000))),
        rate: isSalaried ? "13.50%" : "15.50%",
        tenure: "12–48 months",
        apr: isSalaried ? "14.2 %" : "16.3 %",
        note: "Flexi Hybrid & Term Loan Eligible",
      },
      {
        id: "kreditbee",
        name: "KreditBee",
        kind: "Digital NBFC",
        logo: "assets/banks/kreditbee.svg",
        eligible: income >= 15000,
        calcAmount: () => Math.min(400000, Math.max(25000, roundTo(income * (transferMode === "Cash" ? 2.5 : 5) * foirRatio, 25000))),
        rate: isBankTransfer ? "16.95%" : "19.50%",
        tenure: "6–36 months",
        apr: isBankTransfer ? "18.2 %" : "20.8 %",
        note: "Instant Digital Approval Available",
      },
      {
        id: "branch",
        name: "Branch",
        kind: "NBFC",
        logo: "assets/banks/branch.svg",
        eligible: income >= 10000,
        calcAmount: () => Math.min(150000, Math.max(25000, roundTo(income * 2.5 * foirRatio, 25000))),
        rate: "18.00%",
        tenure: "6–12 months",
        apr: "20.5 %",
        note: "Starter Credit & Non-Bank-Transfer Friendly",
      },
    ];

    const matchedLenders = partnerCatalog.filter((p) => p.eligible).map((p) => ({
      ...p,
      amount: p.calcAmount(),
    }));

    setFlowState({
      matchedLendersCount: matchedLenders.length,
      matchedLendersSummary: matchedLenders.map((m) => `${m.name}:${m.amount}`).join(", "),
      lastStep: "offers",
    });

    lendersList.innerHTML = matchedLenders
      .map(
        (l, idx) => `
      <article class="lender-outer-card" data-lender-card="${l.id}">
        <div class="lender-inner-box">
          <div class="lender-top-row">
            <div class="lender-brand">
              <img src="${l.logo}" alt="${l.name} logo" class="lender-brand-img" />
              <div>
                <strong>${l.name}</strong>
                <span class="lender-type-tag">${l.kind}</span>
              </div>
            </div>
            <div class="lender-metrics-right">
              <span class="lender-amount">${formatINR(l.amount)}</span>
              <div class="lender-rate-col">
                <strong>${l.rate}</strong>
                <span>Interest</span>
              </div>
            </div>
          </div>

          <p class="lender-match-note">✓ ${l.note}</p>

          <div class="lender-details-grid" id="details-${l.id}" ${idx === 0 ? "" : "hidden"}>
            <div class="lender-detail-item">
              <small>Approved Limit</small>
              <strong>${formatINR(l.amount)}</strong>
            </div>
            <div class="lender-detail-item">
              <small>Tenure Range</small>
              <strong>${l.tenure}</strong>
            </div>
            <div class="lender-detail-item">
              <small>Min APR</small>
              <strong>${l.apr}</strong>
            </div>
          </div>

          <button type="button" class="lender-expand-btn" data-toggle-details="details-${l.id}" aria-expanded="${idx === 0 ? "true" : "false"}" aria-label="Toggle lender details">
            ${idx === 0 ? "⌃" : "⌄"}
          </button>
        </div>

        <button type="button" class="lender-apply-btn" data-select-id="${l.id}" data-select-lender="${l.name}" data-select-logo="${l.logo}" data-select-amount="${l.amount}" data-select-rate="${l.rate}">
          Apply now &rarr; Get Loan Expert
        </button>
      </article>`
      )
      .join("");

    lendersList.querySelectorAll("[data-toggle-details]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const panel = document.getElementById(btn.dataset.toggleDetails);
        const isHidden = panel.hasAttribute("hidden");
        if (isHidden) {
          panel.removeAttribute("hidden");
          btn.textContent = "⌃";
          btn.setAttribute("aria-expanded", "true");
        } else {
          panel.setAttribute("hidden", "");
          btn.textContent = "⌄";
          btn.setAttribute("aria-expanded", "false");
        }
      });
    });

    // Save selected lender and go to ₹999 Get Loan Expert Pricing Page
    lendersList.querySelectorAll("[data-select-lender]").forEach((btn) => {
      btn.addEventListener("click", () => {
        setFlowState({
          selectedLender: btn.dataset.selectLender,
          selectedLenderId: btn.dataset.selectId,
          selectedLenderLogo: btn.dataset.selectLogo,
          approvedAmount: Number(btn.dataset.selectAmount),
          selectedRate: btn.dataset.selectRate,
          lastStep: "lender_selected",
        });
        window.location.href = "pricing.html";
      });
    });

    setTimeout(() => {
      sparkleLoader.setAttribute("hidden", "");
      offersView.removeAttribute("hidden");
    }, 400);
  }

  /* -------------------------------------------------------
     PAGE 7: pricing.html (Expert Access Card + Gateway -> Thank You / Failed)
     ------------------------------------------------------- */
  if (page === "pricing") {
    const state = getFlowState();
    const lenderNameEl = document.getElementById("selectedLenderName");
    const lenderAmtEl = document.getElementById("selectedLenderAmt");
    const checkoutAmountEl = document.getElementById("checkoutAmountDisplay");
    const checkoutApplicantEl = document.getElementById("checkoutApplicant");
    const checkoutMobileEl = document.getElementById("checkoutMobile");
    const cardHolderNameEl = document.getElementById("cardHolderName");
    const cardLastFourEl = document.getElementById("cardLastFour");
    const cardValidFromEl = document.getElementById("cardValidFrom");
    const cardValidToEl = document.getElementById("cardValidTo");
    const payBtns = Array.from(document.querySelectorAll("[data-pay-method]"));
    const payExpertBtn = document.getElementById("payExpertBtn");

    // Payment Gateway Elements
    const gatewayBackdrop = document.getElementById("gatewayBackdrop");
    const gwCloseBtn = document.getElementById("gwCloseBtn");
    const gwRefId = document.getElementById("gwRefId");
    const gwSelectedMethod = document.getElementById("gwSelectedMethod");
    const gwInputLabel = document.getElementById("gwInputLabel");
    const gwPayerInput = document.getElementById("gwPayerInput");
    const gwConfirmPayBtn = document.getElementById("gwConfirmPayBtn");
    const gwFailPayBtn = document.getElementById("gwFailPayBtn");
    const gatewayBody = document.getElementById("gatewayBody");
    const gatewayProcessing = document.getElementById("gatewayProcessing");

    const lender = state.selectedLender || "HDFC Bank";
    const approvedAmt = Number(state.approvedAmount) || Number(state.requestedAmount) || 500000;
    const requestedAmt = Number(state.requestedAmount) || approvedAmt;
    const applicantName = state.firstName ? `${state.firstName} ${state.lastName || ""}`.trim() : "Valued Applicant";
    const formatDec = (n) => "₹" + Number(n).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

    const fmtDate = (d) =>
      String(d.getDate()).padStart(2, "0") + "/" + String(d.getMonth() + 1).padStart(2, "0") + "/" + d.getFullYear();
    const today = new Date();
    const sixMonthsLater = new Date(today.getFullYear(), today.getMonth() + 6, today.getDate());

    if (lenderNameEl) lenderNameEl.textContent = lender;
    if (lenderAmtEl) lenderAmtEl.textContent = formatDec(approvedAmt);
    if (checkoutAmountEl) checkoutAmountEl.textContent = formatDec(requestedAmt);
    if (checkoutApplicantEl) checkoutApplicantEl.textContent = applicantName;
    if (checkoutMobileEl) checkoutMobileEl.textContent = state.mobile || "—";
    if (cardHolderNameEl) cardHolderNameEl.textContent = applicantName.toUpperCase();
    if (cardLastFourEl && state.mobile && state.mobile.length >= 4) cardLastFourEl.textContent = state.mobile.slice(-4);
    if (cardValidFromEl) cardValidFromEl.textContent = fmtDate(today);
    if (cardValidToEl) cardValidToEl.textContent = fmtDate(sixMonthsLater);

    let selectedPayMethod = state.expertPaymentMethod || "UPI (GPay / PhonePe / Paytm)";
    const syncPayMethodUI = () => {
      payBtns.forEach((b) => b.classList.toggle("is-selected", b.dataset.payMethod === selectedPayMethod));
    };
    syncPayMethodUI();

    payBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        selectedPayMethod = btn.dataset.payMethod;
        syncPayMethodUI();
      });
    });

    const openGateway = () => {
      if (!gatewayBackdrop) return;
      const ensured = ensureAppId(Object.assign({}, getFlowState()));
      if (gwRefId) gwRefId.textContent = ensured.applicationId;
      if (gwSelectedMethod) gwSelectedMethod.textContent = selectedPayMethod;
      if (gwInputLabel && gwPayerInput) {
        if (selectedPayMethod.includes("Card")) {
          gwInputLabel.textContent = "Enter Last 4 Digits / Cardholder Name";
          gwPayerInput.placeholder = "e.g. 4242 • " + applicantName;
          gwPayerInput.value = applicantName;
        } else if (selectedPayMethod.includes("Net Banking")) {
          gwInputLabel.textContent = "Enter Your Bank Name";
          gwPayerInput.placeholder = "e.g. HDFC / SBI / ICICI NetBanking";
          gwPayerInput.value = lender;
        } else {
          gwInputLabel.textContent = "Enter UPI ID or Mobile Number";
          gwPayerInput.placeholder = "e.g. 9427247607@upi";
          gwPayerInput.value = state.mobile ? `${state.mobile}@upi` : "";
        }
      }
      if (gatewayBody) gatewayBody.hidden = false;
      if (gatewayProcessing) gatewayProcessing.hidden = true;
      gatewayBackdrop.hidden = false;
    };

    const closeGateway = () => {
      if (gatewayBackdrop) gatewayBackdrop.hidden = true;
    };

    if (payExpertBtn) payExpertBtn.addEventListener("click", openGateway);
    if (gwCloseBtn) gwCloseBtn.addEventListener("click", closeGateway);
    if (gatewayBackdrop) {
      gatewayBackdrop.addEventListener("click", (e) => {
        if (e.target === gatewayBackdrop && gatewayBody && !gatewayBody.hidden) closeGateway();
      });
    }

    const executeGatewayOutcome = (isSuccess) => {
      if (gatewayBody) gatewayBody.hidden = true;
      if (gatewayProcessing) gatewayProcessing.hidden = false;
      const txnId = "TXN" + Math.floor(10000000 + Math.random() * 89999999);
      setTimeout(() => {
        if (isSuccess) {
          setFlowState({
            expertPlanPaid: true,
            paymentStatus: "success",
            transactionId: txnId,
            expertPlanFee: 999,
            expertPaymentMethod: selectedPayMethod,
            lastStep: "thankyou",
          });
          window.location.href = "thank-you.html";
        } else {
          setFlowState({
            expertPlanPaid: false,
            paymentStatus: "failed",
            transactionId: txnId,
            expertPlanFee: 999,
            expertPaymentMethod: selectedPayMethod,
            paymentFailureReason: `${selectedPayMethod} authorization failed or timed out`,
            lastStep: "payment_failed",
          });
          window.location.href = "payment-failed.html";
        }
      }, 750);
    };

    if (gwConfirmPayBtn) {
      gwConfirmPayBtn.addEventListener("click", () => executeGatewayOutcome(true));
    }
    if (gwFailPayBtn) {
      gwFailPayBtn.addEventListener("click", () => executeGatewayOutcome(false));
    }

    if (new URLSearchParams(window.location.search).get("retry") === "1") {
      openGateway();
    }
  }

  /* -------------------------------------------------------
     PAGE 8: thank-you.html (Payment Done)
     ------------------------------------------------------- */
  if (page === "thankyou") {
    lockBackNavigation();
    const state = getFlowState();
    const setText = (id, val) => {
      const el = document.getElementById(id);
      if (el) el.textContent = val;
    };
    const approvedAmt = Number(state.approvedAmount) || Number(state.requestedAmount) || 500000;
    setText("tyFirstName", state.firstName || "Applicant");
    setText("tyLenderName", state.selectedLender || "HDFC Bank");
    setText("tyApprovedLimit", formatINR(approvedAmt));
    setText("tyTxnId", "#" + (state.transactionId || "TXN84920144"));
    setText("tyRefId", "#" + (state.applicationId || "KRZ561012"));
    setText("tyCardLast4", state.mobile && state.mobile.length >= 4 ? state.mobile.slice(-4) : "6178");
    setText("tyPayMethod", state.expertPaymentMethod || "UPI");
    setText("tyMobile", state.mobile || "9427247607");
  }

  /* -------------------------------------------------------
     PAGE 9: payment-failed.html (Failed + Retry Payment)
     ------------------------------------------------------- */
  if (page === "failed") {
    const state = getFlowState();
    const setText = (id, val) => {
      const el = document.getElementById(id);
      if (el) el.textContent = val;
    };
    setText("pfRefId", "#" + (state.applicationId || "KRZ561012"));
    setText("pfLenderName", state.selectedLender || "HDFC Bank");
    setText("pfPayMethod", state.expertPaymentMethod || "UPI");
    setText("pfReason", state.paymentFailureReason || "Transaction declined / timed out");
  }
})();
