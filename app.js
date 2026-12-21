/**
 * İTÜ Wrapped 2026 — Interactive 9:16 Story Controller & PNG Exporter
 */

(() => {
  const STORY_DURATION = 6500;
  const profiles = window.ITU_WRAPPED_PROFILES || [];
  if (!profiles.length) return;

  // DOM references
  const storyFrame = document.getElementById("storyFrame");
  const progressBar = document.getElementById("progressBar");
  const slides = Array.from(document.querySelectorAll(".slide"));
  const profileSelect = document.getElementById("profileSelect");
  const toggleAutoplayBtn = document.getElementById("toggleAutoplayBtn");
  const autoplayIcon = document.getElementById("autoplayIcon");
  const autoplayLabel = document.getElementById("autoplayLabel");
  const pauseBtn = document.getElementById("pauseBtn");
  const pauseIcon = document.getElementById("pauseIcon");
  const restartBtn = document.getElementById("restartBtn");
  const prevSlideBtn = document.getElementById("prevSlideBtn");
  const nextSlideBtn = document.getElementById("nextSlideBtn");
  const slideCounter = document.getElementById("slideCounter");
  const downloadPngBtn = document.getElementById("downloadPngBtn");
  const copySummaryBtn = document.getElementById("copySummaryBtn");
  const actionToast = document.getElementById("actionToast");
  const nextProfileBtn = document.getElementById("nextProfileBtn");
  const replayBtn = document.getElementById("replayBtn");

  // State
  let currentProfileIdx = 0;
  let currentSlide = 0;
  let autoplay = true;
  let isPaused = false;
  let slideTimer = null;
  let slideStartedAt = 0;
  let remainingMs = STORY_DURATION;

  // Initialize profile selector
  function initProfiles() {
    profileSelect.innerHTML = "";
    profiles.forEach((p, idx) => {
      const opt = document.createElement("option");
      opt.value = String(idx);
      opt.textContent = p.label;
      profileSelect.appendChild(opt);
    });
  }

  // Build top story progress bar segments
  function initProgressBar() {
    progressBar.innerHTML = "";
    slides.forEach((_, idx) => {
      const seg = document.createElement("div");
      seg.className = "progress-segment";
      seg.dataset.idx = String(idx);
      const fill = document.createElement("div");
      fill.className = "progress-fill";
      seg.appendChild(fill);
      progressBar.appendChild(seg);
    });
  }

  // Animate numeric counters smoothly
  function animateNumber(el, target, duration = 700, suffix = "") {
    const startVal = 0;
    const startTime = performance.now();
    function tick(now) {
      const progress = Math.min((now - startTime) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      const val = Math.round(startVal + (target - startVal) * eased);
      el.textContent = `${val}${suffix}`;
      if (progress < 1) requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  }

  // Populate DOM with active profile data
  function renderProfile(profile) {
    // Header meta
    document.getElementById("storyUsername").textContent = profile.student.handle.replace("@", "");
    document.getElementById("storySubmeta").textContent = `${profile.student.name} • ${profile.student.year}`;

    // Slide 0: Intro
    document.getElementById("introName").textContent = profile.student.name;
    document.getElementById("introDept").textContent = profile.student.department;

    // Slide 1: Campus
    document.getElementById("campusSwipes").textContent = String(profile.campus.totalSwipes);
    document.getElementById("campusGate").textContent = profile.campus.favoriteGate;
    document.getElementById("campusDays").textContent = `${profile.campus.activeDays} GÜN`;
    document.getElementById("campusEarliest").textContent = profile.campus.earliestEntry;
    document.getElementById("campusEarliestNote").textContent = profile.campus.earliestNote;
    document.getElementById("campusLatest").textContent = profile.campus.latestExit;
    document.getElementById("campusLatestNote").textContent = profile.campus.latestNote;
    document.getElementById("campusPeak").textContent = profile.campus.peakHour;

    const hourBars = document.getElementById("campusHourBars");
    hourBars.innerHTML = "";
    const maxHourVal = Math.max(...profile.campus.hourlyDistribution.map((d) => d.value));
    profile.campus.hourlyDistribution.forEach((d) => {
      const col = document.createElement("div");
      col.className = "hour-bar-col" + (d.value === maxHourVal ? " peak" : "");
      const bar = document.createElement("div");
      bar.className = "hour-bar-fill";
      bar.style.height = "4px";
      bar.dataset.targetHeight = `${Math.max(12, Math.round((d.value / maxHourVal) * 46))}px`;
      const lbl = document.createElement("span");
      lbl.className = "hour-bar-lbl";
      lbl.textContent = d.hour;
      col.appendChild(bar);
      col.appendChild(lbl);
      hourBars.appendChild(col);
    });

    // Slide 2: Library
    document.getElementById("libDays").textContent = String(profile.library.daysVisited);
    document.getElementById("libSwipes").textContent = String(profile.library.totalSwipes);
    document.getElementById("libRatioTag").textContent = `Günde ortalama ${profile.library.avgSwipesPerDay} turnike`;
    document.getElementById("libRoastHeadline").textContent = profile.library.roastHeadline;
    document.getElementById("libRoastSubtext").textContent = profile.library.roastSubtext;
    document.getElementById("libLongest").textContent = profile.library.longestSession;
    document.getElementById("libBreakRatio").textContent = profile.library.breakRatio;

    // Slide 3: Dining
    document.getElementById("diningTotal").textContent = String(profile.dining.totalMeals);
    document.getElementById("diningQueue").textContent = `~${profile.dining.queueHours} saat sırada bekledin`;
    document.getElementById("diningShift").textContent = `Favori vardiya: ${profile.dining.favoriteShift}`;

    const diningList = document.getElementById("diningList");
    diningList.innerHTML = "";
    profile.dining.topMenus.forEach((item, idx) => {
      const li = document.createElement("li");
      li.className = "ranked-item" + (idx === 0 ? " rank-first" : "");
      li.style.setProperty("--item-delay", `${0.22 + idx * 0.08}s`);

      const num = document.createElement("span");
      num.className = "ranked-num";
      num.textContent = String(item.rank);

      const name = document.createElement("span");
      name.className = "ranked-name";
      name.textContent = item.name;

      li.appendChild(num);
      li.appendChild(name);

      if (item.badge) {
        const badge = document.createElement("span");
        badge.className = "fav-badge";
        badge.textContent = item.badge;
        li.appendChild(badge);
      }

      diningList.appendChild(li);
    });

    // Slide 4: Ninova
    document.getElementById("ninovaLabel").textContent = profile.ninova.lateNightLabel;
    document.getElementById("ninovaAvgTime").textContent = profile.ninova.avgSubmitTime;
    document.getElementById("ninovaPercent").textContent = `%${profile.ninova.lastFiveMinPercent}`;
    document.getElementById("ninovaClosest").textContent = profile.ninova.closestCall;
    document.getElementById("ninovaCourse").textContent = profile.ninova.closestCallCourse;
    document.getElementById("ninovaNote").textContent = profile.ninova.closestCallNote;

    // Slide 5: Academics
    document.getElementById("acadGpa").textContent = profile.academics.gpa;
    document.getElementById("acadCourses").textContent = String(profile.academics.totalCourses);
    document.getElementById("acadCredits").textContent = String(profile.academics.totalCredits);
    document.getElementById("acadBell").textContent = String(profile.academics.bellCurvePrayers);
    document.getElementById("acadBestCourse").textContent = profile.academics.bestCourse;
    document.getElementById("acadBestGrade").textContent = profile.academics.bestGrade;
    document.getElementById("acadToughCourse").textContent = profile.academics.toughestCourse;
    document.getElementById("acadToughGrade").textContent = profile.academics.toughestGrade;
    document.getElementById("acadVerdict").textContent = profile.academics.verdict;

    // Slide 6: Summary Card
    document.getElementById("sumEyebrow").textContent = profile.summaryCard.eyebrow;
    document.getElementById("sumStudent").textContent = `${profile.student.name} • ${profile.student.department}`;
    document.getElementById("sumHeadline").textContent = profile.summaryCard.headline;
    document.getElementById("sumCampus").textContent = `${profile.campus.totalSwipes} Kart`;
    document.getElementById("sumLib").textContent = `${profile.library.daysVisited}G / ${profile.library.totalSwipes}K`;
    document.getElementById("sumDining").textContent = `${profile.dining.totalMeals} Öğün`;
    document.getElementById("sumNinovaGpa").textContent = `${profile.ninova.avgSubmitTime} • ${profile.academics.gpa}`;
    document.getElementById("sumLeftLabel").textContent = profile.summaryCard.statLeftLabel;
    document.getElementById("sumLeftVal").textContent = profile.summaryCard.statLeftValue;
    document.getElementById("sumRightLabel").textContent = profile.summaryCard.statRightLabel;
    document.getElementById("sumRightVal").textContent = profile.summaryCard.statRightValue;
    document.getElementById("sumPill").textContent = profile.summaryCard.pillText;
  }

  // Trigger slide-specific kinetic animations
  function triggerSlideAnimations(index) {
    const profile = profiles[currentProfileIdx];

    if (index === 1) {
      animateNumber(document.getElementById("campusSwipes"), profile.campus.totalSwipes, 650);
      requestAnimationFrame(() => {
        document.querySelectorAll("#campusHourBars .hour-bar-fill").forEach((bar) => {
          bar.style.height = bar.dataset.targetHeight;
        });
      });
    } else if (index === 2) {
      animateNumber(document.getElementById("libDays"), profile.library.daysVisited, 550);
      animateNumber(document.getElementById("libSwipes"), profile.library.totalSwipes, 750);
    } else if (index === 3) {
      animateNumber(document.getElementById("diningTotal"), profile.dining.totalMeals, 600);
    } else if (index === 4) {
      const fill = document.getElementById("ninovaFill");
      fill.style.width = "0%";
      const pct = Math.min(98, Math.max(25, profile.ninova.lastFiveMinPercent + 16));
      setTimeout(() => {
        fill.style.width = `${pct}%`;
      }, 180);
    } else if (index === 5) {
      const ring = document.getElementById("gpaRingFg");
      const circumference = 2 * Math.PI * 66;
      ring.style.strokeDashoffset = String(circumference);
      const gpaNum = parseFloat(profile.academics.gpa) || 0;
      const ratio = Math.min(1, Math.max(0, gpaNum / 4.0));
      setTimeout(() => {
        ring.style.strokeDashoffset = String(circumference * (1 - ratio));
      }, 180);
    }
  }

  // Update progress bars
  function syncProgressBars(index) {
    const segments = Array.from(progressBar.children);
    segments.forEach((seg, idx) => {
      seg.classList.remove("completed", "active");
      const fill = seg.querySelector(".progress-fill");
      fill.style.animation = "none";
      void fill.offsetWidth; // restart CSS animation cleanly
      fill.style.animation = "";

      if (idx < index) {
        seg.classList.add("completed");
      } else if (idx === index) {
        if (autoplay) {
          seg.classList.add("active");
        } else {
          seg.classList.add("completed");
        }
      }
    });
  }

  // Show specific slide
  function goToSlide(index) {
    const clamped = Math.max(0, Math.min(slides.length - 1, index));
    currentSlide = clamped;
    remainingMs = STORY_DURATION;

    slides.forEach((s, idx) => {
      s.classList.toggle("active", idx === currentSlide);
    });

    slideCounter.textContent = `${currentSlide + 1} / ${slides.length}`;
    syncProgressBars(currentSlide);
    triggerSlideAnimations(currentSlide);
    scheduleAutoAdvance();
  }

  function clearTimer() {
    if (slideTimer) {
      clearTimeout(slideTimer);
      slideTimer = null;
    }
  }

  function scheduleAutoAdvance() {
    clearTimer();
    if (!autoplay || isPaused) return;
    if (currentSlide >= slides.length - 1) return;

    slideStartedAt = Date.now();
    slideTimer = setTimeout(() => {
      goToSlide(currentSlide + 1);
    }, remainingMs);
  }

  function setPaused(paused) {
    if (isPaused === paused) return;
    isPaused = paused;
    storyFrame.classList.toggle("paused", isPaused);
    pauseIcon.textContent = isPaused ? "▶" : "❚❚";

    if (isPaused) {
      clearTimer();
      const elapsed = Date.now() - slideStartedAt;
      remainingMs = Math.max(200, remainingMs - elapsed);
    } else {
      scheduleAutoAdvance();
    }
  }

  function toggleAutoplay() {
    autoplay = !autoplay;
    autoplayIcon.textContent = autoplay ? "⏸" : "▶";
    autoplayLabel.textContent = autoplay ? "Oto Geçiş" : "Manuel";
    isPaused = false;
    storyFrame.classList.remove("paused");
    pauseIcon.textContent = "❚❚";
    syncProgressBars(currentSlide);
    scheduleAutoAdvance();
  }

  function showToast(msg) {
    actionToast.textContent = msg;
    clearTimeout(showToast._t);
    showToast._t = setTimeout(() => {
      actionToast.textContent = "";
    }, 2600);
  }

  // Export crisp 1080x1920 Instagram Story PNG card
  function downloadStoryPng() {
    const profile = profiles[currentProfileIdx];
    const canvas = document.getElementById("exportCanvas");
    const ctx = canvas.getContext("2d");
    const W = 1080;
    const H = 1920;

    // Background gradient
    const bg = ctx.createRadialGradient(W * 0.5, H * 0.42, 60, W * 0.5, H * 0.48, 1000);
    bg.addColorStop(0, "#122624");
    bg.addColorStop(0.65, "#070a0b");
    bg.addColorStop(1, "#040506");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Subtle concentric top/bottom rings
    ctx.strokeStyle = "rgba(41, 199, 159, 0.14)";
    ctx.lineWidth = 4;
    for (let r = 160; r <= 520; r += 70) {
      ctx.beginPath();
      ctx.arc(W / 2, -120, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(W / 2, H + 120, r, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Header label
    ctx.fillStyle = "#29c79f";
    ctx.font = "800 32px 'Plus Jakarta Sans', sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("İTÜ WRAPPED 2026 • ÖZET KARTIM", W / 2, 230);

    // Collectible Card Container
    const cardX = 96;
    const cardY = 300;
    const cardW = 888;
    const cardH = 1180;
    const spineW = 108;

    ctx.save();
    ctx.fillStyle = "#101318";
    roundRect(ctx, cardX, cardY, cardW, cardH, 48);
    ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.14)";
    ctx.lineWidth = 3;
    ctx.stroke();

    // Mint right spine
    ctx.save();
    ctx.beginPath();
    roundRect(ctx, cardX, cardY, cardW, cardH, 48);
    ctx.clip();
    ctx.fillStyle = "#29c79f";
    ctx.fillRect(cardX + cardW - spineW, cardY, spineW, cardH);

    // Spine vertical text
    ctx.save();
    ctx.translate(cardX + cardW - spineW / 2, cardY + cardH / 2);
    ctx.rotate(-Math.PI / 2);
    ctx.fillStyle = "#05130f";
    ctx.font = "800 34px 'Plus Jakarta Sans', sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("1773    •    İTÜ WRAPPED    •    '26", 0, 0);
    ctx.restore();
    ctx.restore();

    // Card inner content
    const innerX = cardX + 56;
    const innerW = cardW - spineW - 112;

    ctx.textAlign = "left";
    ctx.fillStyle = "#29c79f";
    ctx.font = "800 26px 'Plus Jakarta Sans', sans-serif";
    ctx.fillText(profile.summaryCard.eyebrow, innerX, cardY + 95);

    ctx.fillStyle = "rgba(247,248,250,0.72)";
    ctx.font = "600 30px 'Plus Jakarta Sans', sans-serif";
    ctx.fillText(`${profile.student.name} • ${profile.student.department}`, innerX, cardY + 145);

    ctx.fillStyle = "#ffffff";
    ctx.font = "800 68px 'Plus Jakarta Sans', sans-serif";
    ctx.fillText(profile.summaryCard.headline, innerX, cardY + 245);

    // 4 Stat boxes
    const stats = [
      { label: "KAMPÜS TURNİKE", value: `${profile.campus.totalSwipes} Kart` },
      { label: "KÜTÜPHANE", value: `${profile.library.daysVisited}G / ${profile.library.totalSwipes}K` },
      { label: "YEMEKHANE", value: `${profile.dining.totalMeals} Öğün` },
      { label: "NİNOVA / GNO", value: `${profile.ninova.avgSubmitTime} • ${profile.academics.gpa}` }
    ];

    const boxGap = 24;
    const boxW = (innerW - boxGap) / 2;
    const boxH = 180;
    const gridY = cardY + 320;

    stats.forEach((st, i) => {
      const col = i % 2;
      const row = Math.floor(i / 2);
      const bx = innerX + col * (boxW + boxGap);
      const by = gridY + row * (boxH + boxGap);

      ctx.fillStyle = "rgba(255,255,255,0.06)";
      roundRect(ctx, bx, by, boxW, boxH, 26);
      ctx.fill();

      ctx.fillStyle = "rgba(247,248,250,0.52)";
      ctx.font = "700 22px 'Plus Jakarta Sans', sans-serif";
      ctx.fillText(st.label, bx + 28, by + 62);

      ctx.fillStyle = "#ffffff";
      ctx.font = "800 40px 'JetBrains Mono', monospace";
      ctx.fillText(st.value, bx + 28, by + 128);
    });

    // Roast quote box
    const quoteY = gridY + 2 * (boxH + boxGap) + 22;
    ctx.fillStyle = "rgba(200, 255, 61, 0.1)";
    roundRect(ctx, innerX, quoteY, innerW, 175, 26);
    ctx.fill();
    ctx.fillStyle = "#c8ff3d";
    ctx.font = "800 24px 'Plus Jakarta Sans', sans-serif";
    ctx.fillText("KÜTÜPHANE KARARI", innerX + 28, quoteY + 56);
    ctx.fillStyle = "#ffffff";
    ctx.font = "700 32px 'Plus Jakarta Sans', sans-serif";
    wrapText(ctx, `"${profile.library.roastHeadline}"`, innerX + 28, quoteY + 108, innerW - 56, 40);

    // Bottom pill + handle
    const pillY = cardY + cardH - 110;
    ctx.fillStyle = "#29c79f";
    roundRect(ctx, innerX, pillY, 310, 62, 31);
    ctx.fill();
    ctx.fillStyle = "#05130f";
    ctx.font = "800 26px 'Plus Jakarta Sans', sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(profile.summaryCard.pillText, innerX + 155, pillY + 40);

    ctx.textAlign = "right";
    ctx.fillStyle = "rgba(247,248,250,0.6)";
    ctx.font = "700 28px 'Plus Jakarta Sans', sans-serif";
    ctx.fillText(profile.student.handle, innerX + innerW, pillY + 40);
    ctx.restore();

    // Footer caption
    ctx.textAlign = "center";
    ctx.fillStyle = "rgba(247,248,250,0.65)";
    ctx.font = "700 30px 'Plus Jakarta Sans', sans-serif";
    ctx.fillText("Senin 2026 İTÜ Wrapped'ın nasıl? • #İTÜWrapped", W / 2, 1615);

    const link = document.createElement("a");
    link.download = `itu-wrapped-2026-${profile.id}.png`;
    link.href = canvas.toDataURL("image/png");
    link.click();
    showToast("1080×1920 Story PNG indirildi!");
  }

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function wrapText(ctx, text, x, y, maxWidth, lineHeight) {
    const words = text.split(" ");
    let line = "";
    let cy = y;
    for (let n = 0; n < words.length; n++) {
      const testLine = line + words[n] + " ";
      if (ctx.measureText(testLine).width > maxWidth && n > 0) {
        ctx.fillText(line.trim(), x, cy);
        line = words[n] + " ";
        cy += lineHeight;
      } else {
        line = testLine;
      }
    }
    ctx.fillText(line.trim(), x, cy);
  }

  // Copy text summary
  async function copySummary() {
    const p = profiles[currentProfileIdx];
    const text =
      `🐝 İTÜ Wrapped 2026 — ${p.student.name}\n` +
      `🏷️ Karakter: ${p.summaryCard.headline}\n` +
      `🚪 Kampüs Turnike: ${p.campus.totalSwipes} geçiş (En erken ${p.campus.earliestEntry})\n` +
      `📚 Mustafa İnan: ${p.library.daysVisited} gün / ${p.library.totalSwipes} kart — "${p.library.roastHeadline}"\n` +
      `🍽️ Yemekhane: ${p.dining.totalMeals} öğün\n` +
      `⏰ Ninova Ort. Ödev Saati: ${p.ninova.avgSubmitTime}\n` +
      `🎓 GNO: ${p.academics.gpa} (${p.academics.totalCourses} ders)\n` +
      `#İTÜWrapped`;

    try {
      await navigator.clipboard.writeText(text);
      showToast("Özet panoya kopyalandı!");
    } catch {
      showToast("Kopyalama desteklenmedi.");
    }
  }

  // Event Listeners — Tap left 30% / right 70% on storyFrame without occluding buttons
  storyFrame.addEventListener("click", (e) => {
    if (e.target.closest("button, a, select, input")) return;
    const rect = storyFrame.getBoundingClientRect();
    const relX = (e.clientX - rect.left) / rect.width;
    if (relX < 0.3) {
      goToSlide(currentSlide - 1);
    } else if (currentSlide < slides.length - 1) {
      goToSlide(currentSlide + 1);
    }
  });

  prevSlideBtn.addEventListener("click", () => goToSlide(currentSlide - 1));
  nextSlideBtn.addEventListener("click", () => goToSlide(currentSlide + 1));

  pauseBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    setPaused(!isPaused);
  });

  restartBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    setPaused(false);
    goToSlide(0);
  });

  toggleAutoplayBtn.addEventListener("click", toggleAutoplay);

  profileSelect.addEventListener("change", () => {
    currentProfileIdx = Number(profileSelect.value) || 0;
    renderProfile(profiles[currentProfileIdx]);
    setPaused(false);
    goToSlide(0);
  });

  downloadPngBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    downloadStoryPng();
  });

  copySummaryBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    copySummary();
  });

  nextProfileBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    currentProfileIdx = (currentProfileIdx + 1) % profiles.length;
    profileSelect.value = String(currentProfileIdx);
    renderProfile(profiles[currentProfileIdx]);
    setPaused(false);
    goToSlide(0);
  });

  replayBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    setPaused(false);
    goToSlide(0);
  });

  // Keyboard shortcuts
  window.addEventListener("keydown", (e) => {
    if (e.target && e.target.tagName === "SELECT") return;
    if (e.key === "ArrowRight") goToSlide(currentSlide + 1);
    else if (e.key === "ArrowLeft") goToSlide(currentSlide - 1);
    else if (e.key === " ") {
      e.preventDefault();
      setPaused(!isPaused);
    } else if (e.key.toLowerCase() === "r") {
      setPaused(false);
      goToSlide(0);
    }
  });

  // Touch swipe & press-and-hold to pause
  let touchStartX = 0;
  let holdTimeout = null;
  let heldPause = false;

  storyFrame.addEventListener("touchstart", (e) => {
    if (e.target.closest("button")) return;
    touchStartX = e.touches[0].clientX;
    holdTimeout = setTimeout(() => {
      heldPause = true;
      setPaused(true);
    }, 220);
  }, { passive: true });

  storyFrame.addEventListener("touchend", (e) => {
    clearTimeout(holdTimeout);
    if (heldPause) {
      heldPause = false;
      setPaused(false);
      return;
    }
    if (e.target.closest("button")) return;
    const dx = e.changedTouches[0].clientX - touchStartX;
    if (Math.abs(dx) > 45) {
      if (dx < 0) goToSlide(currentSlide + 1);
      else goToSlide(currentSlide - 1);
    }
  }, { passive: true });

  // Boot
  initProfiles();
  initProgressBar();
  renderProfile(profiles[currentProfileIdx]);
  goToSlide(0);
})();
