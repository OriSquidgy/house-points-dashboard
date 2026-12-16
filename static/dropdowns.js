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
