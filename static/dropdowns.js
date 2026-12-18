// Shared accordion motion and keyboard controls for dashboard and house pages.
document.addEventListener("DOMContentLoaded", () => {
  let nextId = 0;
  const decorated = new WeakSet();
  function updateDropdowns() {
    document.querySelectorAll(".typePanel, .categoryPanel").forEach(panel => {
      const header = panel.querySelector(":scope > .typeHeader, :scope > .categoryHeader");
      const body = panel.querySelector(":scope > .typeBody, :scope > .categoryBody");
      if (!header || !body) return;
      if (!decorated.has(body)) {
        decorated.add(body);
        const content = document.createElement("div");
        content.className = "dropdown-content";
        const inner = document.createElement("div");
        inner.className = "dropdown-inner";
        while (body.firstChild) inner.append(body.firstChild);
        content.append(inner);
        body.append(content);
        body.id ||= `dropdown-body-${++nextId}`;
        header.setAttribute("role", "button");
        header.tabIndex = 0;
        header.setAttribute("aria-controls", body.id);
        const arrow = document.createElement("span");
        arrow.className = "dropdown-chevron";
        arrow.setAttribute("aria-hidden", "true");
        header.append(arrow);
        header.addEventListener("keydown", event => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            header.click();
          }
        });
      }
      const open = panel.classList.contains("open");
      header.setAttribute("aria-expanded", String(open));
      body.inert = !open;
    });
  }
  const observer = new MutationObserver(mutations => {
    if (mutations.some(m => m.type === "childList" ||
      (m.target.matches?.(".typePanel, .categoryPanel") && m.attributeName === "class"))) updateDropdowns();
  });
  observer.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ["class"] });
  updateDropdowns();
});

// Event winner colours and house-page event sorting.
document.addEventListener("DOMContentLoaded", () => {
  const colours = { Joy: "#b91c1c", Faith: "#facc15", Peace: "#1e3a8a", Hope: "#15803d" };
  function colourWinners() {
    document.querySelectorAll(".eventPanel").forEach(panel => {
      const header = panel.querySelector(":scope > .typeHeader");
      const winner = panel.querySelector(".eventRow .place-1")?.closest(".eventRow").querySelector(".eventTitle b")?.textContent.trim();
      if (!header || !colours[winner]) return;
      header.style.background = colours[winner];
      header.style.color = winner === "Faith" ? "#422e00" : "#fff";
      header.setAttribute("aria-label", header.querySelector(".title").textContent.trim() + " — won by " + winner);
      const arrow = header.querySelector(".dropdown-chevron");
      if (arrow) arrow.style.borderColor = "currentColor";
    });
  }
  new MutationObserver(colourWinners).observe(document.body, {childList:true,subtree:true});
  colourWinners();
  const accordion = document.getElementById("eventsAccordion");
  if (!accordion) return;
  const toolbar = document.createElement("div");
  toolbar.style.cssText = "display:flex;justify-content:flex-end;align-items:center;gap:10px;flex-wrap:wrap;margin:20px 0 12px";
  const label = document.createElement("label");
  label.textContent = "Filter events";
  label.htmlFor = "event-sort";
  const select = document.createElement("select");
  select.id = "event-sort";
  select.style.cssText = "font:inherit;padding:10px 14px;border:1px solid #cbd5e1;border-radius:10px;background:#fff;color:#0f172a";
  select.innerHTML = '<option value="grouped">Grouped by event type</option><option value="points">Most points won</option><option value="place">Highest placing</option>';
  toolbar.append(label, select);
  const results = document.createElement("section");
  results.setAttribute("aria-label", "Sorted event results");
  results.style.cssText = "display:none;background:#fff;border-radius:12px;padding:12px";
  accordion.before(toolbar, results);
  function renderSorted() {
    const mode = select.value;
    accordion.style.display = mode === "grouped" ? "" : "none";
    results.style.display = mode === "grouped" ? "none" : "block";
    results.replaceChildren();
    if (mode === "grouped") return;
    const events = [...accordion.querySelectorAll(".eventRow")].map(row => ({
      row,
      points: Number(row.querySelector(".eventPts")?.textContent.replace(/[^0-9.-]/g, "")) || 0,
      place: Number(row.querySelector(".badge")?.textContent.match(/[0-9]+/)?.[0]) || Infinity
    }));
    events.sort((a,b) => mode === "points" ? b.points-a.points || a.place-b.place : a.place-b.place || b.points-a.points);
    for (const {row} of events) {
      const copy = row.cloneNode(true);
      const context = document.createElement("small");
      const type = row.closest(".typePanel")?.dataset.type || "";
      const category = row.closest(".categoryPanel")?.querySelector(".categoryHeader b")?.textContent.trim() || "";
      context.textContent = [type,category].filter(Boolean).join(" · ");
      copy.querySelector(".eventTitle")?.append(context);
      results.append(copy);
    }
    if (!events.length) results.textContent = "No event results available.";
  }
  select.addEventListener("change", renderSorted);
  new MutationObserver(renderSorted).observe(accordion,{childList:true});
});
