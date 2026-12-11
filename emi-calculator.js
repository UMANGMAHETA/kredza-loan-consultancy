/* =========================================================
   KREDZA — EMI Calculator, Amortization Logic & Exact PDF Generator
   Generates multi-page Kredza Loan Planning Report matching reference PDF
   ========================================================= */
(function () {
  "use strict";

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

  // Inputs
  const custNameInput = document.getElementById("custNameInput");
  const custMobileInput = document.getElementById("custMobileInput");
  const custEmailInput = document.getElementById("custEmailInput");
  const custCityInput = document.getElementById("custCityInput");
  const loanProductSelect = document.getElementById("loanProductSelect");
  const firstEmiMonthInput = document.getElementById("firstEmiMonthInput");

  const principalRange = document.getElementById("emiPrincipalRange");
  const principalInput = document.getElementById("emiPrincipalInput");
  const rateRange = document.getElementById("emiRateRange");
  const rateInput = document.getElementById("emiRateInput");
  const tenureRange = document.getElementById("emiTenureRange");
  const tenureInput = document.getElementById("emiTenureInput");

  // Outputs
  const resMonthlyEmi = document.getElementById("resMonthlyEmi");
  const resTotalPayable = document.getElementById("resTotalPayable");
  const resPrincipal = document.getElementById("resPrincipal");
  const resInterest = document.getElementById("resInterest");
  const resTenure = document.getElementById("resTenure");
  const splitPrincipalBar = document.getElementById("splitPrincipalBar");
  const legendPrincipalPct = document.getElementById("legendPrincipalPct");
  const legendInterestPct = document.getElementById("legendInterestPct");
  const formulaBreakdownText = document.getElementById("formulaBreakdownText");
  const downloadPdfBtn = document.getElementById("downloadPdfBtn");
  const pdfStatusMsg = document.getElementById("pdfStatusMsg");

  // Preload actual transparent white+lime PNG logo for PDF navy header
  let kredzaLogoDataUrl = null;
  let kredzaLogoRatio = 3.57;
  (() => {
    const img = new Image();
    img.onload = () => {
      try {
        const w = img.naturalWidth || 1024;
        const h = img.naturalHeight || 287;
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0);
        kredzaLogoDataUrl = canvas.toDataURL("image/png");
        kredzaLogoRatio = w / h;
      } catch {
        // Fallback vector mark remains active if canvas export fails
      }
    };
    img.src = "assets/kredza-logo-dark.png";
  })();

  // Pre-fill customer details from flow storage & URL query (?product=...)
  try {
    const saved = JSON.parse(sessionStorage.getItem("kredza_loan_flow_v1") || localStorage.getItem("kredza_loan_flow_v1") || "{}");
    const full = `${saved.firstName || ""} ${saved.lastName || ""}`.trim();
    if (full && custNameInput) custNameInput.value = full;
    if (saved.mobile && custMobileInput) custMobileInput.value = saved.mobile;
    if (saved.city && custCityInput) custCityInput.value = saved.city;
  } catch {
    // ignore storage limits
  }

  const params = new URLSearchParams(window.location.search);
  const queryProduct = params.get("product");
  if (queryProduct && loanProductSelect) {
    const matchOpt = Array.from(loanProductSelect.options).find(
      (o) => o.value.toLowerCase() === queryProduct.toLowerCase()
    );
    if (matchOpt) {
      loanProductSelect.value = matchOpt.value;
      if (matchOpt.value === "Personal Loan") {
        principalInput.value = "500000";
        principalRange.value = "500000";
        rateInput.value = "11.50";
        rateRange.value = "11.50";
        tenureInput.value = "36";
        tenureRange.value = "36";
      }
    }
  }

  const fmtIN = (n) => Math.round(n).toLocaleString("en-IN");
  const MONTH_SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sept", "Oct", "Nov", "Dec"];
  const MONTH_LONG = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

  const parseStartMonth = () => {
    const raw = (firstEmiMonthInput && firstEmiMonthInput.value) || "2027-01";
    const [yStr, mStr] = raw.split("-");
    const year = parseInt(yStr, 10) || 2027;
    const monthIdx = Math.max(0, Math.min(11, (parseInt(mStr, 10) || 1) - 1));
    return { year, monthIdx };
  };

  let lastCalc = null;

  const computeSchedule = () => {
    const P = Math.max(1000, Number(principalInput.value) || 2500000);
    const annualRate = Math.max(0.1, Number(rateInput.value) || 8.5);
    const n = Math.max(1, Math.min(480, Math.round(Number(tenureInput.value) || 240)));
    const r = annualRate / 12 / 100;

    const factor = Math.pow(1 + r, n);
    const exactEmi = (P * r * factor) / (factor - 1);
    const roundedEmi = Math.round(exactEmi);
    const totalPayableExact = exactEmi * n;
    const totalPayable = Math.round(totalPayableExact);
    const totalInterest = Math.max(0, totalPayable - P);

    const { year: startYear, monthIdx: startMonth } = parseStartMonth();
    const rows = [];
    let balance = P;
    for (let i = 0; i < n; i++) {
      const mTotal = startMonth + i;
      const y = startYear + Math.floor(mTotal / 12);
      const m = mTotal % 12;
      const dueLabel = `${MONTH_SHORT[m]} ${y}`;

      const opening = Math.round(balance);
      const interestPortion = balance * r;
      let principalPortion = exactEmi - interestPortion;
      let emiDisplay = exactEmi;
      if (i === n - 1 || principalPortion > balance) {
        principalPortion = balance;
        emiDisplay = principalPortion + interestPortion;
      }
      balance = Math.max(0, balance - principalPortion);

      rows.push({
        num: i + 1,
        dueMonth: dueLabel,
        opening: fmtIN(opening),
        emi: fmtIN(roundedEmi),
        principal: fmtIN(principalPortion),
        interest: fmtIN(interestPortion),
        closing: fmtIN(balance),
      });
    }

    lastCalc = {
      P,
      annualRate,
      n,
      r,
      roundedEmi,
      totalPayable,
      totalInterest,
      firstMonthFull: `${MONTH_LONG[startMonth]} ${startYear}`,
      rows,
    };

    renderUI();
  };

  const renderUI = () => {
    const c = lastCalc;
    if (!c) return;

    resMonthlyEmi.textContent = "INR " + fmtIN(c.roundedEmi);
    resTotalPayable.textContent = "INR " + fmtIN(c.totalPayable);
    resPrincipal.textContent = "INR " + fmtIN(c.P);
    resInterest.textContent = "INR " + fmtIN(c.totalInterest);
    resTenure.textContent = `${c.n} months`;

    const pPct = ((c.P / c.totalPayable) * 100).toFixed(1);
    const iPct = (100 - parseFloat(pPct)).toFixed(1);
    splitPrincipalBar.style.width = `${Math.max(4, Math.min(96, parseFloat(pPct)))}%`;
    legendPrincipalPct.textContent = `Principal: ${pPct}%`;
    legendInterestPct.textContent = `Interest: ${iPct}%`;

    const yrsLabel = (c.n / 12).toFixed(c.n % 12 === 0 ? 0 : 1);
    formulaBreakdownText.innerHTML = `
      P = loan principal (INR ${fmtIN(c.P)}) | r = monthly interest rate | n = ${c.n} monthly instalments<br />
      Monthly rate (r) = ${c.annualRate.toFixed(2)}% / 12 / 100 = <strong>${c.r.toFixed(7)}</strong><br />
      Annual interest rate: <strong>${c.annualRate.toFixed(2)}%</strong> | Tenure: <strong>${yrsLabel} years (${c.n} months)</strong>
    `;
  };

  // Update slider filled track (--pct CSS var) and preset button active state
  const syncSliderVisual = (rangeEl, chipsAttr) => {
    if (!rangeEl) return;
    const min = parseFloat(rangeEl.min) || 0;
    const max = parseFloat(rangeEl.max) || 100;
    const raw = parseFloat(rangeEl.value);
    const val = Number.isNaN(raw) ? min : raw;
    const pct = max > min ? Math.max(0, Math.min(100, ((val - min) / (max - min)) * 100)) : 0;
    rangeEl.style.setProperty("--pct", `${pct.toFixed(2)}%`);
    if (chipsAttr) {
      document.querySelectorAll(`[${chipsAttr}]`).forEach((btn) => {
        const chipVal = parseFloat(btn.getAttribute(chipsAttr));
        btn.classList.toggle("is-active", !Number.isNaN(chipVal) && Math.abs(chipVal - val) < 0.001);
      });
    }
  };

  // Sync sliders & numeric inputs + preset buttons
  const bindPair = (rangeEl, numEl, chipsAttr, isFloat = false) => {
    syncSliderVisual(rangeEl, chipsAttr);
    rangeEl.addEventListener("input", () => {
      numEl.value = isFloat ? Number(rangeEl.value).toFixed(2) : rangeEl.value;
      syncSliderVisual(rangeEl, chipsAttr);
      computeSchedule();
    });
    numEl.addEventListener("input", () => {
      if (numEl.value === "") return;
      const min = parseFloat(rangeEl.min) || 0;
      const max = parseFloat(rangeEl.max) || 100;
      const v = parseFloat(numEl.value);
      if (!Number.isNaN(v)) {
        rangeEl.value = String(Math.max(min, Math.min(max, v)));
      }
      syncSliderVisual(rangeEl, chipsAttr);
      computeSchedule();
    });
    document.querySelectorAll(`[${chipsAttr}]`).forEach((btn) => {
      btn.addEventListener("click", () => {
        const val = btn.getAttribute(chipsAttr);
        numEl.value = val;
        rangeEl.value = val;
        syncSliderVisual(rangeEl, chipsAttr);
        computeSchedule();
      });
    });
  };

  bindPair(principalRange, principalInput, "data-set-principal");
  bindPair(rateRange, rateInput, "data-set-rate", true);
  bindPair(tenureRange, tenureInput, "data-set-tenure");

  if (firstEmiMonthInput) firstEmiMonthInput.addEventListener("change", computeSchedule);
  if (loanProductSelect) loanProductSelect.addEventListener("change", computeSchedule);

  computeSchedule();

  /* -------------------------------------------------------
     EXACT KREDZA MULTI-PAGE PDF REPORT GENERATOR (jsPDF)
     Matches reference 9-page layout & colors 1:1
     ------------------------------------------------------- */
  const drawPdfHeader = (doc, pageWidth) => {
    // Deep Navy Header Band (#0F1B33 -> RGB 10, 23, 62)
    doc.setFillColor(10, 23, 62);
    doc.rect(0, 0, pageWidth, 26, "F");

    if (kredzaLogoDataUrl) {
      const logoH = 11.4;
      const logoW = logoH * kredzaLogoRatio;
      doc.addImage(kredzaLogoDataUrl, "PNG", 14, 7.3, logoW, logoH);
    } else {
      // Vector fallback if logo image wasn't loaded
      doc.setFillColor(221, 249, 94);
      doc.roundedRect(14, 7, 11, 11, 2.2, 2.2, "F");
      doc.setFillColor(75, 61, 246);
      doc.rect(16.2, 9.4, 1.8, 6.2, "F");
      doc.setDrawColor(75, 61, 246);
      doc.setLineWidth(1.5);
      doc.line(18.0, 14.3, 22.8, 9.8);
      doc.setTextColor(255, 255, 255);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(17);
      doc.text("kredza", 27.5, 14.8);
    }

    // Right report subtitle
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.2);
    doc.setTextColor(200, 210, 235);
    doc.text("LOAN PLANNING REPORT", pageWidth - 14, 11.2, { align: "right" });
    doc.text("PREPARED WITH KREDZA", pageWidth - 14, 16.5, { align: "right" });
  };

  const drawPdfFooter = (doc, pageWidth, pageHeight, pageNum, totalPages) => {
    doc.setDrawColor(218, 224, 240);
    doc.setLineWidth(0.3);
    doc.line(14, pageHeight - 15, pageWidth - 14, pageHeight - 15);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(92, 100, 122);
    doc.textWithLink("KREDZA  |  WWW.KREDZA.IN", 14, pageHeight - 9.5, { url: "https://www.kredza.in" });
    doc.text(`PAGE ${pageNum} / ${totalPages}`, pageWidth - 14, pageHeight - 9.5, { align: "right" });
  };

  if (downloadPdfBtn) {
    downloadPdfBtn.addEventListener("click", () => {
      if (!window.jspdf || !window.jspdf.jsPDF) {
        pdfStatusMsg.textContent = "PDF library is still loading. Please retry in a moment.";
        pdfStatusMsg.classList.add("is-error");
        return;
      }

      pdfStatusMsg.textContent = "Generating your Kredza EMI & Repayment Report PDF...";
      pdfStatusMsg.classList.remove("is-error");

      const { jsPDF } = window.jspdf;
      const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
      const pw = doc.internal.pageSize.getWidth();
      const ph = doc.internal.pageSize.getHeight();
      const c = lastCalc;

      const custName = (custNameInput && custNameInput.value.trim()) || "Valued Customer";
      const custMobileRaw = (custMobileInput && custMobileInput.value.trim()) || "9427247607";
      const custMobile = custMobileRaw.startsWith("+") ? custMobileRaw : `+91 ${custMobileRaw}`;
      const custEmail = (custEmailInput && custEmailInput.value.trim()) || "customer@kredza.in";
      const custCity = (custCityInput && custCityInput.value.trim()) || "India";
      const loanProduct = (loanProductSelect && loanProductSelect.value) || "Home Loan";

      // ---------- PAGE 1: Executive Summary & Formula ----------
      drawPdfHeader(doc, pw);

      doc.setTextColor(15, 27, 51);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(19);
      doc.text("Your EMI & repayment report", 14, 41);

      doc.setFontSize(9.5);
      doc.setTextColor(95, 104, 125);
      doc.text("A personalised estimate based on the information provided.", 14, 47.5);

      // Soft Lavender Customer Banner Box
      doc.setFillColor(240, 243, 252);
      doc.rect(14, 54, pw - 28, 22, "F");

      doc.setFontSize(8);
      doc.setFont("helvetica", "bold");
      doc.setTextColor(96, 110, 148);
      doc.text("CUSTOMER", 20, 61.5);
      doc.text("MOBILE", 112, 61.5);

      doc.setFont("helvetica", "normal");
      doc.setFontSize(11.5);
      doc.setTextColor(15, 27, 51);
      doc.text(custName, 20, 68.8);
      doc.text(custMobile, 112, 68.8);

      // Contact & Loan Details Section
      doc.setFont("helvetica", "bold");
      doc.setFontSize(8.5);
      doc.setTextColor(80, 96, 138);
      doc.text("CONTACT & LOAN DETAILS", 14, 90);
      doc.setDrawColor(218, 224, 240);
      doc.line(14, 92.5, pw - 14, 92.5);

      doc.setFontSize(8);
      doc.setTextColor(110, 120, 145);
      doc.text("EMAIL", 14, 100);
      doc.text("CITY", 112, 100);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(10.5);
      doc.setTextColor(15, 27, 51);
      doc.text(custEmail, 14, 106.5);
      doc.text(custCity, 112, 106.5);

      doc.setFont("helvetica", "bold");
      doc.setFontSize(8);
      doc.setTextColor(110, 120, 145);
      doc.text("LOAN PRODUCT", 14, 116.5);
      doc.text("FIRST EMI MONTH", 112, 116.5);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(10.5);
      doc.setTextColor(15, 27, 51);
      doc.text(loanProduct, 14, 123);
      doc.text(c.firstMonthFull, 112, 123);

      // Estimated Repayment Summary
      doc.setFont("helvetica", "bold");
      doc.setFontSize(8.5);
      doc.setTextColor(80, 96, 138);
      doc.text("ESTIMATED REPAYMENT SUMMARY", 14, 138);
      doc.line(14, 140.5, pw - 14, 140.5);

      // Deep Navy Highlighted Summary Box
      doc.setFillColor(10, 23, 62);
      doc.rect(14, 146, pw - 28, 28, "F");

      doc.setFontSize(8);
      doc.setTextColor(190, 202, 230);
      doc.text("MONTHLY EMI", 20, 154);
      doc.text("TOTAL AMOUNT PAYABLE", 122, 154);

      doc.setFont("helvetica", "bold");
      doc.setFontSize(20);
      doc.setTextColor(255, 255, 255);
      doc.text("INR " + fmtIN(c.roundedEmi), 20, 165);

      doc.setFontSize(13.5);
      doc.text("INR " + fmtIN(c.totalPayable), 122, 164.5);

      // Trio Breakdown Metrics
      doc.setFont("helvetica", "bold");
      doc.setFontSize(8);
      doc.setTextColor(110, 120, 145);
      doc.text("LOAN PRINCIPAL", 14, 184);
      doc.text("TOTAL INTEREST", 76, 184);
      doc.text("TENURE", 142, 184);

      doc.setFont("helvetica", "normal");
      doc.setFontSize(11);
      doc.setTextColor(15, 27, 51);
      doc.text("INR " + fmtIN(c.P), 14, 190.8);
      doc.text("INR " + fmtIN(c.totalInterest), 76, 190.8);
      doc.text(`${c.n} months`, 142, 190.8);

      // How This Estimate Was Calculated
      doc.setFont("helvetica", "bold");
      doc.setFontSize(8.5);
      doc.setTextColor(80, 96, 138);
      doc.text("HOW THIS ESTIMATE WAS CALCULATED", 14, 206);
      doc.line(14, 208.5, pw - 14, 208.5);

      doc.setFont("helvetica", "bold");
      doc.setFontSize(9.5);
      doc.setTextColor(15, 27, 51);
      doc.text("EMI = P x r x (1+r)^n / ((1+r)^n - 1)", 14, 217);

      doc.setFont("helvetica", "normal");
      doc.setFontSize(8.5);
      doc.setTextColor(92, 100, 122);
      doc.text("P = loan principal  |  r = monthly interest rate  |  n = number of monthly instalments", 14, 224.5);
      doc.text(`Monthly rate = annual interest rate / 12 / 100 = ${c.r.toFixed(7)}`, 14, 232);
      const yrsText = (c.n / 12).toFixed(c.n % 12 === 0 ? 0 : 1);
      doc.text(`Annual interest rate: ${c.annualRate.toFixed(2)}%  |  Tenure: ${yrsText} years (${c.n} months)`, 14, 239.5);

      // Bottom Lavender CTA Bar linking to kredza.in
      doc.setFillColor(238, 241, 252);
      doc.rect(14, 250, pw - 28, 15, "F");
      doc.setFont("helvetica", "bold");
      doc.setFontSize(9.5);
      doc.setTextColor(67, 52, 235);
      doc.textWithLink("Explore your options at www.kredza.in - Visit Kredza", 20, 259.2, {
        url: "https://www.kredza.in",
      });

      // ---------- PAGES 2+: Month-Wise Repayment Schedule ----------
      doc.addPage();

      doc.setFont("helvetica", "normal");
      doc.setFontSize(17);
      doc.setTextColor(15, 27, 51);
      doc.text("Month-wise repayment schedule", 14, 38);

      doc.setFontSize(9);
      doc.setTextColor(92, 100, 122);
      doc.text(
        `Loan: INR ${fmtIN(c.P)}  |  Rate: ${c.annualRate.toFixed(2)}% p.a.  |  EMI: INR ${fmtIN(c.roundedEmi)}`,
        14,
        44.5
      );

      doc.autoTable({
        startY: 50,
        margin: { top: 50, left: 14, right: 14, bottom: 26 },
        head: [["#", "DUE MONTH", "OPENING", "EMI", "PRINCIPAL", "INTEREST", "CLOSING"]],
        body: c.rows.map((row) => [
          row.num,
          row.dueMonth,
          row.opening,
          row.emi,
          row.principal,
          row.interest,
          row.closing,
        ]),
        theme: "striped",
        styles: {
          font: "helvetica",
          fontSize: 7.5,
          cellPadding: { top: 1.55, right: 2.4, bottom: 1.55, left: 2.4 },
          textColor: [25, 34, 58],
          halign: "right",
        },
        headStyles: {
          fillColor: [10, 23, 62],
          textColor: [255, 255, 255],
          fontStyle: "bold",
          fontSize: 7.5,
          cellPadding: { top: 2.4, right: 2.4, bottom: 2.4, left: 2.4 },
        },
        columnStyles: {
          0: { halign: "left", cellWidth: 11 },
          1: { halign: "left", cellWidth: 24 },
        },
        alternateRowStyles: {
          fillColor: [244, 246, 252],
        },
        didDrawPage: (data) => {
          drawPdfHeader(doc, pw);
          if (data.pageNumber > 1) {
            doc.setFont("helvetica", "normal");
            doc.setFontSize(17);
            doc.setTextColor(15, 27, 51);
            doc.text("Month-wise repayment schedule", 14, 38);

            doc.setFontSize(9);
            doc.setTextColor(92, 100, 122);
            doc.text(
              `Loan: INR ${fmtIN(c.P)}  |  Rate: ${c.annualRate.toFixed(2)}% p.a.  |  EMI: INR ${fmtIN(c.roundedEmi)}`,
              14,
              44.5
            );
          }
        },
      });

      const finalY = doc.lastAutoTable ? doc.lastAutoTable.finalY + 8 : 65;
      const footnoteY = finalY > ph - 21 ? ph - 20 : finalY;
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8);
      doc.setTextColor(92, 100, 122);
      doc.text("Figures are rounded to the nearest rupee. Final instalment may vary slightly due to rounding.", 14, footnoteY);

      const totalPages = doc.internal.getNumberOfPages();
      for (let p = 1; p <= totalPages; p++) {
        doc.setPage(p);
        drawPdfFooter(doc, pw, ph, p, totalPages);
      }

      const safeName = custName.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "kredza";
      doc.save(`Kredza-EMI-Report-${safeName}.pdf`);
      pdfStatusMsg.textContent = `✓ Downloaded Kredza-EMI-Report-${safeName}.pdf (${totalPages} pages)`;
    });
  }
})();
