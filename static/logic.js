// logic.js - full chart logic with clickable bars (navigate to house pages)
// and earned numbers shifted slightly left inside the coloured segment.
// Keeps bottom toggles for Earned/Lost visibility.

// Example DATA (replace or set window.DATA before this script runs)
let currentData = null;

const isMobile = window.matchMedia("(max-width: 768px)").matches;
Chart.register(ChartDataLabels);

// Anchor hover details at the visible bar tip rather than its centre.
Chart.Tooltip.positioners.houseBarEnd = function(items) {
  if (!items.length) return false;
  const { x, y } = items[0].element.getProps(["x", "y"], true);
  return { x, y };
};

window.addEventListener('DOMContentLoaded', () => {
  // hook bottom buttons if present
  const btnEarned = document.getElementById('btnToggleEarned');
  const btnLost = document.getElementById('btnToggleLost');

  let showEarned = true;
  let showLost = true;

  function updateButtonUI() {
    if (btnEarned) btnEarned.classList.toggle('active', showEarned);
    if (btnLost) btnLost.classList.toggle('active', showLost);
  }

  btnEarned?.addEventListener('click', () => {
    showEarned = !showEarned;
    updateButtonUI();
    if (window._houseChart) {
      window._houseChart.getDatasetMeta(0).hidden = !showEarned;
      window._houseChart.update();
    }
  });

  btnLost?.addEventListener('click', () => {
    showLost = !showLost;
    updateButtonUI();
    if (window._houseChart) {
      window._houseChart.getDatasetMeta(1).hidden = !showLost;
      window._houseChart.update();
    }
  });

  updateButtonUI();
  // tiny delay to allow CSS sizing
  const credits = document.getElementById("credits"); const footer = document.createElement("footer"); footer.className = "page-footer"; footer.append(credits); document.querySelector("main").append(footer); initializeDashboard();
});

const houseIcons = {
  Faith: new Image(),
  Joy: new Image(),
  Hope: new Image(),
  Peace: new Image()
};

houseIcons.Faith.src = "../static/icons/faith-flag.png";
houseIcons.Joy.src   = "../static/icons/joy-flag.png";
houseIcons.Hope.src  = "../static/icons/hope-flag.png";
houseIcons.Peace.src = "../static/icons/peace-flag.png";

// Debug: log loading problems
Object.entries(houseIcons).forEach(([name, img]) => {
  img.onload = () => window._houseChart?.draw();
  img.onerror = () => console.log("FAILED to load icon:", name, img.src);
});

const yAxisIconPlugin = {
  id: "yAxisIcons",
  afterDraw(chart) {
    const { ctx, scales: { y }, chartArea } = chart;
    if (!y || !chartArea) return;

    ctx.save();

    const targetH = isMobile ? 32 : 50;      // icon height (try 22–30)
    const gap = isMobile ? 10 : 100;          // space between icon and the plot area

    y.ticks.forEach((tick, i) => {
      const label = String(tick.label).trim();
      const img = houseIcons[label];
      if (!img || !img.complete || img.naturalWidth === 0) return;

      const ratio = img.naturalWidth / img.naturalHeight;
      const targetW = targetH * ratio;

      const yPos = y.getPixelForTick(i);

      // Draw just left of the plot area (requires layout.padding.left big enough)
      const x = chartArea.left - targetW - gap;

      ctx.drawImage(img, x, yPos - targetH / 2, targetW, targetH);
    });

    ctx.restore();
  }
};

let houseNavigationInProgress = false;

