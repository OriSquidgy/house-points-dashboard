// Shared data access for all dashboard pages
window.HouseData = (() => {

    const API_URL = "https://script.google.com/macros/s/AKfycbxYf5dJJDZVIpbKS0S1hAZGrNLqfmth2kR1hG-vSZJSQPCbyJFqQuseYXEsdtexz-eu/exec";

    const base = new URL(
        "../data/",
        document.currentScript.src
    );

    // sessionStorage survives page navigation and reloads within this tab.
    const cachePrefix = "house-points:session:v2:";
    const memory = new Map();
    const pending = new Map();

    function readCache(key, validate) {
        if (memory.has(key)) return memory.get(key);
        try {
            const raw = sessionStorage.getItem(cachePrefix + key);
            if (raw !== null) {
                const value = JSON.parse(raw);
                validate(value);
                memory.set(key, value);
                return value;
            }
        } catch {
            // Storage can be blocked or contain an outdated/invalid entry.
            try { sessionStorage.removeItem(cachePrefix + key); } catch {}
        }
        return undefined;
    }

    async function cached(key, fetchValue, validate, force) {
        if (!force) {
            const value = readCache(key, validate);
            if (value !== undefined) return value;
        }
        if (pending.has(key)) return pending.get(key);
        const request = (async () => {
            const value = await fetchValue();
            validate(value);
            memory.set(key, value);
            try { sessionStorage.setItem(cachePrefix + key, JSON.stringify(value)); } catch {}
            return value;
        })();
        pending.set(key, request);
        try {
            return await request;
        } finally {
            pending.delete(key);
        }
    }

    async function getJSON(name) {
        const response = await fetch(
            new URL(name, base),
            { cache: "no-store" }
        );

        if (!response.ok) {
            throw new Error(
                `${name}: HTTP ${response.status}`
            );
        }

        return response.json();
    }

    function validateConfig(c) {
        if (
            !c || !Array.isArray(c.years) ||
            !c.years.every(Number.isInteger) ||
            !c.years.includes(c.defaultYear)
        ) {
            throw new Error("Invalid year configuration");
        }
    }

    async function config({ force = false } = {}) {
        return cached("config", () => getJSON("years.json"), validateConfig, force);
    }

    function selected(c) {
        const y = Number(
            new URL(location.href).searchParams.get("year")
        );

        return c.years.includes(y) ? y : c.defaultYear;
    }

    async function getLiveData(year) {

        const url = new URL(API_URL);

        url.searchParams.set("year", year);

        // Ensure a fresh request
        url.searchParams.set("_", Date.now());

        const response = await fetch(url, {
            cache: "no-store",
            redirect: "follow",
            credentials: "omit"
        });

        if (!response.ok) {
            throw new Error(`HTTP ${response.status}`);
        }

        const data = await response.json();

        if (data.error) {
            throw new Error(data.error);
        }

        return data;
    }

    function validateData(d, year) {
        if (
            !d || d.year !== year ||
            !Array.isArray(d.houses) ||
            !Array.isArray(d.events) ||
            d.houses.length !== 4 ||
            !d.houses.every(h =>
                typeof h.house === "string" &&
                Number.isFinite(h.totalPoints) &&
                Number.isFinite(h.lostPoints)
            ) ||
            !d.events.every(e =>
                typeof e.event === "string" &&
                typeof e.house === "string" &&
                Number.isFinite(e.points)
            )
        ) {
            throw new Error("Invalid dashboard data");
        }

    }

    async function load(year, { force = false } = {}) {
        if (!Number.isInteger(year)) {
            throw new Error("Invalid year");
        }
        return cached(
            `year:${year}`,
            async () => {
                const data = await getLiveData(year);
                // Record retrieval time only after a successful API response.
                return { ...data, retrievedAt: Date.now() };
            },
            data => {
                validateData(data, year);
                if (!Number.isFinite(data.retrievedAt) || data.retrievedAt <= 0) {
                    throw new Error("Invalid retrieval timestamp");
                }
            },
            force
        );
    }

    let freshnessTimer;

    // The status element is shared by every dashboard and house page.
    function showFreshness(status, data, activeYear, errorMessage = "") {
        clearInterval(freshnessTimer);

        if (!data) {
            status.textContent = errorMessage || "Data retrieval time unavailable.";
            return;
        }

        const timestamp = Number(data.retrievedAt);
        const validTime = Number.isFinite(timestamp) && timestamp > 0;

        status.textContent = (errorMessage ? errorMessage + " " : "") +
            (validTime
                ? "Data last retrieved: " + new Date(timestamp).toLocaleString()
                : "Data retrieval time unavailable.");

        // Historical scores do not need a stale-data warning.
        if (data.year !== activeYear || !validTime) return;

        const warning = document.createElement("span");
        warning.style.cssText = "margin-inline-start:8px;color:#b91c1c;font-weight:600;font-size:inherit;";
        warning.title = "Scores may be outdated. Press Refresh Data to get the latest results.";
        status.append(warning);

        const updateWarning = () => {
            const hours = Math.floor(Math.max(0, Date.now() - timestamp) / 3600000);
            const message = hours >= 1
                ? "⚠︎ " + hours + "h+ old — refresh for latest scores."
                : "";
            // Avoid repeated screen-reader announcements and DOM updates.
            if (warning.textContent !== message) warning.textContent = message;
            warning.hidden = hours < 1;
        };

        updateWarning();
        freshnessTimer = setInterval(updateWarning, 30000);
    }

    function urlFor(path, year) {
        const url = new URL(path, location.href);
        url.searchParams.set("year", year);
        return url.href;
    }

    return {
        config,
        selected,
        load,
        showFreshness,
        urlFor
    };

})();