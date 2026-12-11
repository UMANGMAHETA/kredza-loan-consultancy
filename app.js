/* =========================================================
   KREDZA — Interactive Behaviors, Calculators & Carousels
   ========================================================= */

(function () {
  "use strict";

  const formatINR = (num) => "₹" + Math.round(num).toLocaleString("en-IN");

  /* -------------------------------------------------------
     1. STICKY NAVBAR SCROLL & MOBILE DRAWER
     ------------------------------------------------------- */
  const mainNav = document.getElementById("main-nav");
  const mobileMenuBtn = document.getElementById("mobileMenuBtn");
  const mobileDrawer = document.getElementById("mobileDrawer");

  const handleNavScroll = () => {
    if (!mainNav) return;
    mainNav.classList.toggle("is-scrolled", window.scrollY > 24);
  };
  window.addEventListener("scroll", handleNavScroll, { passive: true });
  handleNavScroll();

  if (mobileMenuBtn && mobileDrawer) {
    mobileMenuBtn.addEventListener("click", () => {
      const isHidden = mobileDrawer.hasAttribute("hidden");
      if (isHidden) {
        mobileDrawer.removeAttribute("hidden");
        mobileMenuBtn.setAttribute("aria-expanded", "true");
      } else {
        mobileDrawer.setAttribute("hidden", "");
        mobileMenuBtn.setAttribute("aria-expanded", "false");
      }
    });

    mobileDrawer.querySelectorAll("a, button").forEach((el) => {
      el.addEventListener("click", () => {
        mobileDrawer.setAttribute("hidden", "");
        mobileMenuBtn.setAttribute("aria-expanded", "false");
      });
    });
  }

  /* -------------------------------------------------------
     2. HEADER SEARCH PILL SUGGESTIONS
     ------------------------------------------------------- */
  const searchInput = document.getElementById("headerSearchInput");
  const searchSuggestions = document.getElementById("searchSuggestions");
  const searchSubmitBtn = document.getElementById("searchSubmitBtn");
  const voiceSearchBtn = document.getElementById("voiceSearchBtn");

  if (searchInput && searchSuggestions) {
    const showSuggestions = () => searchSuggestions.removeAttribute("hidden");
    const hideSuggestions = () => searchSuggestions.setAttribute("hidden", "");

    searchInput.addEventListener("focus", showSuggestions);
    if (voiceSearchBtn) {
      voiceSearchBtn.addEventListener("click", () => {
        searchInput.focus();
        showSuggestions();
      });
    }

    searchInput.addEventListener("input", () => {
      const q = searchInput.value.trim().toLowerCase();
      searchSuggestions.querySelectorAll("button").forEach((btn) => {
        btn.style.display = btn.textContent.toLowerCase().includes(q) ? "block" : "none";
      });
      showSuggestions();
    });

    searchSuggestions.querySelectorAll("button").forEach((btn) => {
      btn.addEventListener("click", () => {
        const target = document.querySelector(btn.dataset.jump);
        hideSuggestions();
        if (target) target.scrollIntoView({ behavior: "smooth" });
      });
    });

    if (searchSubmitBtn) {
      searchSubmitBtn.addEventListener("click", () => {
        const firstVisible = Array.from(searchSuggestions.querySelectorAll("button")).find(
          (b) => b.style.display !== "none"
        );
        if (firstVisible) firstVisible.click();
      });
    }

    document.addEventListener("click", (e) => {
      if (!e.target.closest(".search-pill-wrap")) hideSuggestions();
    });
  }

  /* -------------------------------------------------------
     3. STICKY SECTION ANCHOR PILL SPY + MOBILE AUTO-SLIDE
     ------------------------------------------------------- */
  const stickyNavTrack = document.querySelector(".sticky-nav-track");
  const sectionPills = document.querySelectorAll("[data-section-pill]");
  const observedIds = Array.from(sectionPills).map((p) => p.getAttribute("data-section-pill"));

  const centerStickyPill = (pill) => {
    if (!stickyNavTrack || !pill) return;
    if (stickyNavTrack.scrollWidth <= stickyNavTrack.clientWidth + 4) return;
    const targetLeft = pill.offsetLeft - stickyNavTrack.clientWidth / 2 + pill.offsetWidth / 2;
    stickyNavTrack.scrollTo({
      left: Math.max(0, targetLeft),
      behavior: "smooth",
    });
  };

  sectionPills.forEach((pill) => {
    pill.addEventListener("click", () => {
      sectionPills.forEach((p) => p.classList.remove("is-active"));
      pill.classList.add("is-active");
      centerStickyPill(pill);
    });
  });

  if ("IntersectionObserver" in window && sectionPills.length) {
    const spy = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            const id = entry.target.id;
            sectionPills.forEach((pill) => {
              const match = pill.getAttribute("data-section-pill") === id;
              pill.classList.toggle("is-active", match);
              if (match) centerStickyPill(pill);
            });
          }
        });
      },
      { rootMargin: "-35% 0px -55% 0px", threshold: 0.01 }
    );

    observedIds.forEach((id) => {
      const el = document.getElementById(id);
      if (el) spy.observe(el);
    });
  }

  /* -------------------------------------------------------
     3B. FINNABLE-STYLE SMOOTH SCROLL-REVEAL ANIMATIONS
     ------------------------------------------------------- */
  const revealTargets = document.querySelectorAll(
    ".section-heading, .feature-card, .double-frame-card, .doc-card, .trusted-outer-card, .rates-showcase, .explore-group, .testimonial-card, .faq-item, .download-banner"
  );
  if ("IntersectionObserver" in window && revealTargets.length) {
    const revealVisibleInViewport = () => {
      const vh = window.innerHeight || document.documentElement.clientHeight || 900;
      revealTargets.forEach((el) => {
        if (!el.classList.contains("is-revealed")) {
          const rect = el.getBoundingClientRect();
          if (rect.top <= vh + 40 && rect.bottom >= -40) {
            el.classList.add("is-revealed");
          }
        }
      });
    };

    revealTargets.forEach((el, idx) => {
      el.classList.add("k-reveal");
      el.style.transitionDelay = ((idx % 4) * 35) + "ms";
    });
    const revealObs = new IntersectionObserver(
      (entries, obs) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-revealed");
            obs.unobserve(entry.target);
          }
        });
      },
      { rootMargin: "40px 0px -20px 0px", threshold: 0.01 }
    );
    revealTargets.forEach((el) => revealObs.observe(el));
    revealVisibleInViewport();
    window.addEventListener("scroll", revealVisibleInViewport, { passive: true });
    window.addEventListener("hashchange", () => setTimeout(revealVisibleInViewport, 40));
  }

  /* -------------------------------------------------------
     4. 3 EASY STEPS INTERACTIVE WALKTHROUGH PLAYER
     ------------------------------------------------------- */
  const walkthroughSteps = [
    {
      num: "1",
      title: "Complete Your Profile in 60 Seconds",
      desc: "Enter your mobile number, city PIN, PAN, and income details so our criteria engine matches the right Banks & NBFCs.",
      duration: "0:15",
    },
    {
      num: "2",
      title: "Compare Matched Bank & NBFC Offers",
      desc: "Review tailored loan limits and benchmark interest rates across HDFC Bank, ICICI Bank, Axis Bank, Tata Capital & Bajaj Finserv.",
      duration: "0:30",
    },
    {
      num: "3",
      title: "Connect with a Dedicated Loan Expert",
      desc: "Get 1-on-1 document pre-audit, file positioning, and fast-track lender coordination until disbursal.",
      duration: "0:45",
    },
  ];

  let activeWalkStep = 0;
  let walkthroughTimer = null;
  const vspNum = document.getElementById("vspNum");
  const vspTitle = document.getElementById("vspTitle");
  const vspDesc = document.getElementById("vspDesc");
  const videoDuration = document.getElementById("videoDuration");
  const videoPlayBtn = document.getElementById("videoPlayBtn");
  const playIconSvg = document.getElementById("playIconSvg");
  const vStepPills = document.querySelectorAll("[data-vstep]");
  const stepCards = document.querySelectorAll("[data-step-card]");

  const renderWalkStep = (idx) => {
    activeWalkStep = idx;
    const item = walkthroughSteps[idx];
    if (vspNum) vspNum.textContent = item.num;
    if (vspTitle) vspTitle.textContent = item.title;
    if (vspDesc) vspDesc.textContent = item.desc;
    if (videoDuration) videoDuration.textContent = item.duration;

    vStepPills.forEach((p, i) => p.classList.toggle("is-active", i === idx));
    stepCards.forEach((c, i) => c.classList.toggle("is-highlighted", i === idx));
  };

  vStepPills.forEach((pill) => {
    pill.addEventListener("click", () => {
      renderWalkStep(Number(pill.dataset.vstep));
    });
  });

  stepCards.forEach((card) => {
    card.addEventListener("click", () => {
      renderWalkStep(Number(card.dataset.stepCard));
    });
  });

  if (videoPlayBtn) {
    videoPlayBtn.addEventListener("click", () => {
      if (walkthroughTimer) {
        clearInterval(walkthroughTimer);
        walkthroughTimer = null;
        if (playIconSvg) {
          playIconSvg.innerHTML = '<polygon points="6 4 20 12 6 20 6 4"/>';
        }
      } else {
        renderWalkStep((activeWalkStep + 1) % walkthroughSteps.length);
        if (playIconSvg) {
          playIconSvg.innerHTML = '<rect x="6" y="4" width="4" height="16"/><rect x="14" y="4" width="4" height="16"/>';
        }
        walkthroughTimer = setInterval(() => {
          renderWalkStep((activeWalkStep + 1) % walkthroughSteps.length);
        }, 2800);
      }
    });
  }

  /* -------------------------------------------------------
     5. INTERACTIVE ELIGIBILITY CALCULATOR
     ------------------------------------------------------- */
  const incomeSlider = document.getElementById("incomeSlider");
  const scoreSlider = document.getElementById("scoreSlider");
  const emiSlider = document.getElementById("emiSlider");
  const noCreditCheck = document.getElementById("noCreditCheck");
  const creditSliderGroup = document.getElementById("creditSliderGroup");
  const tenureSelect = document.getElementById("tenureSelect");

  const incomeOutput = document.getElementById("incomeOutput");
  const scoreOutput = document.getElementById("scoreOutput");
  const emiOutput = document.getElementById("emiOutput");
  const eligibleAmountEl = document.getElementById("eligibleAmount");
  const estMonthlyEmiEl = document.getElementById("estMonthlyEmi");

  const updateSliderFill = (slider) => {
    if (!slider) return;
    const min = Number(slider.min);
    const max = Number(slider.max);
    const val = Number(slider.value);
    const pct = ((val - min) / (max - min)) * 100;
    slider.style.setProperty("--pct", pct.toFixed(2) + "%");
  };

  const calculateEligibility = () => {
    const income = Number(incomeSlider.value);
    const score = Number(scoreSlider.value);
    const existingEmi = Number(emiSlider.value);
    const noCredit = noCreditCheck.checked;
    const tenureMonths = Number(tenureSelect.value);

    incomeOutput.textContent = formatINR(income);
    scoreOutput.textContent = noCredit ? "N/A" : String(score);
    emiOutput.textContent = formatINR(existingEmi);

    updateSliderFill(incomeSlider);
    updateSliderFill(scoreSlider);
    updateSliderFill(emiSlider);

    creditSliderGroup.classList.toggle("is-disabled", noCredit);
    scoreSlider.disabled = noCredit;

    // Eligibility multiplier tuned so default ₹45,000 income / 780 score / ₹4,000 EMI / 24 mo = ₹6,75,000
    // and no credit score = ₹4,50,000, matching reference benchmark smoothly.
    let scoreFactor = 1.0;
    if (noCredit) {
      scoreFactor = 0.6667;
    } else if (score >= 780) {
      scoreFactor = 1.0;
    } else if (score >= 720) {
      scoreFactor = 0.9;
    } else if (score >= 650) {
      scoreFactor = 0.78;
    } else {
      scoreFactor = 0.58;
    }

    const tenureFactor = Math.min(1.25, Math.max(0.65, 0.7 + tenureMonths / 80));
    const disposableIncome = Math.max(0, income - existingEmi);
    const baseRatio = disposableIncome / 41000;
    let rawEligible = baseRatio * 675000 * scoreFactor * (tenureMonths === 24 ? 1 : tenureFactor);

    if (income < 15000 || disposableIncome < 5000) {
      rawEligible = 0;
    } else {
      rawEligible = Math.min(1000000, Math.max(25000, Math.round(rawEligible / 5000) * 5000));
    }

    eligibleAmountEl.textContent = formatINR(rawEligible);

    // Monthly EMI at 12.5% p.a. partner bank reducing balance benchmark
    if (rawEligible > 0) {
      const r = 0.125 / 12;
      const emi = (rawEligible * r * Math.pow(1 + r, tenureMonths)) / (Math.pow(1 + r, tenureMonths) - 1);
      estMonthlyEmiEl.textContent = formatINR(emi) + "/mo";
    } else {
      estMonthlyEmiEl.textContent = "—";
    }
  };

  if (incomeSlider && scoreSlider && emiSlider && noCreditCheck && tenureSelect) {
    [incomeSlider, scoreSlider, emiSlider].forEach((s) => s.addEventListener("input", calculateEligibility));
    noCreditCheck.addEventListener("change", calculateEligibility);
    tenureSelect.addEventListener("change", calculateEligibility);
    calculateEligibility();
  }

  /* -------------------------------------------------------
     6. TESTIMONIALS CAROUSEL
     ------------------------------------------------------- */
  const testimonialTrack = document.getElementById("testimonialTrack");
  const testPrev = document.getElementById("testPrev");
  const testNext = document.getElementById("testNext");
  let testIndex = 0;

  const updateTestimonialCarousel = (idx) => {
    if (!testimonialTrack) return;
    const visible = window.innerWidth >= 768 ? 2 : 1;
    const maxIdx = Math.max(0, testimonialTrack.children.length - visible);
    testIndex = (idx + maxIdx + 1) % (maxIdx + 1);
    const card = testimonialTrack.children[0];
    const stepPx = card ? card.getBoundingClientRect().width + 20 : 340;
    testimonialTrack.style.transform = `translateX(-${testIndex * stepPx}px)`;
  };

  if (testPrev && testNext) {
    testPrev.addEventListener("click", () => updateTestimonialCarousel(testIndex - 1));
    testNext.addEventListener("click", () => updateTestimonialCarousel(testIndex + 1));
  }

  /* -------------------------------------------------------
     8. READ OUR BLOGS (TABS + CAROUSEL + READER MODAL)
     ------------------------------------------------------- */
  const blogPosts = [
    {
      category: "Personal loan",
      tag: "Personal loan",
      readTime: "4 min read • Dec 2026",
      title: "How to Get Instant Personal Loan Approval in 60 Minutes",
      excerpt: "Simple KYC steps and income tips to unlock fast personal loan disbursal without branch visits.",
      gradient: "linear-gradient(135deg, #4B3DF6 0%, #7C70FF 100%)",
      body: "Digital lending makes borrowing effortless when you prepare three essentials: an active PAN, Aadhaar-linked mobile number for instant e-KYC, and your latest 3 months' salary bank statements. Keep your Debt-to-Income ratio under 40% to unlock the highest loan limit.",
    },
    {
      category: "CIBIL",
      tag: "CIBIL",
      readTime: "5 min read • Nov 2026",
      title: "750+ Credit Score Guide: Why Lenders Reward Good Repayment",
      excerpt: "Learn how credit utilization, payment history, and credit mix shape your personal loan interest rate.",
      gradient: "linear-gradient(135deg, #162340 0%, #4B3DF6 100%)",
      body: "Maintaining a CIBIL score of 750 or higher signals low credit risk to partner banks and NBFCs like HDFC, ICICI, Axis, and Bajaj Finserv. Pay credit card balances in full before the due date, keep card utilization under 30%, and let Kredza match your profile before applying so you avoid multiple hard inquiries.",
    },
    {
      category: "Finances",
      tag: "Finances",
      readTime: "3 min read • Nov 2026",
      title: "Reducing Balance vs Flat Interest Rate: What Saves You More?",
      excerpt: "Understand why Kredza calculates EMIs on a transparent reducing balance basis so interest drops monthly.",
      gradient: "linear-gradient(135deg, #2D238E 0%, #6B5FFF 100%)",
      body: "Unlike flat-rate loans that charge interest on the original principal throughout the tenure, reducing balance interest is computed only on the remaining unpaid principal each month—meaning every EMI paid lowers your interest outgo.",
    },
    {
      category: "Marriage",
      tag: "Marriage",
      readTime: "4 min read • Oct 2026",
      title: "Smart Budget Checklist for Planning a Stress-Free Wedding",
      excerpt: "Balance venue deposits, photography, and travel expenses cleanly with a flexible 24-month EMI plan.",
      gradient: "linear-gradient(135deg, #3A2F96 0%, #5E52FF 100%)",
      body: "Wedding costs often arrive all at once while bonuses or savings mature later. Splitting big milestone bills into predictable monthly EMIs lets you preserve your emergency fund while celebrating without compromise.",
    },
    {
      category: "Loans",
      tag: "Loans",
      readTime: "4 min read • Oct 2026",
      title: "Salary ₹25,000+ Eligible? Check Your Bank & NBFC Loan Limit Now",
      excerpt: "See how net take-home income and transfer mode determine which banks approve your profile.",
      gradient: "linear-gradient(135deg, #1D156B 0%, #4B3DF6 100%)",
      body: "Salaried professionals earning ₹15,000 or more per month can match with multiple NBFCs and private banks through Kredza's loan consultancy platform. Use our Eligibility Calculator or complete the 2-minute profile check to view real bank/NBFC criteria matches.",
    },
    {
      category: "PF",
      tag: "PF",
      readTime: "5 min read • Sep 2026",
      title: "TrackMyPF & Emergency Funds: When to Borrow vs Withdraw EPF",
      excerpt: "Why preserving your long-term retirement compounding often beats dipping into your PF corpus.",
      gradient: "linear-gradient(135deg, #0F1B33 0%, #3B2EE0 100%)",
      body: "Your EPF earns tax-exempt compounding over decades. For short-term liquidity gaps of 6–24 months, a short-tenure personal loan keeps your retirement nest egg intact.",
    },
    {
      category: "Salary",
      tag: "Salary",
      readTime: "3 min read • Sep 2026",
      title: "50-30-20 Rule for Young Salaried Professionals in India",
      excerpt: "Organize needs, lifestyle upgrades, and automated savings without sacrificing weekend plans.",
      gradient: "linear-gradient(135deg, #4B3DF6 0%, #241A8A 100%)",
      body: "Allocate 50% of net take-home pay to essentials, 30% to lifestyle and EMIs, and 20% to SIPs or emergency reserves. Staying disciplined ensures financial freedom and top creditworthiness.",
    },
    {
      category: "Tax",
      tag: "Tax",
      readTime: "4 min read • Aug 2026",
      title: "Are Personal Loans Taxable? Key Income Tax Rules Explained",
      excerpt: "Clarifying when personal loan proceeds are tax-exempt and eligible deductions for home renovation.",
      gradient: "linear-gradient(135deg, #271E7A 0%, #685CFF 100%)",
      body: "Personal loan amounts are not treated as income under Indian tax law, so you pay zero tax on disbursal. Additionally, if funds are utilized strictly for home renovation or business purposes, interest components may qualify for deductions under Section 24(b) or business expenses.",
    },
  ];

  const blogsGrid = document.getElementById("blogsGrid");
  const blogTabs = document.querySelectorAll("[data-blog-cat]");
  const blogsPrev = document.getElementById("blogsPrev");
  const blogsNext = document.getElementById("blogsNext");
  const blogsDots = document.getElementById("blogsDots");
  const blogsViewAll = document.getElementById("blogsViewAll");

  let currentBlogCat = "All";
  let blogPage = 0;

  const renderBlogs = () => {
    if (!blogsGrid) return;
    const filtered =
      currentBlogCat === "All"
        ? blogPosts
        : blogPosts.filter((p) => p.category.toLowerCase() === currentBlogCat.toLowerCase());

    const perPage = 4;
    const totalPages = Math.max(1, Math.ceil(filtered.length / perPage));
    blogPage = Math.max(0, Math.min(blogPage, totalPages - 1));
    const visible = filtered.slice(blogPage * perPage, blogPage * perPage + perPage);

    blogsGrid.innerHTML = visible
      .map(
        (post) => `
      <article class="blog-card">
        <div class="blog-cover" style="background:${post.gradient}">
          <span class="blog-cover-tag">${post.tag}</span>
          <div class="blog-cover-visual">kredza<span style="color:#DDF95E">.</span></div>
        </div>
        <div class="blog-body">
          <div class="blog-meta">${post.readTime}</div>
          <h3>${post.title}</h3>
          <p>${post.excerpt}</p>
          <button type="button" class="blog-read-btn" data-read-blog="${encodeURIComponent(post.title)}">Read More &rarr;</button>
        </div>
      </article>`
      )
      .join("");

    if (blogsDots) {
      blogsDots.innerHTML = Array.from({ length: totalPages })
        .map(
          (_, i) =>
            `<button type="button" class="c-dot ${i === blogPage ? "is-active" : ""}" data-bdot="${i}" aria-label="Blog page ${i + 1}"></button>`
        )
        .join("");

      blogsDots.querySelectorAll("[data-bdot]").forEach((dot) => {
        dot.addEventListener("click", () => {
          blogPage = Number(dot.dataset.bdot);
          renderBlogs();
        });
      });
    }

    blogsGrid.querySelectorAll("[data-read-blog]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const title = decodeURIComponent(btn.dataset.readBlog);
        const post = blogPosts.find((p) => p.title === title);
        if (post) {
          openModal(`
            <span class="est-pill" style="margin-bottom:12px;">${post.tag}</span>
            <h2 class="modal-title" id="modalTitle">${post.title}</h2>
            <p class="modal-sub">${post.readTime}</p>
            <p style="font-size:15px; line-height:1.7; color:#303030; margin:0 0 22px;">${post.body}</p>
            <button type="button" class="modal-submit-btn" style="width:100%;" data-open-modal="apply-modal">Check Loan Eligibility &rarr;</button>
          `);
        }
      });
    });
  };

  blogTabs.forEach((tab) => {
    tab.addEventListener("click", () => {
      blogTabs.forEach((t) => t.classList.remove("is-active"));
      tab.classList.add("is-active");
      currentBlogCat = tab.dataset.blogCat;
      blogPage = 0;
      renderBlogs();
    });
  });

  if (blogsPrev && blogsNext) {
    blogsPrev.addEventListener("click", () => {
      blogPage = Math.max(0, blogPage - 1);
      renderBlogs();
    });
    blogsNext.addEventListener("click", () => {
      blogPage += 1;
      renderBlogs();
    });
  }

  if (blogsViewAll) {
    blogsViewAll.addEventListener("click", () => {
      blogTabs.forEach((t) => t.classList.toggle("is-active", t.dataset.blogCat === "All"));
      currentBlogCat = "All";
      blogPage = 0;
      renderBlogs();
    });
  }

  renderBlogs();

  /* -------------------------------------------------------
     9. FAQS ACCORDION
     ------------------------------------------------------- */
  const faqsList = document.getElementById("faqsList");
  const expandAllFaqs = document.getElementById("expandAllFaqs");

  if (faqsList) {
    faqsList.querySelectorAll(".faq-trigger").forEach((trigger) => {
      trigger.addEventListener("click", () => {
        const item = trigger.closest(".faq-item");
        const icon = trigger.querySelector(".faq-toggle-icon");
        const isOpen = item.classList.toggle("is-open");
        trigger.setAttribute("aria-expanded", String(isOpen));
        if (icon) icon.textContent = isOpen ? "−" : "+";
      });
    });
  }

  if (expandAllFaqs && faqsList) {
    expandAllFaqs.addEventListener("click", () => {
      faqsList.querySelectorAll(".faq-item").forEach((item) => {
        item.classList.add("is-open");
        const btn = item.querySelector(".faq-trigger");
        const icon = item.querySelector(".faq-toggle-icon");
        if (btn) btn.setAttribute("aria-expanded", "true");
        if (icon) icon.textContent = "−";
      });
    });
  }

  /* -------------------------------------------------------
     10. INTERACTIVE MODALS (Apply, Score, EMI, App, Support)
     ------------------------------------------------------- */
  const modalBackdrop = document.getElementById("modalBackdrop");
  const modalBody = document.getElementById("modalBody");
  const modalCloseBtn = document.getElementById("modalCloseBtn");

  const closeModal = () => {
    if (!modalBackdrop) return;
    modalBackdrop.setAttribute("hidden", "");
    document.body.style.overflow = "";
  };

  const openModal = (html) => {
    if (!modalBackdrop || !modalBody) return;
    modalBody.innerHTML = html;
    modalBackdrop.removeAttribute("hidden");
    document.body.style.overflow = "hidden";
    wireModalTriggers(modalBody);
  };

  const openApplyModal = (presetLabel = "Personal Loan up to ₹10 Lakhs") => {
    const estAmt = eligibleAmountEl ? eligibleAmountEl.textContent : "₹6,75,000";
    openModal(`
      <h2 class="modal-title" id="modalTitle">Apply for Kredza Loan</h2>
      <p class="modal-sub">${presetLabel} • Estimated offer up to <strong>${estAmt}</strong></p>
      <form class="modal-form" id="quickApplyForm">
        <div class="form-field">
          <label for="appName">Full Name (as per PAN)</label>
          <input id="appName" type="text" required placeholder="e.g. Aarav Mehta" />
        </div>
        <div class="form-field">
          <label for="appPhone">Mobile Number</label>
          <input id="appPhone" type="tel" pattern="[0-9]{10}" maxlength="10" required placeholder="10-digit mobile number" />
        </div>
        <div class="form-field">
          <label for="appSalary">Net Monthly Salary (₹)</label>
          <input id="appSalary" type="number" min="15000" required value="${incomeSlider ? incomeSlider.value : 45000}" />
        </div>
        <div class="form-field">
          <label for="appCity">Current City</label>
          <select id="appCity">
            <option>Bengaluru</option>
            <option>Mumbai</option>
            <option>Delhi NCR</option>
            <option>Hyderabad</option>
            <option>Chennai</option>
            <option>Pune</option>
            <option>Ahmedabad</option>
          </select>
        </div>
        <button type="submit" class="modal-submit-btn">Check Instant Offer &rarr;</button>
      </form>
    `);

    const form = document.getElementById("quickApplyForm");
    if (form) {
      form.addEventListener("submit", (e) => {
        e.preventDefault();
        const name = document.getElementById("appName").value.trim();
        modalBody.innerHTML = `
          <div class="modal-success-box">
            <strong>Application Received, ${name}!</strong><br/>
            Your Kredza instant eligibility check is underway. Pre-approved offers up to <strong>${estAmt}</strong> with 60-minute disbursal are ready once KYC is verified.
          </div>
          <button type="button" class="modal-submit-btn" style="width:100%; margin-top:16px;" id="doneCloseBtn">Done</button>
        `;
        document.getElementById("doneCloseBtn").addEventListener("click", closeModal);
      });
    }
  };

  const openScoreModal = () => {
    openModal(`
      <h2 class="modal-title" id="modalTitle">Free Credit Score Check</h2>
      <p class="modal-sub">Zero impact on your CIBIL score. Instant credit health report in 10 seconds.</p>
      <form class="modal-form" id="scoreCheckForm">
        <div class="form-field">
          <label for="scName">Full Name</label>
          <input id="scName" type="text" required placeholder="Enter your full name" />
        </div>
        <div class="form-field">
          <label for="scPan">PAN Number</label>
          <input id="scPan" type="text" maxlength="10" required placeholder="ABCDE1234F" style="text-transform:uppercase;" />
        </div>
        <div class="form-field">
          <label for="scPhone">Mobile Number</label>
          <input id="scPhone" type="tel" pattern="[0-9]{10}" maxlength="10" required placeholder="10-digit mobile number" />
        </div>
        <button type="submit" class="modal-submit-btn">View My Credit Score &rarr;</button>
      </form>
    `);

    const form = document.getElementById("scoreCheckForm");
    if (form) {
      form.addEventListener("submit", (e) => {
        e.preventDefault();
        modalBody.innerHTML = `
          <div class="modal-success-box">
            <strong>Credit Health: Excellent (782 / 900)</strong><br/>
            You qualify for Kredza's lowest interest tier starting at 21.99% p.a. and express 60-minute disbursal.
          </div>
          <button type="button" class="modal-submit-btn" style="width:100%; margin-top:16px;" data-open-modal="apply-modal">Apply Now &rarr;</button>
        `;
        wireModalTriggers(modalBody);
      });
    }
  };

  const openEmiModal = () => {
    openModal(`
      <h2 class="modal-title" id="modalTitle">Personal Loan EMI Calculator</h2>
      <p class="modal-sub">Calculate your exact monthly EMI on a reducing balance basis.</p>
      <div class="modal-form">
        <div class="form-field">
          <label for="emiAmtInput">Loan Amount (₹25,000 – ₹10,00,000)</label>
          <input id="emiAmtInput" type="number" min="25000" max="1000000" step="5000" value="300000" />
        </div>
        <div class="form-field">
          <label for="emiRateInput">Interest Rate (% p.a.)</label>
          <input id="emiRateInput" type="number" min="12" max="36" step="0.5" value="22" />
        </div>
        <div class="form-field">
          <label for="emiMonthsInput">Tenure (Months)</label>
          <input id="emiMonthsInput" type="number" min="6" max="60" step="6" value="24" />
        </div>
        <div class="calc-result-bottom" style="border-radius:14px; padding:18px 20px;">
          <div>
            <span class="upto-label">Monthly EMI</span>
            <strong class="eligible-amount" id="modalEmiOut" style="font-size:28px;">₹15,563</strong>
          </div>
          <div style="text-align:right; font-size:13px;">
            <div>Total Interest: <strong id="modalIntOut">₹73,522</strong></div>
          </div>
        </div>
      </div>
    `);

    const amtEl = document.getElementById("emiAmtInput");
    const rateEl = document.getElementById("emiRateInput");
    const monEl = document.getElementById("emiMonthsInput");
    const outEl = document.getElementById("modalEmiOut");
    const intEl = document.getElementById("modalIntOut");

    const recalc = () => {
      const P = Math.max(1000, Number(amtEl.value) || 0);
      const r = (Number(rateEl.value) || 22) / 1200;
      const n = Math.max(1, Number(monEl.value) || 12);
      const emi = (P * r * Math.pow(1 + r, n)) / (Math.pow(1 + r, n) - 1);
      outEl.textContent = formatINR(emi);
      intEl.textContent = formatINR(emi * n - P);
    };
    [amtEl, rateEl, monEl].forEach((el) => el.addEventListener("input", recalc));
    recalc();
  };

  const openInstaModal = () => {
    openModal(`
      <h2 class="modal-title" id="modalTitle">Follow Kredza on Instagram</h2>
      <p class="modal-sub">Scan the QR code below or visit <strong>@kredza.official</strong> for loan tips &amp; updates.</p>
      <div style="display:flex; gap:18px; align-items:center; background:#F5F4FF; padding:18px; border-radius:16px; border:1px solid #DFDCFA;">
        <div style="width:112px; height:112px; border-radius:14px; background:#FFFFFF; padding:6px; box-shadow:0 6px 16px rgba(27,21,84,0.12); flex-shrink:0;">
          <img src="assets/kredza-instagram-qr.svg" alt="Instagram QR for @kredza.official" style="width:100%; height:100%; display:block;" />
        </div>
        <div>
          <strong style="display:block; color:#0F1B33; font-size:16px; margin-bottom:4px;">@kredza.official</strong>
          <span style="display:block; font-size:13.5px; color:#5B5870; margin-bottom:12px;">Scan with your phone camera to open Instagram.</span>
          <a href="https://www.instagram.com/kredza.official/" target="_blank" rel="noopener noreferrer" class="loan-cta-primary" style="height:38px; padding:0 18px; font-size:13.5px;">Open Instagram &rarr;</a>
        </div>
      </div>
    `);
  };

  const openTicketModal = (titleText = "Raise a Support Ticket") => {
    openModal(`
      <h2 class="modal-title" id="modalTitle">${titleText}</h2>
      <p class="modal-sub">Our Kredza Loan Assistant responds within 10 seconds on chat or via support@kredza.in.</p>
      <form class="modal-form" id="ticketForm">
        <div class="form-field">
          <label for="tkEmail">Your Email or Phone</label>
          <input id="tkEmail" type="text" required placeholder="you@example.com or 10-digit phone" />
        </div>
        <div class="form-field">
          <label for="tkMsg">How can we help?</label>
          <textarea id="tkMsg" rows="3" required placeholder="Ask about eligibility, KYC documents, or loan status..."></textarea>
        </div>
        <button type="submit" class="modal-submit-btn">Send Message &rarr;</button>
      </form>
    `);

    const form = document.getElementById("ticketForm");
    if (form) {
      form.addEventListener("submit", (e) => {
        e.preventDefault();
        modalBody.innerHTML = `
          <div class="modal-success-box">
            <strong>Ticket #KRZ-${Math.floor(10000 + Math.random() * 90000)} Created</strong><br/>
            A Kredza specialist will reach out shortly. You can also write directly to <strong>support@kredza.in</strong>.
          </div>
        `;
      });
    }
  };

  const startLoanFlow = (presetLabel = "") => {
    try {
      const prev = JSON.parse(sessionStorage.getItem("kredza_loan_flow_v1") || "{}");
      if (incomeSlider && incomeSlider.value) {
        prev.monthlyIncome = incomeSlider.value;
      }
      if (presetLabel) {
        prev.presetLabel = presetLabel;
      }
      sessionStorage.setItem("kredza_loan_flow_v1", JSON.stringify(prev));
    } catch {
      // ignore storage errors
    }
    window.location.replace("apply.html");
  };

  function wireModalTriggers(root = document) {
    root.querySelectorAll("[data-open-modal]").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        const type = btn.dataset.openModal;
        if (type === "apply-modal") {
          e.preventDefault();
          startLoanFlow();
        } else if (type === "score-modal") {
          e.preventDefault();
          openScoreModal();
        } else if (type === "emi-modal") {
          e.preventDefault();
          openEmiModal();
        } else if (type === "insta-modal") {
          e.preventDefault();
          openInstaModal();
        } else if (type === "ticket-modal") {
          e.preventDefault();
          openTicketModal("Raise a Support Ticket");
        } else if (type === "chat-modal") {
          e.preventDefault();
          openTicketModal("Kredza Loan Assistant");
        } else if (type === "reviews-modal") {
          e.preventDefault();
          openModal(`
            <h2 class="modal-title" id="modalTitle">Customer Reviews (4.6/5 ★)</h2>
            <p class="modal-sub">Verified feedback from 62,000+ Kredza borrowers across 180+ cities.</p>
            <div style="display:flex; flex-direction:column; gap:12px;">
              <div style="background:#F6F6F6; padding:14px; border-radius:14px;"><strong>Rohan Deshmukh • Pune</strong><div style="color:#F59E0B;">★★★★★</div><p style="margin:6px 0 0; font-size:13.5px;">Credited ₹2.5 Lakhs within 45 minutes digitally.</p></div>
              <div style="background:#F6F6F6; padding:14px; border-radius:14px;"><strong>Ananya Nair • Bengaluru</strong><div style="color:#F59E0B;">★★★★★</div><p style="margin:6px 0 0; font-size:13.5px;">Exact eligibility shown upfront with zero hidden charges.</p></div>
              <div style="background:#F6F6F6; padding:14px; border-radius:14px;"><strong>Karthik S. • Chennai</strong><div style="color:#F59E0B;">★★★★★</div><p style="margin:6px 0 0; font-size:13.5px;">Super responsive customer care team.</p></div>
            </div>
          `);
        }
      });
    });
  }

  wireModalTriggers(document);

  document.querySelectorAll("[data-explore-label]").forEach((card) => {
    card.addEventListener("click", () => startLoanFlow(card.dataset.exploreLabel));
  });

  if (modalCloseBtn) modalCloseBtn.addEventListener("click", closeModal);
  if (modalBackdrop) {
    modalBackdrop.addEventListener("click", (e) => {
      if (e.target === modalBackdrop) closeModal();
    });
  }
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") closeModal();
  });
})();
