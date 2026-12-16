(() => {

    Chart.register(ChartDataLabels);

    const houseName = document.body.dataset.house;

    const houseTotalEl = document.getElementById("houseTotal");
    const typeRowsEl = document.getElementById("typeRows");
    const eventsAccordion = document.getElementById("eventsAccordion");
    const canvas = document.getElementById("bigBars");

    const select = document.getElementById("year-select");
    const refresh = document.getElementById("refresh-data");
    const status = document.getElementById("data-status");
    const backBtn = document.getElementById("backBtn");

    const otherModal = document.getElementById("otherModal");
    const closeOtherModalBtn = document.getElementById("closeOtherModal");

    const OTHER = "Other (untracked)";

    const noGenderLabel = [
        "Drill",
        "Deco",
        "March Past",
        "March-Past"
    ];

    let currentData = null;
    let config = null;
    let houseTotal = 0;
    let barsChart = null;

    // ========================================
    // UTILITIES
    // ========================================

    function escapeHtml(value) {
        return String(value ?? "")
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&#39;");
    }

    function ordinal(n) {
        if (n % 100 >= 11 && n % 100 <= 13)
            return `${n}<sup>th</sup>`;

        if (n % 10 === 1)
            return `${n}<sup>st</sup>`;

        if (n % 10 === 2)
            return `${n}<sup>nd</sup>`;

        if (n % 10 === 3)
            return `${n}<sup>rd</sup>`;

        return `${n}<sup>th</sup>`;
    }

    function sumPoints(items) {
        return items.reduce((sum, item) =>
            sum + item.value, 0
        );
    }

    function sortedTypes(groups) {
        return Object.keys(groups).sort(
            (a, b) => sumPoints(groups[b])
                    - sumPoints(groups[a])
        );
    }

    // ========================================
    // DATA PREPARATION
    // ========================================

    function preparePaired(data) {

        return data.events
            .filter(e => e.house === houseName)
            .map(e => ({
                label: e.event,
                value: e.points,
                type: e.type === "March-Past"
                    ? "March Past"
                    : e.type || "Unclassified",
                category: e.category || null,
                place: e.place || "",
                gender: e.gender || "",
                date: e.date || null
            }));

    }

    function groupByType(paired) {

        const groups = Object.create(null);

        for (const event of paired) {

            if (!groups[event.type]) {
                groups[event.type] = [];
            }

            groups[event.type].push(event);
        }

        return groups;
    }

    function getColorForType(type) {

        const colors = {
            "Culture": "hsl(285,70%,48%)",
            "Track": "hsl(210,80%,44%)",
            "Field": "hsl(197,78%,40%)",
            "Sports": "hsl(150,68%,35%)",
            "Deco": "hsl(28,85%,48%)",
            "March Past": "hsl(18,85%,46%)",
            "Drill": "hsl(255,60%,44%)",
            [OTHER]: "hsl(216,68%,36%)"
        };

        return colors[type] || "hsl(216,68%,36%)";
    }

    // ========================================
    // BAR CHART
    // ========================================

    function renderBars(groups) {

        const labels = sortedTypes(groups);

        const data = labels.map(
            type => sumPoints(groups[type])
        );

        const colors = labels.map(getColorForType);

        const isMobile = window.matchMedia(
            "(max-width: 768px)"
        ).matches;

        const perBar = isMobile ? 74 : 64;

        const targetHeight = Math.max(
            perBar * labels.length,
            isMobile ? 300 : 360
        );

        if (barsChart) {
            barsChart.destroy();
            barsChart = null;
        }

        canvas.parentElement.style.height =
            targetHeight + "px";

        barsChart = new Chart(canvas.getContext("2d"), {

            type: "bar",

            data: {
                labels,
                datasets: [{
                    data,
                    backgroundColor: colors,
                    borderRadius: 10,
                    barThickness: 40
                }]
            },

            options: {

                indexAxis: "y",
                maintainAspectRatio: false,
                responsive: true,
                animation: false,

                layout: {
                    padding: {
                        left: 4,
                        right: 36,
                        top: 8,
                        bottom: 8
                    }
                },

                plugins: {

                    legend: {
                        display: false
                    },

                    datalabels: {

                        anchor: "end",
                        align: "end",
                        offset: 4,
                        clamp: true,
                        color: "#334155",

                        display: context =>
                            context.dataset.data[
                                context.dataIndex
                            ] > 0,

                        font: {
                            weight: "900",
                            size: isMobile ? 12 : 14
                        },

                        formatter: value => value

                    },

                    tooltip: {
                        callbacks: {
                            label: ctx =>
                                `${ctx.label}: ${ctx.raw} pts`
                        }
                    }

                },

                scales: {

                    x: {
                        beginAtZero: true,

                        ticks: {
                            precision: 0
                        },

                        grid: {
                            display: false
                        },

                        max: Math.max(
                            1,
                            Math.ceil(
                                Math.max(0, ...data) * 1.08
                            )
                        )
                    },

                    y: {
                        ticks: {
                            color: "#071225",

                            font: {
                                weight: 800,
                                size: isMobile ? 11 : 14
                            },

                            callback: function(value) {

                                const label =
                                    this.getLabelForValue(value);

                                if (
                                    isMobile &&
                                    label === OTHER
                                ) {
                                    return "Other";
                                }

                                return label;
                            }
                        },

                        grid: {
                            display: false
                        }
                    }

                }
            }

        });

        canvas.onclick = function(event) {

            const points =
                barsChart.getElementsAtEventForMode(
                    event,
                    "nearest",
                    { intersect: true },
                    false
                );

            if (!points.length) return;

            openType(labels[points[0].index]);
        };
    }

    // ========================================
    // TYPE SUMMARY
    // ========================================

    function renderTypeSummary(groups) {

        typeRowsEl.innerHTML = sortedTypes(groups)
            .map(type => `
                <div class="typeRow">
                    <div class="label">
                        ${escapeHtml(type)}
                    </div>
                    <div class="val">
                        ${sumPoints(groups[type])}
                    </div>
                </div>
            `).join("");

        if (!Object.keys(groups).length) {
            typeRowsEl.textContent =
                "No point breakdown available yet.";
        }
    }

    // ========================================
    // EVENT ROWS AND MEDALS
    // ========================================

    function makeEventRow(event) {

        const row = document.createElement("div");
        row.className = "eventRow";

        const match = String(event.place)
            .match(/^(\d+)/);

        const placeNum = match
            ? Number(match[1])
            : null;

        const badgeText = placeNum
            ? ordinal(placeNum)
            : "—";

        const badgeClass = placeNum
            ? `place-${placeNum}`
            : "";

        const percentage = houseTotal > 0
            ? (
                event.value / houseTotal * 100
              ).toFixed(1) + "%"
            : "—";

        const eventTitle = noGenderLabel.includes(event.type)
            ? event.label
            : [event.gender, event.label]
                .filter(Boolean)
                .join(" ");

        row.innerHTML = `
            <div class="eventLeft">

                <div class="badge ${badgeClass}">
                    ${badgeText}
                </div>

                <div class="eventTitle">
                    <b>${escapeHtml(eventTitle)}</b>
                </div>

            </div>

            <div class="eventRight">

                <div class="eventPts">
                    ${event.value} pts
                </div>

                <div class="eventPct">
                    ${percentage}
                </div>

            </div>
        `;

        return row;
    }

    // ========================================
    // CATEGORY LABELS
    // ========================================

    function categoryLabel(category) {

        if (!category) {
            return "Uncategorized";
        }

        // A–F become Category A, Category B, etc.
        if (/^[A-F]$/i.test(category)) {
            return `Category ${category.toUpperCase()}`;
        }

        // Grade 1, HS, MS, PreP, etc. stay unchanged
        return category;
    }

    // ========================================
    // EVENT ACCORDIONS
    // ========================================

    function buildAccordion(groups) {

        eventsAccordion.replaceChildren();

        const types = sortedTypes(groups);

        if (!types.length) {

            const empty = document.createElement("p");

            empty.textContent =
                "No event results published yet.";

            eventsAccordion.appendChild(empty);

            return;
        }

        for (const type of types) {

            const items = groups[type];
            const isOther = type === OTHER;

            const typePanel = document.createElement("div");

            typePanel.className = "typePanel";
            typePanel.dataset.type = type;

            const header = document.createElement("div");
            header.className = "typeHeader";

            header.innerHTML = `
                <div class="title">
                    ${escapeHtml(type)}
                </div>
                <div class="meta">
                    ${isOther ? "" : `${items.length} • `}
                    ${sumPoints(items)} pts
                </div>
            `;

            header.addEventListener("click", () => {

                if (isOther) {
                    openOtherModal();
                    return;
                }

                typePanel.classList.toggle("open");

                document.querySelectorAll(".typePanel")
                    .forEach(panel => {

                        if (panel !== typePanel) {
                            panel.classList.remove("open");
                        }

                    });
            });

            const body = document.createElement("div");
            body.className = "typeBody";

            if (isOther) {

                // Other is a points difference, not a real event.
                // Clicking it opens the explanatory popup.

            } else if (
                ["Track", "Field", "Sports"].includes(type)
            ) {

                const byCategory = Object.create(null);

                for (const event of items) {

                    const category = event.category || "";

                    if (!byCategory[category]) {
                        byCategory[category] = [];
                    }

                    byCategory[category].push(event);
                }

                const categories = Object.keys(byCategory)
                    .sort((a, b) =>
                        a.localeCompare(
                            b,
                            undefined,
                            { numeric: true }
                        )
                    );

                for (const category of categories) {

                    const categoryPanel =
                        document.createElement("div");

                    categoryPanel.className =
                        "categoryPanel";

                    const categoryHeader =
                        document.createElement("div");

                    categoryHeader.className =
                        "categoryHeader";

                    categoryHeader.innerHTML = `
                        <b>
                            ${escapeHtml(categoryLabel(category))}
                        </b>
                        <div style="color:var(--muted);font-weight:700">
                            ${byCategory[category].length} events
                        </div>
                    `;

                    categoryHeader.addEventListener(
                        "click",
                        () => categoryPanel.classList.toggle("open")
                    );

                    const categoryBody =
                        document.createElement("div");

                    categoryBody.className =
                        "categoryBody";

                    for (const event of byCategory[category]) {

                        categoryBody.appendChild(
                            makeEventRow(event)
                        );

                    }

                    categoryPanel.append(
                        categoryHeader,
                        categoryBody
                    );

                    body.appendChild(categoryPanel);
                }

            } else {

                for (const event of items) {

                    body.appendChild(
                        makeEventRow(event)
                    );

                }
            }

            typePanel.append(header, body);

            eventsAccordion.appendChild(typePanel);
        }
    }

    // ========================================
    // BAR CLICK NAVIGATION
    // ========================================

    function openType(type) {

        if (type === OTHER) {
            openOtherModal();
            return;
        }

        const panels = document.querySelectorAll(".typePanel");

        const panel = Array.from(panels).find(
            p => p.dataset.type === type
        );

        if (!panel) return;

        panels.forEach(p =>
            p.classList.toggle("open", p === panel)
        );

        panel.scrollIntoView({
            behavior: "smooth",
            block: "start"
        });
    }

    // ========================================
    // OTHER POINTS POPUP
    // ========================================

    function openOtherModal() {
        otherModal.classList.remove("hidden");
    }

    function closeOtherModal() {
        otherModal.classList.add("hidden");
    }

    closeOtherModalBtn.addEventListener(
        "click",
        closeOtherModal
    );

    otherModal.addEventListener("click", event => {
        if (event.target === otherModal) {
            closeOtherModal();
        }
    });

    document.addEventListener("keydown", event => {
        if (event.key === "Escape") {
            closeOtherModal();
        }
    });

    // ========================================
    // RENDER SELECTED HOUSE
    // ========================================

    function renderHouse(data) {

        const house = data.houses.find(
            h => h.house === houseName
        );

        if (!house) {
            throw new Error(`House not found: ${houseName}`);
        }

        // Official house total ONLY
        houseTotal = Math.max(
            0,
            house.totalPoints - house.lostPoints
        );

        houseTotalEl.textContent =
            houseTotal.toLocaleString();

        const paired = preparePaired(data);

        // Event points are used ONLY for the breakdown
        const trackedPoints = sumPoints(paired);

        const other = Math.max(
            0,
            houseTotal - trackedPoints
        );

        if (other > 0) {

            paired.push({
                label: "Other points",
                value: other,
                type: OTHER,
                category: null,
                place: "",
                gender: ""
            });

        }

        const groups = groupByType(paired);

        renderBars(groups);
        renderTypeSummary(groups);
        buildAccordion(groups);
    }

    // ========================================
    // LIVE DATA AND YEAR SWITCHING
    // ========================================

    async function update(year, force = false) {

        select.disabled = true;
        refresh.disabled = true;

        status.textContent = `Loading ${year}...`;

        const previous = currentData;

        try {

            const next = await HouseData.load(year, { force });

            renderHouse(next);

            currentData = next;

            history.replaceState(
                null,
                "",
                HouseData.urlFor(location.href, year)
            );

            select.value = String(year);

            const credits = document.getElementById("credits");

            if (credits) {
                credits.textContent = year === 2025 ? "Created by Arihaan and Aayan, with design input from Aashi and data gathering from Mrini" : "Created by Arihaan and Aayan"
            }

            backBtn.href = HouseData.urlFor(
                "templates/index.html",
                year
            );

            if (
                next.lastUpdated &&
                !isNaN(Date.parse(next.lastUpdated))
            ) {

                status.textContent =
                    "Data last updated: " +
                    new Date(next.lastUpdated)
                        .toLocaleString();

            } else {

                status.textContent =
                    "Data loaded (timestamp unavailable)";

            }

        } catch (error) {

            console.error(error);

            currentData = previous;

            if (previous) {

                select.value = String(previous.year);

                try {
                    renderHouse(previous);
                } catch (restoreError) {
                    console.error(restoreError);
                }

            } else {

                if (barsChart) {
                    barsChart.destroy();
                    barsChart = null;
                }

                houseTotalEl.textContent = "—";
                typeRowsEl.replaceChildren();
                eventsAccordion.replaceChildren();

            }

            status.textContent =
                "Could not load data. " +
                (previous
                    ? `Showing ${previous.year}. `
                    : "") +
                "Try Refresh Data.";

        } finally {

            select.disabled = !config;
            refresh.disabled = false;

        }
    }

    async function initializeDashboard() {

        select.disabled = true;
        refresh.disabled = true;

        try {

            config = await HouseData.config();

            select.replaceChildren(
                ...config.years.map(
                    year => new Option(year, year)
                )
            );

            select.value = String(
                HouseData.selected(config)
            );

            backBtn.href = HouseData.urlFor(
                "templates/index.html",
                Number(select.value)
            );

            await update(Number(select.value));

        } catch (error) {

            console.error(error);

            status.textContent =
                "Could not load year configuration. Try Refresh Data.";

            refresh.disabled = false;
        }
    }

    select.addEventListener("change", () => {
        update(Number(select.value));
    });

    refresh.addEventListener("click", () => {

        if (config) {
            update(Number(select.value), true);
        } else {
            initializeDashboard();
        }

    });

    initializeDashboard();

})();