function openHouseWithTransition(target, house, index) {
  if (houseNavigationInProgress || !currentData) return;
  const url = HouseData.urlFor(target, currentData.year);
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    window.location.assign(url);
    return;
  }

  const chart = window._houseChart;
  const bar = chart?.getDatasetMeta(0).data[index];
  if (!bar || !Element.prototype.animate) {
    window.location.assign(url);
    return;
  }

  houseNavigationInProgress = true;
  const canvasRect = chart.canvas.getBoundingClientRect();
  const scaleX = canvasRect.width / chart.width;
  const scaleY = canvasRect.height / chart.height;
  const bounds = bar.getProps(["x", "y", "base", "height"], true);
  const left = canvasRect.left + Math.min(bounds.base, bounds.x) * scaleX;
  const top = canvasRect.top + (bounds.y - bounds.height / 2) * scaleY;
  const width = Math.max(1, Math.abs(bounds.x - bounds.base) * scaleX);
  const height = Math.max(1, bounds.height * scaleY);
  const colors = { Joy: "#d62b2b", Faith: "#f4c400", Peace: "#223f87", Hope: "#14a34a" };
  const overlay = document.createElement("div");
  overlay.className = "house-page-transition";
  overlay.style.background = colors[house] || "#2563eb";
  overlay.style.color = house === "Faith" ? "#422e00" : "#fff";
  overlay.setAttribute("role", "status");
  const label = document.createElement("span");
  label.textContent = house;
  overlay.append(label);
  // Keep the transition visible when the graph is in native fullscreen.
  (document.fullscreenElement || document.body).append(overlay);

  overlay.animate([
    { clipPath: `inset(${Math.max(0, top)}px ${Math.max(0, innerWidth - left - width)}px ${Math.max(0, innerHeight - top - height)}px ${Math.max(0, left)}px round 18px)` },
    { clipPath: "inset(0px 0px 0px 0px round 0px)" }
  ], { duration: 420, easing: "cubic-bezier(.22, 1, .36, 1)", fill: "forwards" });
  label.animate([{ opacity: 0, transform: "translateY(12px)" }, { opacity: 1, transform: "translateY(0)" }],
    { duration: 220, delay: 160, fill: "both", easing: "ease-out" });
  window.setTimeout(() => window.location.assign(url), 440);
}

// Back/forward cache restores the graph without a stale transition cover.
window.addEventListener("pageshow", () => {
  document.querySelectorAll(".house-page-transition").forEach(element => element.remove());
  houseNavigationInProgress = false;
});

