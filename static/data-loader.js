// Shared data access for all dashboard pages
window.HouseData = (() => {

    const API_URL = "https://script.google.com/macros/s/AKfycbxYf5dJJDZVIpbKS0S1hAZGrNLqfmth2kR1hG-vSZJSQPCbyJFqQuseYXEsdtexz-eu/exec";

    const base = new URL(
        "../data/",
        document.currentScript.src
    );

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

    async function config() {
        const c = await getJSON("years.json");

        if (
            !Array.isArray(c.years) ||
            !c.years.every(Number.isInteger) ||
            !c.years.includes(c.defaultYear)
        ) {
            throw new Error("Invalid year configuration");
        }

        return c;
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

    async function load(year) {
        if (!Number.isInteger(year)) {
            throw new Error("Invalid year");
        }

        const d = await getLiveData(year);

        if (
            d.year !== year ||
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

        return d;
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
        urlFor
    };

})();