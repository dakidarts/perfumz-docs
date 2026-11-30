(() => {
  "use strict";

  const doc = document.documentElement;
  const body = document.body;
  const root = body.dataset.root || "";
  const $ = (selector, scope = document) => scope.querySelector(selector);
  const $$ = (selector, scope = document) => Array.from(scope.querySelectorAll(selector));
  const slug = (value) =>
    value
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9\s-]/g, "")
      .replace(/\s+/g, "-")
      .replace(/-+/g, "-")
      .replace(/^-|-$/g, "");

  function uniqueId(base, used) {
    let id = base || "section";
    let index = 2;
    while (used.has(id) || document.getElementById(id)) {
      id = `${base}-${index}`;
      index += 1;
    }
    used.add(id);
    return id;
  }

  const THEME_KEY = "perfumz-docs-theme";

  function applyTheme(theme, persist) {
    const next = theme === "dark" ? "dark" : "light";
    doc.dataset.theme = next;
    if (persist) {
      try {
        localStorage.setItem(THEME_KEY, next);
      } catch {
        /* Storage can be unavailable in private or file contexts. */
      }
    }
    $$("[data-theme-toggle]").forEach((button) => {
      button.setAttribute("aria-pressed", String(next === "dark"));
      button.setAttribute("aria-label", next === "dark" ? "Switch to light theme" : "Switch to dark theme");
      button.setAttribute("title", next === "dark" ? "Switch to light theme" : "Switch to dark theme");
    });
    $$("[data-theme-label]").forEach((label) => {
      label.textContent = next === "dark" ? "Dark" : "Light";
    });
  }

  applyTheme(doc.dataset.theme || "light", false);
  $$("[data-theme-toggle]").forEach((button) => {
    button.addEventListener("click", () => {
      applyTheme(doc.dataset.theme === "dark" ? "light" : "dark", true);
    });
  });
  // Mobile navigation
  const sidebar = $("#docs-sidebar");
  const scrim = $("[data-sidebar-scrim]");
  const menuToggle = $("[data-menu-toggle]");

  function setMenu(open) {
    if (!sidebar || !menuToggle) return;
    sidebar.classList.toggle("is-open", open);
    scrim?.classList.toggle("is-open", open);
    menuToggle.setAttribute("aria-expanded", String(open));
    body.style.overflow = open ? "hidden" : "";
  }

  menuToggle?.addEventListener("click", () => {
    setMenu(!sidebar.classList.contains("is-open"));
  });
  scrim?.addEventListener("click", () => setMenu(false));
  $$("#docs-sidebar a").forEach((link) => link.addEventListener("click", () => setMenu(false)));

  // Heading anchors + table of contents
  const used = new Set();
  const headings = $$(".article h2, .article h3").filter((heading) => !heading.closest(".callout"));
  headings.forEach((heading) => {
    if (heading.id) used.add(heading.id);
    else heading.id = uniqueId(slug(heading.textContent), used);
    const anchor = document.createElement("a");
    anchor.className = "anchor";
    anchor.href = `#${heading.id}`;
    anchor.setAttribute("aria-label", "Link to this section");
    anchor.textContent = "#";
    heading.appendChild(anchor);
  });

  const tocNav = $("#toc-nav");
  if (tocNav && headings.length) {
    const tocLinks = [];
    headings.forEach((heading) => {
      const link = document.createElement("a");
      link.href = `#${heading.id}`;
      link.textContent = heading.textContent.replace(/#$/, "").trim();
      link.className = heading.tagName === "H3" ? "depth-3" : "depth-2";
      tocNav.appendChild(link);
      tocLinks.push([heading, link]);
    });

    if ("IntersectionObserver" in window) {
      const visible = new Map();
      const observer = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) visible.set(entry.target.id, entry.boundingClientRect.top);
            else visible.delete(entry.target.id);
          });
          if (!visible.size) return;
          const active = tocLinks
            .filter(([heading]) => visible.has(heading.id))
            .sort((a, b) => visible.get(a[0].id) - visible.get(b[0].id))[0];
          if (!active) return;
          tocLinks.forEach(([, link]) => link.classList.remove("is-active"));
          active[1].classList.add("is-active");
        },
        { rootMargin: "-84px 0px -64% 0px", threshold: [0, 1] }
      );
      headings.forEach((heading) => observer.observe(heading));
    }
  }

  // Reading progress
  const progress = $("[data-read-progress]");
  const syncProgress = () => {
    if (!progress) return;
    const max = doc.scrollHeight - window.innerHeight;
    progress.style.width = max > 0 ? `${Math.min(100, (window.scrollY / max) * 100)}%` : "0%";
  };
  window.addEventListener("scroll", syncProgress, { passive: true });
  window.addEventListener("resize", syncProgress);
  syncProgress();

  // Code copy buttons
  $$(".article pre").forEach((pre) => {
    const code = pre.querySelector("code");
    if (!code) return;
    const button = document.createElement("button");
    button.type = "button";
    button.className = "copy-code";
    button.textContent = "Copy";
    button.setAttribute("aria-label", "Copy code block");
    button.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(code.innerText);
        button.textContent = "Copied";
        window.setTimeout(() => (button.textContent = "Copy"), 1400);
      } catch {
        button.textContent = "Select";
      }
    });
    pre.appendChild(button);
  });

  // Search
  const dialog = $("#docs-search");
  const input = $("#docs-search-input");
  const results = $("#docs-search-results");
  const index = Array.isArray(window.DOCS_SEARCH) ? window.DOCS_SEARCH : [];
  let selected = 0;
  let currentResults = [];

  function normalize(value) {
    return value.toLowerCase().replace(/\s+/g, " ").trim();
  }

  let searchTrigger = null;

  function openSearch() {
    if (!dialog) return;
    searchTrigger = document.activeElement;
    dialog.classList.add("is-open");
    dialog.removeAttribute("hidden");
    document.body.style.overflow = "hidden";
    window.setTimeout(() => input?.focus(), 30);
    render("");
  }

  function closeSearch() {
    if (!dialog) return;
    dialog.classList.remove("is-open");
    dialog.setAttribute("hidden", "");
    document.body.style.overflow = "";
    if (searchTrigger && document.contains(searchTrigger)) searchTrigger.focus();
    searchTrigger = null;
  }

  function resultLink(item) {
    const anchor = item.anchor ? `#${item.anchor}` : "";
    return `${root}${item.path}${anchor}`;
  }

  function render(query) {
    if (!results) return;
    const q = normalize(query);
    currentResults = [];
    if (!q) {
      currentResults = index.filter((item) => item.featured).slice(0, 7);
    } else {
      const terms = q.split(" ").filter(Boolean);
      currentResults = index
        .map((item) => {
          const title = normalize(item.title);
          const text = normalize(`${item.page} ${item.description || ""} ${item.keywords || ""}`);
          let score = 0;
          terms.forEach((term) => {
            if (title === term) score += 24;
            else if (title.startsWith(term)) score += 14;
            else if (title.includes(term)) score += 9;
            if (text.includes(term)) score += 4;
          });
          return { item, score };
        })
        .filter((entry) => entry.score > 0)
        .sort((a, b) => b.score - a.score)
        .slice(0, 14)
        .map((entry) => entry.item);
    }

    selected = 0;
    results.replaceChildren();
    if (!currentResults.length) {
      const empty = document.createElement("div");
      empty.className = "search-empty";
      empty.textContent = `No documentation matches “${query}”. Try a shorter term or browse the sidebar.`;
      results.appendChild(empty);
      return;
    }
    currentResults.forEach((item, indexValue) => {
      const link = document.createElement("a");
      link.className = "search-result";
      link.id = `search-result-${indexValue}`;
      link.href = resultLink(item);
      link.dataset.index = String(indexValue);
      const top = document.createElement("div");
      top.className = "result-top";
      const title = document.createElement("strong");
      title.textContent = item.title;
      const page = document.createElement("small");
      page.textContent = item.page;
      top.append(title, page);
      const description = document.createElement("span");
      description.textContent = item.description || "";
      link.append(top, description);
      results.appendChild(link);
    });
    highlight();
  }

  function highlight() {
    const links = $$(".search-result", results);
    links.forEach((link, indexValue) => link.classList.toggle("is-selected", indexValue === selected));
    links[selected]?.scrollIntoView({ block: "nearest" });
    if (links[selected]) {
      const id = links[selected].dataset.index;
      const item = currentResults[Number(id)];
      if (item) input?.setAttribute("aria-activedescendant", `search-result-${id}`);
    }
  }

  function navigate(delta) {
    const links = $$(".search-result", results);
    if (!links.length) return;
    selected = (selected + delta + links.length) % links.length;
    highlight();
  }

  $$("[data-search-open]").forEach((button) => button.addEventListener("click", openSearch));
  $("[data-search-close]")?.addEventListener("click", closeSearch);
  dialog?.addEventListener("click", (event) => {
    if (event.target === dialog) closeSearch();
  });
  dialog?.addEventListener("keydown", (event) => {
    if (event.key !== "Tab" || !dialog.classList.contains("is-open")) return;
    const focusable = $$("input, button, a[href]", dialog).filter(
      (element) => !element.disabled && element.offsetParent !== null
    );
    if (!focusable.length) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  });
  input?.addEventListener("input", () => render(input.value));
  input?.addEventListener("keydown", (event) => {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      navigate(1);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      navigate(-1);
    } else if (event.key === "Enter") {
      const link = $$(".search-result", results)[selected];
      if (link) {
        event.preventDefault();
        window.location.href = link.href;
      }
    }
  });

  document.addEventListener("keydown", (event) => {
    const typing = ["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement?.tagName);
    if ((event.key === "/" && !typing) || ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k")) {
      event.preventDefault();
      openSearch();
    }
    if (event.key === "Escape") {
      if (dialog?.classList.contains("is-open")) closeSearch();
      else if (sidebar?.classList.contains("is-open")) setMenu(false);
    }
  });

  // Scroll-spy for the sidebar's current page is generated; add keyboard focus ring
  // to the current item only when the user starts tabbing.
  const activeNav = $(".sidebar a.is-active");
  if (activeNav) activeNav.setAttribute("aria-current", "page");

  // Back to top
  $("[data-back-to-top]")?.addEventListener("click", () => window.scrollTo({ top: 0, behavior: "smooth" }));
  $("[data-print]")?.addEventListener("click", () => window.print());
})();