function drawChart() {
  const canvas = document.getElementById('housePointsChart');
  if (!canvas) { console.error('Canvas not found'); return; }
  const ctx = canvas.getContext('2d');
  if (!ctx) { console.error('2D context not available'); return; }

  // destroy previous instance if present
  if (window._houseChart && typeof window._houseChart.destroy === 'function') {
    window._houseChart.destroy();
    window._houseChart = null;
  }

  // prepare data
  const d = currentData;
  const houses = d.houses.map(h => h.house);
  const total = d.houses.map(h => h.totalPoints);
  const lost = d.houses.map(h => h.lostPoints);

  const earned = total.map((t, i) => t - (lost[i] || 0));

  // colour palette tuned to reference
  const palette = {
    Peace: '#1E3A8A', // blue
    Joy:   '#D32F2F', // red
    Hope:  '#16A34A', // green
    Faith: '#F5C400'  // yellow
  };

  // map houses to pages (click targets)
  const pageMap = {
    Peace: '../peace.html',
    Joy:   '../joy.html',
    Hope:  '../hope.html',
    Faith: '../faith.html'
  };

  // build sorted data (largest earned at top)
  const sorted = houses.map((h, i) => ({
    house: h,
    earned: earned[i] || 0,
    lost: lost[i] || 0,
    color: palette[h] || '#888',
    link: pageMap[h] || '#'
  })).sort((a, b) => b.earned - a.earned);

  const labels = sorted.map(s => s.house);
  const earnedData = sorted.map(s => s.earned);
  const lostData = sorted.map(s => s.lost);
  const colors = sorted.map(s => s.color);
  const linkMap = Object.fromEntries(sorted.map(s => [s.house, s.link]));

  // padded max so black block never flushes to viewport edge
  const rawMax = Math.max(...earnedData.map((v, i) => v + (lostData[i] || 0)));
  const maxWithPadding = Math.max(100, Math.ceil(rawMax * 1.06))
  const rawMin = Math.min(...earnedData.map((v, i) => v + (lostData[i] || 0)));
  const minZoom = isMobile ? 0 : Math.floor(rawMin * 0.9 / 100) * 100;

  // compute maximum font size such that text fits inside the coloured segment width
  function computeMaxFontForSegment(
      chart, index, text, maxSize,
      minSize = 10, paddingPx = 6
  ) {
      const xScale = chart.scales.x;

      if (!xScale || !chart.chartArea) return minSize;

      const earnedVal = chart.data.datasets[0].data[index] || 0;

      const startPx = xScale.getPixelForValue(
          Math.max(0, xScale.min)
      );

      const endPx = xScale.getPixelForValue(earnedVal);

      const segWidth = Math.max(0, endPx - startPx);

      const ctx = chart.ctx;

      ctx.save();

      let chosen = 0;

      for (let s = maxSize; s >= minSize; s--) {
          ctx.font = `900 ${s}px Montserrat, sans-serif`;

          const tw = ctx.measureText(String(text)).width;

          if (tw + paddingPx * 2 <= segWidth) {
              chosen = s;
              break;
          }
      }

      ctx.restore();

      return chosen;
  }

  // Create chart
  window._houseChart = new Chart(ctx, {
    type: 'bar',
    data: {
      labels,
      datasets: [
        // Earned - coloured bars
        {
          label: 'House Points',
          data: earnedData,
          backgroundColor: colors,
          borderRadius: 14,
          datalabels: {
              clip: true,
              color: '#ffffff',

              anchor: 'center',
              align: 'center',
              offset: 0,
              clamp: true,

              formatter: v => v,

              display: function(context) {
                  const value = context.dataset.data[context.dataIndex];

                  if (value <= 0) return false;

                  const size = computeMaxFontForSegment(
                      context.chart,
                      context.dataIndex,
                      value,
                      isMobile ? 22 : 40
                  );

                  return size >= 10;
              },

              font: function(context) {
                  const value = context.dataset.data[context.dataIndex];

                  const size = computeMaxFontForSegment(
                      context.chart,
                      context.dataIndex,
                      value,
                      isMobile ? 22 : 40
                  );

                  return {
                      family: 'Montserrat, sans-serif',
                      weight: '900',
                      size: Math.max(10, size)
                  };
              }
          }
        },

        // Lost - black blocks (no internal label by default)
        {
          label: 'Lost Points',
          data: lostData,
          backgroundColor: '#000000',
          borderRadius: 14,
          datalabels: { display: false }
        }
      ]
    },

    options: {
      indexAxis: 'y',
      responsive: true,
      maintainAspectRatio: false,
      devicePixelRatio: window.devicePixelRatio || 1,
      animation: false,
      layout: {
        padding: {
          left: isMobile ? 65 : 90,
          right: isMobile ? 10 : 96,
          top: 12,
          bottom: 12
        }
      },

      plugins: {
        legend: {
          display: true,
          position: 'bottom',
          labels: { font: { size: isMobile ? 12 : 16, weight: '700' }, boxWidth: isMobile ? 12 : 18, boxHeight: 12, padding: isMobile ? 10 : 20 },
          align: 'center'
        },
        datalabels: { display: true },
        tooltip: {
          enabled: true,
          position: 'houseBarEnd',
          padding: 12,
          caretPadding: 10,
          bodyFont: { size: 14, weight: '600' },
          footerFont: { size: 12, weight: '500' },
          footerColor: '#cbd5e1',
          footerMarginTop: 8,
          callbacks: {
            footer: () => 'Click to view house page'
          }
        }
      },

      scales: {
        x: {
          stacked: true,
          min: minZoom,                 
          max: Math.max(rawMax + 1, maxWithPadding - 75),
          ticks: { font: { size: 14 }, color: '#333', precision: 0 },
          grid: { color: 'rgba(0,0,0,0.06)' }
        },

        y: {
          stacked: true,
          ticks: { display: isMobile ? false : true, font: { size: isMobile ? 16 : 20, weight: '700' }, color: '#6b6b6b', padding: isMobile ? 6 : 12 },
          grid: { display: false }
        }
      },

      onHover: (event, elements, chart) => {
        chart.canvas.style.cursor = elements.length ? 'pointer' : 'default';
      },

      // click anywhere on a bar to navigate to the mapped page
      onClick: (evt, elements) => {
        if (!elements || elements.length === 0) return;
        const idx = elements[0].index;
        const house = labels[idx];
        const target = linkMap[house] || pageMap[house] || null;
        if (target && currentData) openHouseWithTransition(target, house, idx);
      },

      onResize: (chart) => {
        // clear cached computed font sizes so they'll be recalculated on redraw
        chart.data.datasets.forEach(ds => { if (ds._computedFontSizes) ds._computedFontSizes = {}; });
        chart.update();
      }
    },

    plugins: [yAxisIconPlugin]

  });

  // Ensure toggles reflect dataset visibility initially
  const btnEarned = document.getElementById('btnToggleEarned');
  const btnLost = document.getElementById('btnToggleLost');
  if (btnEarned) btnEarned.classList.toggle('active', !window._houseChart.getDatasetMeta(0).hidden);
  if (btnLost) btnLost.classList.toggle('active', !window._houseChart.getDatasetMeta(1).hidden);

  try {
    const ev = currentData.events;
    if (!ev) return;

    const container = document.getElementById("eventResults");
    if (!container) return;

    container.innerHTML = "";

    /* ===============================
       SEARCH TOOLBAR
    =============================== */
    const searchBar = document.createElement("div");
    searchBar.id = "searchBar";
    searchBar.className = "search-bar hidden";
    searchBar.innerHTML = `
      <input
        id="eventSearchInput"
        aria-label="Search event results"
        type="text"
        placeholder="Search by event, house, category, or gender..."
      />
    `;
    container.appendChild(searchBar);

    // Parse dd/mm/yyyy, allowing missing dates
    const parseDMY = (str) => {
        if (!str) return 0;

        const [d, m, y] = String(str)
            .split("/")
            .map(Number);

        return new Date(y, m - 1, d).getTime() || 0;
    };

    // Build event objects from JSON
    const rows = ev.map(e => ({
        ...e,
        eventName: e.event,
        dateObj: parseDMY(e.date)
    }));

    // Sort by most recent → oldest
    rows.sort((a, b) => b.dateObj - a.dateObj);

    // Group by event title
    const groups = Object.create(null);
    rows.forEach(r => {
      let key;
      if (["MS", "HS", "ES", "EY", "MS/HS", "Group 1", "Group 2", "Group 3", "Group 4"].includes(r.category)) {
        // Middle/High/Elementary/Early Years — show category directly, no "Category"
        key = `${r.category} ${r.gender} ${r.eventName}`;
      } else if (r.category === "All House") {
        // All House — remove category entirely
        key = `${r.eventName}`;
      } else {
        // Normal categories
        key = `Category ${r.category} ${r.gender} ${r.eventName}`;
      }

      if (!groups[key]) groups[key] = [];
      groups[key].push(r);
    });

    const CATEGORY_ORDER = [
      "A","B","C","D","E","F",
      "EY","ES","MS","HS","MS/HS","All House", "PP Group A", "PP Group B", "LKG Group A", "LKG Group B", "LKG Group C", "LKG Group D", "UKG Group A", "UKG Group B", "UKG Group C", "G1 Group A", "G1 Group B", "G1 Group C", "G2 Group A", "G2 Group B", "G2 Group C", "G3 Group A", "G3 Group B", "G3 Group C", "G3 Group D"
    ];

    // Include any categories not already in CATEGORY_ORDER
    for (const cat of [...new Set(
        rows.map(r => r.category)
    )].sort((a, b) =>
        String(a).localeCompare(
            String(b),
            undefined,
            { numeric: true }
        )
    )) {
        if (!CATEGORY_ORDER.includes(cat)) {
            CATEGORY_ORDER.push(cat);
        }
    }

    const categoryBuckets = Object.create(null);
    CATEGORY_ORDER.forEach(c => categoryBuckets[c] = []);

    Object.entries(groups).forEach(([key, events]) => {
      const sample = events[0];
      const cat = sample.category;

      if (CATEGORY_ORDER.includes(cat)) {
        categoryBuckets[cat].push({ key, events });
      }
    });

    const heading = document.createElement("h2");
    heading.textContent = "Event Results (events are updated after their respective prize distribution)";
    container.appendChild(heading);
    if (!rows.length) {
        const empty = document.createElement("p");

        empty.textContent = "No event results published yet.";

        container.appendChild(empty);

        if (!rows.length) {
            const empty = document.createElement("p");

            empty.textContent = "No event results published yet.";

            container.appendChild(empty);
        }
    }

    // Accordion wrapper (matches peace.html structure)
    const accordion = document.createElement("section");
    accordion.className = "accordion";
    container.appendChild(accordion);

    CATEGORY_ORDER.forEach(cat => {
      const items = categoryBuckets[cat];
      if (!items || items.length === 0) return;

      const panel = document.createElement("div");
      panel.className = "typePanel categoryPanel";

      const header = document.createElement("div");
      header.className = "typeHeader";
      header.innerHTML = `
        <div class="title">
          ${currentData.year === 2026 || cat === "All House"
              ? escapeHtml(cat)
              : `Category ${escapeHtml(cat)}`}
        </div>
        <div class="meta">${items.length} events</div>
      `;

      header.addEventListener("click", () => {
        panel.classList.toggle("open");
        accordion.querySelectorAll(".typePanel").forEach(p => {
          if (p !== panel) p.classList.remove("open");
        });
      });

      const body = document.createElement("div");
      body.className = "typeBody";

      // 👇 THIS is your existing event-card logic, unchanged
      items.forEach(({ key, events }) => {
        const subPanel = document.createElement("div");
        subPanel.className = "typePanel eventPanel";

        const subHeader = document.createElement("div");
        subHeader.className = "typeHeader";
        subHeader.innerHTML = `<div class="title">${escapeHtml(key)}</div>`;

        subHeader.addEventListener("click", (e) => {
        e.stopPropagation(); // 🔑 prevent category from toggling
        subPanel.classList.toggle("open");

        // close sibling event panels inside SAME category
        body.querySelectorAll(".eventPanel").forEach(p => {
          if (p !== subPanel) p.classList.remove("open");
        });
      });


        const subBody = document.createElement("div");
        subBody.className = "typeBody";

        events.slice().sort(
            (a, b) => parseInt(a.place) - parseInt(b.place)
        ).forEach(r => {
            const row = document.createElement("div");
          row.className = "eventRow";

          const placeNum = parseInt(r.place);
          const badgeText = ordinal(placeNum);

          row.innerHTML = `
            <div class="eventLeft">
              <div class="badge place-${placeNum}">${badgeText}</div>
              <div class="eventTitle"><b>${escapeHtml(r.house)}</b></div>
            </div>
            <div class="eventRight">
              <div class="eventPts">${r.points} pts</div>
            </div>
          `;
          subBody.appendChild(row);
        });

        subPanel.appendChild(subHeader);
        subPanel.appendChild(subBody);
        body.appendChild(subPanel);
      });

      panel.appendChild(header);
      panel.appendChild(body);
      accordion.appendChild(panel);
    });


    /* ===============================
       SEARCH LOGIC
    =============================== */
    const panels = Array.from(accordion.querySelectorAll(".typePanel"));
    const openSearchBtn = document.getElementById("openSearch");
    const searchInput = document.getElementById("eventSearchInput");

    openSearchBtn.disabled = false;
    openSearchBtn.setAttribute("aria-expanded", "false");
    // Rebind on each render so refresh/year changes use the current results.
    openSearchBtn.onclick = () => {
      const opening = searchBar.classList.contains("hidden");
      searchBar.classList.toggle("hidden", !opening);
      openSearchBtn.setAttribute("aria-expanded", String(opening));
      searchInput.value = "";
      panels.forEach(p => p.style.display = "");
      if (opening) {
        searchInput.focus({ preventScroll: true });
        searchBar.scrollIntoView({
          behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
          block: "center"
        });
      }
    };

    searchInput.addEventListener("input", () => {
      const q = searchInput.value.toLowerCase();
      panels.forEach(panel => {
        panel.style.display = panel.textContent.toLowerCase().includes(q) ? "" : "none";
      });
    });


    // helper copied from peace.html pattern
    function escapeHtml(s){
      return String(s || "")
        .replace(/&/g,"&amp;")
        .replace(/</g,"&lt;")
        .replace(/>/g,"&gt;")
        .replace(/"/g,"&quot;");
    }


  } catch (e) {
    console.error("Error building event results:", e);
  }
}

function ordinal(n) {
  if (!n || isNaN(n)) return "";
  if (n % 100 >= 11 && n % 100 <= 13) return `${n}<sup>th</sup>`;
  switch (n % 10) {
    case 1: return `${n}<sup>st</sup>`;
    case 2: return `${n}<sup>nd</sup>`;
    case 3: return `${n}<sup>rd</sup>`;
    default: return `${n}<sup>th</sup>`;
  }
}


// ===== Feedback side panel =====
document.addEventListener("DOMContentLoaded", () => {
  const toggle = document.getElementById("fb-toggle");
  const panel = document.getElementById("fb-panel");
  const close = document.getElementById("fb-close");
  const backdrop = document.getElementById("fb-backdrop");

  // Safety check (important if some pages don't have the panel)
  if (!toggle || !panel || !close || !backdrop) return;

  function openPanel() {
    panel.classList.add("is-open");
    backdrop.hidden = false;
    toggle.setAttribute("aria-expanded", "true");
    panel.setAttribute("aria-hidden", "false");
  }

  function closePanel() {
    panel.classList.remove("is-open");
    backdrop.hidden = true;
    toggle.setAttribute("aria-expanded", "false");
    panel.setAttribute("aria-hidden", "true");
  }

  toggle.addEventListener("click", () => {
    panel.classList.contains("is-open") ? closePanel() : openPanel();
  });

  close.addEventListener("click", closePanel);
  backdrop.addEventListener("click", closePanel);

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") closePanel();
  });
});

// ========================================
// DATA LOADING AND YEAR MANAGEMENT
// ========================================

async function initializeDashboard() {

    const select = document.getElementById("year-select");
    const refresh = document.getElementById("refresh-data");
    const status = document.getElementById("data-status");

    let config;

    // Retrieve and display a particular year
    async function update(year, force = false) {
        document.querySelectorAll("[data-house-link]").forEach(link => {
            link.href = HouseData.urlFor(link.href, year);
        });

        select.disabled = true;
        refresh.disabled = true;

        status.textContent = `Loading ${year} data...`;
        const previous = currentData;

        try {

            // Retrieve JSON
            const next = await HouseData.load(year, { force });

            const firstLoad = !currentData;

            currentData = next;

            // Redraw chart and event results
            drawChart();

            // Store the selected year in the URL
            history.replaceState(
                null,
                "",
                HouseData.urlFor(location.href, year)
            );

            select.value = String(year);

            const credits = document.getElementById("credits");

            if (credits) {
              credits.textContent = year === 2025 ? "Made by Arihaan and Aayan, with design input from Aashi and data gathering from Mrini" : "Made by Arihaan and Aayan"
            }

            // Update chart caption
            document.querySelector(".chart-caption")
                .textContent = "Hover over a bar to see its points. Click a bar to open that house’s page for points by event type and individual event results. Use the fullscreen button for a larger view.";

            // Historical victory banner
            const banner = document.querySelector(".top-banner");

            banner.hidden = year !== 2025 && year !== 2026;

            if (year === 2026) {
                banner.textContent =
                    "Congrats Peace for winning Sports Day 2026!";
                banner.style.background = "#223f87";

                // Trigger blue confetti once per page visit
                if (!banner.dataset.celebrated2026 &&
                    typeof window.confetti === "function") {

                    banner.dataset.celebrated2026 = "true";

                    confetti({
                        particleCount: 1000,
                        spread: 140,
                        startVelocity: 55,
                        scalar: 1.6,
                        gravity: 0.9,
                        origin: { y: 0.55 },
                        colors: [
                            "#223f87",
                            "#2563eb",
                            "#60a5fa"
                        ],
                        disableForReducedMotion: true
                    });
                }

            } else if (year === 2025) {
                banner.textContent =
                    "Congrats Joy for winning sports day for the third year in a row!";
                banner.style.background = "";
            }

            // Historical popup
            if (year !== 2025) {
                document.getElementById("popup-overlay")
                    .style.display = "none";
            } else if (firstLoad) {
                document.getElementById("popup-overlay")
                    .style.display = "flex";
            }

            // Display retrieval timestamp and stale-data warning
            HouseData.showFreshness(status, next, config.defaultYear);

        } catch (error) {

            console.error(error);

            // Keep the last successfully displayed dataset if loading fails.
            const needsRestore = currentData !== previous;
            currentData = previous;
            if (previous) {
                select.value = String(previous.year);
                if (needsRestore) {
                    try { drawChart(); } catch (restoreError) { console.error(restoreError); }
                }
            }

            HouseData.showFreshness(status, currentData, config?.defaultYear,
                "Could not load data. " + (currentData ? `Showing ${currentData.year}. ` : "") + "Try Refresh Data.");

        } finally {

            select.disabled = !config;
            refresh.disabled = false;

        }
    }

    // Initial dashboard startup
    async function start() {

        try {

            config = await HouseData.config();

            // Populate dropdown with available years
            select.replaceChildren(
                ...config.years.map(
                    year => new Option(year, year)
                )
            );

            // Determine the initial selected year
            select.value = String(
                HouseData.selected(config)
            );

            await update(Number(select.value));

        } catch (error) {

            console.error(error);

            status.textContent =
                "Could not load year configuration. Try Refresh Data.";

            refresh.disabled = false;

        }
    }

    // Year dropdown
    select.addEventListener("change", () => {
        update(Number(select.value));
    });

    // Refresh Data button
    refresh.addEventListener("click", () => {

        if (config) {
            update(Number(select.value), true);
        } else {
            start();
        }

    });

    // Start the dashboard
    await start();
}


// Fullscreen the graph, with an in-page fallback for browsers without this API.
document.addEventListener("DOMContentLoaded", () => {
  const panel = document.getElementById("graph-panel");
  const button = document.getElementById("graph-fullscreen");
  const icon = button.querySelector("i");
  const expanded = () => document.fullscreenElement === panel || panel.classList.contains("is-fullscreen");
  const sync = () => {
    const active = expanded();
    button.setAttribute("aria-pressed", String(active));
    button.setAttribute("aria-label", active ? "Exit graph fullscreen" : "Enter graph fullscreen");
    button.title = active ? "Exit fullscreen (Esc)" : "Enter fullscreen";
    icon.className = active ? "fa-solid fa-compress" : "fa-solid fa-expand";
    document.body.classList.toggle("graph-expanded", active);
    requestAnimationFrame(() => window._houseChart?.resize());
  };
  const exitFallback = () => {
    panel.classList.remove("is-fullscreen");
    sync();
    button.focus({ preventScroll: true });
  };
  button.addEventListener("click", async () => {
    if (panel.classList.contains("is-fullscreen")) return exitFallback();
    if (document.fullscreenElement === panel) {
      await document.exitFullscreen();
      return;
    }
    try {
      if (!panel.requestFullscreen) throw new Error("Fullscreen unavailable");
      await panel.requestFullscreen();
    } catch {
      panel.classList.add("is-fullscreen");
    }
    sync();
  });
  document.addEventListener("fullscreenchange", sync);
  document.addEventListener("keydown", event => {
    if (event.key !== "Escape") return;
    if (panel.classList.contains("is-fullscreen")) exitFallback();
    else if (document.fullscreenElement === panel) document.exitFullscreen().catch(console.error);
  });
});
