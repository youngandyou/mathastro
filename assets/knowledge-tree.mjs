import { installSounds } from "./knowledge-sounds.mjs";

// The complete Quarto listing is the source of truth, including paginated posts.
const separator = /\s*(?:>|\/|::)\s*/;
const fieldArt = new Map([
  ["Math", { color: "math", symbol: "math" }],
  ["Astronomy", { color: "astro", symbol: "astronomy" }],
  ["Physics", { color: "physics", symbol: "physics" }],
  ["Computer", { color: "cs", symbol: "computer" }]
]);
const defaultArt = { color: "generic", symbol: "generic" };
const topicSymbols = new Map([
  ["Radio Astronomy", "radio-astronomy"],
  ["Radio Software", "radio-software"],
  ["AIPS", "interferometry"],
  ["DIFMAP", "contours"],
  ["resolve", "synthesis"],
  ["Equivalence Principle", "free-fall"],
  ["General Relativity", "general-relativity"],
  ["High Energy Astrophysics", "high-energy"],
  ["Relativistic Jets", "relativistic-jets"],
  ["AGN", "agn"],
  ["Calculus", "calculus"],
  ["Linear Algebra", "linear-algebra"],
  ["Matrix Algebra", "matrix-algebra"],
  ["Analysis", "analysis"],
  ["Complex Analysis", "complex-analysis"],
  ["Abstract Algebra", "abstract-algebra"],
  ["Topology", "topology"],
  ["Differential Geometry", "differential-geometry"],
  ["Curve Theory", "curve"],
  ["Surface Theory", "differential-geometry"],
  ["Multivariable", "differential-geometry"],
  ["Vector Calculus", "linear-algebra"],
  ["Binary Algebraic Structure", "binary-operation"],
  ["Group Theory", "symmetry"],
  ["Ring Theory", "rings"],
  ["Field Theory", "field"],
  ["Tree", "tree"],
  ["Graph", "graph"],
  ["Algorithm", "route"],
  ["Network Analysis", "network"],
  ["Graph Theory", "graph-theory"],
  ["Numerical Analysis", "numerical-analysis"],
  ["Lemma", "lemma"],
  ["Thermodynamics", "thermodynamics"],
  ["Reinforcement Learning", "reinforcement-learning"],
  ["Machine Learning", "machine-learning"]
]);
const fieldPalettes = new Map([
  ["Math", ["#9ad6ff", "#8ee5e8", "#b5c8ff", "#a2e5cc", "#cde1ff", "#8ec8ff"]],
  ["Astronomy", ["#f2cd8e", "#f7dea8", "#efb99a", "#b8dff7", "#d8c5f7"]],
  ["Physics", ["#88e4dc", "#9ad6ff", "#a9eed1", "#d4e8ff"]],
  ["Computer", ["#cbb8fb", "#9ad6ff", "#a4e6dc", "#e2c5ff"]]
]);

export function currentLang() {
  try {
    if (typeof localStorage !== "undefined" && localStorage.getItem("mathastro_lang") === "en") return "en";
  } catch { /* Storage may be blocked even when the page is visible. */ }
  if (typeof document !== "undefined") {
    if (document.documentElement.classList.contains("translated-ltr") || document.body?.classList.contains("translated-ltr")) {
      return "en";
    }
    const match = document.cookie.match(/(?:^|;\s*)googtrans=\/ko\/([a-z]{2})/);
    if (match && match[1] === "en") return "en";
  }
  return "ko";
}

export function getNodeLabel(node, isEn, editorial = {}) {
  if (!isEn) return editorial.labels?.[node.key] || node.label || node.key;
  if (node.key === "Math") return "Mathematics";
  if (node.key === "Computer") return "Computer Science";
  if (node.key === "Radio Software") return "Radio Software";
  return editorial.labelsEn?.[node.key] || node.key;
}

export function buildCatalog(posts, editorial = {}) {
  const roots = new Map();
  for (const post of posts) {
    for (const category of post.categories) {
      const parts = category.split(separator).map(part => part.trim()).filter(Boolean);
      let children = roots;
      let parentNode = null;
      parts.forEach((key, index) => {
        if (!children.has(key)) children.set(key, {
          key, path: parts.slice(0, index + 1).join(" > "),
          label: editorial.labels?.[key] || key,
          parent: parentNode,
          children: new Map(), posts: new Map(), direct: new Map()
        });
        const node = children.get(key);
        node.posts.set(post.href, post);
        if (index === parts.length - 1) node.direct.set(post.href, post);
        parentNode = node;
        children = node.children;
      });
    }
  }
  return roots;
}

function sortChildren(node, editorial) {
  const order = editorial.orders?.[node.key] || [];
  const rank = key => order.includes(key) ? order.indexOf(key) : Infinity;
  return [...node.children.values()].sort((a, b) => rank(a.key) - rank(b.key)
    || a.label.localeCompare(b.label, "ko"));
}

export function orderedPosts(node) {
  // The catalog already deduplicates posts across all descendant categories.
  return [...node.posts.values()].sort((a, b) =>
    (a.date || Infinity) - (b.date || Infinity)
    || a.key.localeCompare(b.key, "en", { numeric: true }));
}

export function readPosts(elements) {
  const posts = new Map();
  for (const element of elements) {
    const link = element.querySelector("a.quarto-grid-link, .listing-title a, a.quarto-listing-link");
    const title = element.querySelector(".listing-title")?.textContent.replace(/\s+/g, " ").trim();
    const categories = [...element.querySelectorAll(".listing-category")]
      .map(category => category.textContent.trim()).filter(Boolean);
    if (!link || !title || !categories.length) continue;
    const href = link.getAttribute("href");
    const parts = decodeURIComponent(href.split(/[?#]/)[0]).split("/").filter(Boolean);
    const key = parts.at(-1) === "index.html" ? parts.at(-2) : parts.at(-1).replace(/\.html$/, "");
    posts.set(href, {
      key, href, title, categories,
      description: element.querySelector(".listing-description")?.textContent.replace(/\s+/g, " ").trim() || "",
      date: Number(element.dataset.listingDateSort) || 0
    });
  }
  return [...posts.values()];
}

const i18n = {
  ko: {
    sound: { label: "배경음악 설정", music: "배경음악", mute: "끄기", unmute: "켜기" },
    launch: {
      description: "별을 잇듯 개념을 이어 보세요. 관심 있는 별자리에서 나만의 공부 길이 시작됩니다.",
      action: "지식 여행하기",
      illustration: "도서관 입구를 둘러싼 네 별자리: 수학의 좌표 평면, 천문학의 고리 행성, 물리학의 원자, 컴퓨터 과학의 코드 기호."
    },
    exploreDeeper: "조금 더 깊이 들여다볼까요?",
    allFields: "← 전체 분야",
    changeField: "← 분야 다시 고르기",
    changeTopic: "← 주제 다시 고르기",
    pathSuffix: " 추천 학습 경로",
    readFirstPost: "첫 글부터 읽기 ↗",
    statusMap: (label, count) => `${label}, ${count}개의 글을 발행일이 이른 순서로 표시합니다.`,
    statusTopics: (label, count) => `${label}, ${count}개의 주제를 살펴보세요.`,
    atlasTitle: "지식의 별자리",
    atlasHint: "탐험하고 싶은 별자리를 골라 보세요.",
    topicsHint: "이어진 세부 별자리 가운데 탐험하고 싶은 주제를 골라 보세요.",
    mapHint: "별을 선택하거나 추천 순서에 따라 글을 읽어 보세요.",
    orderTitle: "추천 순서",
    hudIdle: "별 하나가 글 한 편입니다. 별을 누르면 글이 열립니다.",
    articles: count => `글 ${count}편`
  },
  en: {
    sound: { label: "Music settings", music: "Music", mute: "off", unmute: "on" },
    launch: {
      description: "Connect ideas like stars in a constellation. Follow a field that sparks your curiosity.",
      action: "Begin Journey",
      illustration: "Four constellations surround the library entrance: a coordinate plane for mathematics, a ringed planet for astronomy, an atom for physics, and code brackets for computer science."
    },
    exploreDeeper: "Explore deeper into topics",
    allFields: "← All Fields",
    changeField: "← Choose a different field",
    changeTopic: "← Change Topic",
    pathSuffix: " Suggested Learning Path",
    readFirstPost: "Read from first article ↗",
    statusMap: (label, count) => `${label}: displaying ${count} articles in chronological order, oldest first.`,
    statusTopics: (label, count) => `${label}: explore ${count} topics.`,
    atlasTitle: "Knowledge Constellations",
    atlasHint: "Choose a constellation to explore.",
    topicsHint: "Choose a connected sub-constellation to explore.",
    mapHint: "Select a star or follow the recommended reading order.",
    orderTitle: "Guide",
    hudIdle: "Each star represents one article. Select a star to read it.",
    articles: count => `${count} ${count === 1 ? "article" : "articles"}`
  }
};

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function svgEl(tag, attrs = {}) {
  const node = document.createElementNS("http://www.w3.org/2000/svg", tag);
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, String(value));
  return node;
}

function icon(name) {
  const svg = svgEl("svg", { viewBox: "0 0 180 108", "aria-hidden": "true" });
  const use = svgEl("use", { href: new URL("./knowledge-constellations.svg?v=4#" + name, import.meta.url).href });
  svg.append(use);
  return svg;
}

function buildConstellationEdges(points) {
  const count = points.length;
  if (count < 2) return [];
  const dist = (a, b) => Math.hypot(points[a].x - points[b].x, points[a].y - points[b].y);

  // Build an organic Euclidean Minimum Spanning Tree so the constellation adapts cleanly to any grid width.
  const visited = new Set([0]);
  const edges = [];
  const edgeKeys = new Set();
  while (visited.size < count) {
    let best = null;
    for (const u of visited) {
      for (let v = 0; v < count; v++) {
        if (visited.has(v)) continue;
        const length = dist(u, v);
        if (!best || length < best.length) best = { u, v, length };
      }
    }
    if (!best) break;
    visited.add(best.v);
    edges.push({ from: best.u, to: best.v, length: best.length, primary: true });
    edgeKeys.add(Math.min(best.u, best.v) + "-" + Math.max(best.u, best.v));
  }

  // Add a few short secondary star-chart links to evoke closed constellation asterisms.
  if (count >= 4) {
    const sortedLengths = edges.map(edge => edge.length).sort((a, b) => a - b);
    const median = sortedLengths[Math.floor(sortedLengths.length / 2)] || 0;
    const degrees = Array(count).fill(0);
    edges.forEach(edge => { degrees[edge.from]++; degrees[edge.to]++; });

    const candidates = [];
    for (let u = 0; u < count; u++) {
      for (let v = u + 1; v < count; v++) {
        const key = u + "-" + v;
        if (edgeKeys.has(key)) continue;
        const length = dist(u, v);
        if (length <= median * 1.42) candidates.push({ from: u, to: v, length });
      }
    }
    candidates.sort((a, b) => a.length - b.length);
    const maxExtra = Math.min(3, Math.max(1, Math.floor(count / 3)));
    let added = 0;
    for (const candidate of candidates) {
      if (added >= maxExtra) break;
      if (degrees[candidate.from] >= 4 || degrees[candidate.to] >= 4) continue;
      edges.push({ ...candidate, primary: false });
      degrees[candidate.from]++;
      degrees[candidate.to]++;
      added++;
    }
  }
  return edges;
}

// Sample a small, independent loop per star. Only the drawing and its label
// drift; the surrounding button stays in place for touch and keyboard input.
function setDrift(star, scale = 1) {
  const phase = Math.random() * 2 * Math.PI;
  const duration = 32 + Math.random() * 22;
  star.style.setProperty("--drift-duration", duration.toFixed(2) + "s");
  star.style.setProperty("--drift-delay", (-Math.random() * duration).toFixed(2) + "s");
  for (let i = 0; i < 4; i++) {
    const angle = phase + i * Math.PI / 2;
    const x = Math.cos(angle) * (5 + Math.random() * 4) * scale;
    const y = Math.sin(angle) * (6 + Math.random() * 5) * scale;
    star.style.setProperty("--drift-" + i, `translate(${x.toFixed(2)}%, ${y.toFixed(2)}%)`);
  }
}

// Each visit gets a new sky. Replay the same samples when fonts load or the viewport changes.
function scatterConstellation(nodes, width, height, seed, postToSubCluster) {
  function random() {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  }

  const boxes = nodes.map(node => ({
    halfWidth: node.offsetWidth / 2,
    halfHeight: node.offsetHeight / 2,
    isStar: node.hasAttribute("data-index")
  }));
  // Reserve space up front for dense maps on narrow screens.
  const area = boxes.reduce((sum, box) => sum + 4 * box.halfWidth * box.halfHeight, 0);
  height = Math.max(height, Math.ceil(area * 1.7 / width));
  const points = [];
  for (const [index, box] of boxes.entries()) {
    const { halfWidth, halfHeight, isStar } = box;
    const branch = postToSubCluster.get(Number(nodes[index].dataset.index));
    const anchor = branch === undefined ? null : points[branch + 1];
    const xMargin = halfWidth + 5;
    const yMargin = halfHeight + 5;
    if (index === 0) {
      const x = width * (postToSubCluster.size ? .23 + random() * .17 : .36 + random() * .28);
      const y = height * (.32 + random() * .36);
      points.push({
        ...box,
        x: Math.max(xMargin, Math.min(width - xMargin, x)),
        y: Math.max(yMargin, Math.min(height - yMargin, y))
      });
      continue;
    }

    let best;
    let bestScore = -1;
    let accepted = 0;
    // Give each branch several chances to find a gap near its own emblem.
    const samples = anchor ? 16 : 4;
    for (let attempt = 0; attempt < 240 && accepted < samples; attempt++) {
      const x = xMargin + random() * (width - 2 * xMargin);
      const y = yMargin + random() * (height - 2 * yMargin);

      let clearance = Infinity;
      for (const point of points) {
        const dx = Math.abs(point.x - x) - point.halfWidth - halfWidth;
        const dy = Math.abs(point.y - y) - point.halfHeight - halfHeight;
        if (dx < 2 && dy < 2) {
          clearance = -1;
          break;
        }
        clearance = Math.min(clearance, Math.hypot(Math.max(dx, 0), Math.max(dy, 0)));
      }
      if (clearance < 0) continue;
      accepted++;
      // A soft limit prevents the outer stars from lining up along the border.
      const space = Math.min(clearance, isStar ? 90 : 150);
      const score = anchor
        ? (space + 28) * (.7 + random() * .6) / (120 ** 2 + (x - anchor.x) ** 2 + (y - anchor.y) ** 2)
        : space * (.5 + random());
      if (score > bestScore) {
        best = { ...box, x, y };
        bestScore = score;
      }
    }
    // Grow only the scrollable sky when no free touch target remains.
    if (!best) {
      const x = xMargin + random() * (width - 2 * xMargin);
      best = { ...box, x, y: height + yMargin };
      height += yMargin * 2;
    }
    points.push(best);
  }
  return { points, height };
}

function button(text, className, callback) {
  const node = el("button", className, text);
  node.type = "button";
  node.addEventListener("click", callback);
  return node;
}

function createSoundControls(hero) {
  const controls = el("div", "knowledge-sound-controls");
  controls.hidden = true;
  const toggle = el("button", "knowledge-sound");
  toggle.type = "button";
  const speaker = svgEl("svg", {
    viewBox: "0 0 24 24", width: 21, height: 21, fill: "none", stroke: "currentColor",
    "stroke-width": 1.7, "stroke-linecap": "round", "stroke-linejoin": "round", "aria-hidden": "true"
  });
  speaker.append(
    svgEl("path", { d: "M3 9h4l5-4v14l-5-4H3z" }),
    svgEl("path", { class: "sound-waves", d: "M15.5 9a4.3 4.3 0 0 1 0 6M18.5 6a8.5 8.5 0 0 1 0 12" }),
    svgEl("path", { class: "sound-muted", d: "m16 10 5 5m0-5-5 5" })
  );
  toggle.append(speaker);

  const panel = el("div", "knowledge-volume-panel");
  panel.id = "knowledge-volume-panel";
  panel.hidden = true;
  toggle.setAttribute("aria-controls", panel.id);
  toggle.setAttribute("aria-expanded", "false");

  const row = el("div", "knowledge-volume-row");
  const label = el("label", "knowledge-volume-label");
  const percent = el("span", "knowledge-volume-percent");
  const mute = el("button", "knowledge-mute");
  mute.type = "button";
  mute.append(speaker.cloneNode(true));
  const slider = el("input", "knowledge-volume");
  slider.type = "range";
  slider.id = "knowledge-music-volume";
  slider.min = "0";
  slider.max = "100";
  label.htmlFor = slider.id;
  row.append(label, percent, mute, slider);
  panel.append(row);
  const music = { label, percent, mute, slider };
  controls.append(toggle, panel);
  const setSoundLabels = installSounds(hero, { controls, toggle, panel, music });
  return { controls, setSoundLabels };
}

function setup() {
  const hero = document.getElementById("knowledge-tree");
  if (!hero) return;
  const editorial = window.MathAstroKnowledge || {};
  const listing = window["quarto-listings"]?.["listing-sample-listings"];
  const elements = listing ? listing.items.map(item => item.elm)
    : document.querySelectorAll("#listing-sample-listings .list > [data-index]");
  const posts = readPosts(elements);
  const catalog = buildCatalog(posts, editorial);
  const additionalKeys = [...catalog.keys()].filter(key => !fieldArt.has(key)).sort();
  const fields = [...fieldArt.keys(), ...additionalKeys].map(key => catalog.get(key)).filter(Boolean);
  const entrance = hero.querySelector(".knowledge-entrance");
  const launch = hero.querySelector(".knowledge-launch");
  const content = hero.querySelector("#knowledge-content");
  const status = hero.querySelector(".knowledge-status");
  const { controls, setSoundLabels } = createSoundControls(hero);
  entrance.prepend(controls);
  let field = null;
  let topic = null;
  let cleanupView = null;

  function topics() {
    const nodes = sortChildren(field, editorial);
    // Keep the existing computer menu's direct access to reinforcement learning.
    return field.key === "Computer" ? nodes.map(node =>
      !node.direct.size && node.children.size === 1 ? [...node.children.values()][0] : node) : nodes;
  }

  function navigate(nextField, nextTopic = null) {
    field = nextField;
    topic = nextTopic;
    render();
    // Leave keyboard users at the beginning of the new panel, not at a removed card.
    content.focus({ preventScroll: true });
    // A long topic list can leave the replacement panel above the mobile viewport.
    if (hero.getBoundingClientRect().top < 80) {
      hero.scrollIntoView({ block: "start", behavior: "instant" });
    }
  }

  function renderFields(isEn, t) {
    const atlas = el("div", "knowledge-atlas notranslate");
    atlas.translate = false;
    atlas.lang = isEn ? "en" : "ko";
    const header = el("div", "knowledge-atlas-header");
    header.append(el("h2", "knowledge-atlas-title", t.atlasTitle), el("p", "knowledge-atlas-hint", t.atlasHint));

    const sky = el("div", "knowledge-fields");
    for (const item of fields) {
      const art = fieldArt.get(item.key) || defaultArt;
      const target = button("", "knowledge-field knowledge-color-" + art.color,
        () => navigate(item, item.children.size ? null : item));
      target.dataset.field = item.key;
      const star = el("span", "knowledge-field-star");
      setDrift(star);
      star.append(icon(art.symbol), el("span", "knowledge-field-name", getNodeLabel(item, isEn, editorial)),
        el("span", "knowledge-field-count", t.articles(item.posts.size)));
      target.append(star);
      sky.append(target);
    }
    atlas.append(header, sky);
    content.append(atlas);
  }

  function renderTopics(isEn, t) {
    const topicNodes = topics();
    const fieldInfo = fieldArt.get(field.key) || defaultArt;
    const palette = fieldPalettes.get(field.key) || ["#d4c9ff"];

    const atlas = el("div", "knowledge-atlas knowledge-topics-atlas notranslate");
    atlas.translate = false;
    atlas.lang = isEn ? "en" : "ko";

    const header = el("div", "knowledge-atlas-header knowledge-topics-header");
    const heading = el("div", "knowledge-atlas-heading");
    const fieldLabel = getNodeLabel(field, isEn, editorial);
    const hintText = !isEn && editorial.descriptions?.[field.key]
      ? editorial.descriptions[field.key]
      : t.topicsHint;
    heading.append(
      el("p", "knowledge-atlas-eyebrow", t.exploreDeeper),
      el("h2", "knowledge-atlas-title", fieldLabel),
      el("p", "knowledge-atlas-hint", hintText)
    );
    header.append(heading, button(t.changeField, "knowledge-back knowledge-atlas-back", () => navigate(null)));

    const sky = el("div", "knowledge-topics-sky");
    const web = svgEl("svg", { class: "knowledge-constellation-web", "aria-hidden": "true" });
    const cards = el("div", "knowledge-topics");
    const cols = topicNodes.length <= 4 ? Math.max(1, topicNodes.length)
      : topicNodes.length <= 6 ? 3 : 4;
    cards.style.setProperty("--topic-cols", String(cols));
    cards.dataset.count = String(topicNodes.length);

    const buttons = [];
    let activeIndex = -1;

    function syncActiveEdges() {
      web.querySelectorAll("[data-from]").forEach(node => {
        const isHit = activeIndex >= 0 && (Number(node.dataset.from) === activeIndex || Number(node.dataset.to) === activeIndex);
        node.classList.toggle("is-active", isHit);
      });
    }

    topicNodes.forEach((node, index) => {
      const symbol = topicSymbols.get(node.key) || fieldInfo.symbol || "generic";
      const tint = palette[index % palette.length];
      const card = button("", "knowledge-topic", () => navigate(field, node));
      card.dataset.topic = node.path;
      card.style.setProperty("--starlight", tint);
      if (!isEn && editorial.descriptions?.[node.key]) card.title = editorial.descriptions[node.key];

      const star = el("span", "knowledge-field-star knowledge-topic-star");
      setDrift(star);
      const topicName = getNodeLabel(node, isEn, editorial);
      star.append(
        icon(symbol),
        el("span", "knowledge-field-name knowledge-topic-name", topicName),
        el("span", "knowledge-field-count knowledge-topic-count", t.articles(node.posts.size))
      );
      card.append(star);

      const activate = () => { activeIndex = index; syncActiveEdges(); };
      const deactivate = () => { if (activeIndex === index) { activeIndex = -1; syncActiveEdges(); } };
      card.addEventListener("mouseenter", activate);
      card.addEventListener("mouseleave", deactivate);
      card.addEventListener("focus", activate);
      card.addEventListener("blur", deactivate);

      buttons.push(card);
      cards.append(card);
    });

    sky.append(web, cards);
    atlas.append(header, sky);
    content.append(atlas);

    function drawConstellationWeb() {
      const skyRect = sky.getBoundingClientRect();
      if (!skyRect.width || !skyRect.height) return;
      web.setAttribute("viewBox", `0 0 ${skyRect.width.toFixed(1)} ${skyRect.height.toFixed(1)}`);
      web.replaceChildren();

      // Anchor lines to the stationary button frames so gentle star drift never causes jitter.
      const points = buttons.map(btn => {
        const rect = btn.getBoundingClientRect();
        return {
          x: rect.left - skyRect.left + rect.width / 2,
          y: rect.top - skyRect.top + rect.height * 0.42
        };
      });

      if (points.length === 1) {
        const p = points[0];
        const spanX = Math.min(180, skyRect.width * 0.34);
        const spanY = Math.min(82, skyRect.height * 0.28);
        const satellites = [
          { x: p.x - spanX, y: p.y - spanY * 0.65 },
          { x: p.x - spanX * 0.68, y: p.y + spanY * 0.85 },
          { x: p.x + spanX * 0.88, y: p.y - spanY * 0.78 },
          { x: p.x + spanX, y: p.y + spanY * 0.55 }
        ];
        satellites.forEach((sat, idx) => {
          const dx = sat.x - p.x;
          const dy = sat.y - p.y;
          const dist = Math.hypot(dx, dy) || 1;
          const trim = Math.min(44, dist * 0.34);
          web.append(
            svgEl("line", {
              class: "knowledge-constellation-edge" + (idx % 2 ? " is-secondary" : ""),
              "data-from": 0,
              "data-to": -1,
              x1: (p.x + (dx / dist) * trim).toFixed(1),
              y1: (p.y + (dy / dist) * trim).toFixed(1),
              x2: sat.x.toFixed(1),
              y2: sat.y.toFixed(1)
            }),
            svgEl("circle", {
              class: "knowledge-constellation-waypoint",
              "data-from": 0,
              "data-to": -1,
              cx: sat.x.toFixed(1),
              cy: sat.y.toFixed(1),
              r: idx % 2 ? "2.1" : "2.7"
            })
          );
        });
        syncActiveEdges();
        return;
      }

      const edges = buildConstellationEdges(points);
      for (const edge of edges) {
        const a = points[edge.from];
        const b = points[edge.to];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dist = Math.hypot(dx, dy);
        if (dist < 12) continue;
        const trim = Math.min(44, dist * 0.27);
        const ux = dx / dist;
        const uy = dy / dist;
        const x1 = a.x + ux * trim;
        const y1 = a.y + uy * trim;
        const x2 = b.x - ux * trim;
        const y2 = b.y - uy * trim;

        web.append(
          svgEl("line", {
            class: "knowledge-constellation-edge" + (edge.primary ? "" : " is-secondary"),
            "data-from": edge.from,
            "data-to": edge.to,
            x1: x1.toFixed(1),
            y1: y1.toFixed(1),
            x2: x2.toFixed(1),
            y2: y2.toFixed(1)
          }),
          svgEl("circle", {
            class: "knowledge-constellation-waypoint",
            "data-from": edge.from,
            "data-to": edge.to,
            cx: x1.toFixed(1),
            cy: y1.toFixed(1),
            r: edge.primary ? "2.2" : "1.6"
          }),
          svgEl("circle", {
            class: "knowledge-constellation-waypoint",
            "data-from": edge.from,
            "data-to": edge.to,
            cx: x2.toFixed(1),
            cy: y2.toFixed(1),
            r: edge.primary ? "2.2" : "1.6"
          })
        );

        if (edge.primary && dist > 190) {
          web.append(svgEl("circle", {
            class: "knowledge-constellation-waypoint is-mid",
            "data-from": edge.from,
            "data-to": edge.to,
            cx: ((x1 + x2) / 2).toFixed(1),
            cy: ((y1 + y2) / 2).toFixed(1),
            r: "1.6"
          }));
        }
      }
      syncActiveEdges();
    }

    let frame = requestAnimationFrame(drawConstellationWeb);
    let observer = null;
    const scheduleDraw = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(drawConstellationWeb);
    };
    if (typeof ResizeObserver !== "undefined") {
      observer = new ResizeObserver(scheduleDraw);
      observer.observe(sky);
    } else {
      window.addEventListener("resize", scheduleDraw);
    }
    cleanupView = () => {
      cancelAnimationFrame(frame);
      if (observer) observer.disconnect();
      else window.removeEventListener("resize", scheduleDraw);
    };
  }

  function renderMap(isEn, t) {
    const ordered = orderedPosts(topic);
    const fieldInfo = fieldArt.get(field.key) || defaultArt;
    const palette = fieldPalettes.get(field.key) || ["#d4c9ff"];
    const topicLabel = getNodeLabel(topic, isEn, editorial);
    const fieldLabel = getNodeLabel(field, isEn, editorial);
    const hubSymbol = topicSymbols.get(topic.key) || fieldInfo.symbol || "generic";

    const atlas = el("div", "knowledge-atlas knowledge-map-atlas notranslate");
    atlas.translate = false;
    atlas.lang = isEn ? "en" : "ko";

    // Header with hierarchical breadcrumb back navigation
    const header = el("div", "knowledge-atlas-header knowledge-map-header");
    const heading = el("div", "knowledge-atlas-heading");
    const parentTopic = topic.parent && topic.parent !== field ? topic.parent : null;
    const parentLabel = parentTopic ? getNodeLabel(parentTopic, isEn, editorial) : fieldLabel;
    const eyebrowText = topic !== field
      ? `${parentLabel} · ${t.articles(ordered.length)}`
      : t.articles(ordered.length);
    const hintText = !isEn && editorial.descriptions?.[topic.key]
      ? editorial.descriptions[topic.key]
      : t.mapHint;
    heading.append(
      el("p", "knowledge-atlas-eyebrow", eyebrowText),
      el("h2", "knowledge-atlas-title", topicLabel),
      el("p", "knowledge-atlas-hint", hintText)
    );

    const nav = el("div", "knowledge-map-nav");
    if (parentTopic) {
      nav.append(button(`← ${parentLabel}`, "knowledge-back knowledge-atlas-back", () => navigate(field, parentTopic)));
    } else if (topic !== field) {
      nav.append(button(t.changeTopic, "knowledge-back knowledge-atlas-back", () => navigate(field)));
    }
    const actions = el("div", "knowledge-map-actions");
    actions.append(button(t.allFields, "knowledge-back knowledge-atlas-back", () => navigate(null)));
    if (ordered.length) {
      const start = el("a", "knowledge-start", t.readFirstPost);
      start.href = ordered[0].href;
      actions.append(start);
    }
    nav.append(actions);
    header.append(heading, nav);

    // Build index lookup for direct posts vs. child sub-branches
    const indexByHref = new Map(ordered.map((post, i) => [post.href, i]));
    const childNodes = sortChildren(topic, editorial);
    const subClusters = childNodes.map((child, i) => {
      const postIndices = [...child.posts.keys()]
        .map(href => indexByHref.get(href))
        .filter(i => i !== undefined);
      return { node: child, postIndices, tint: palette[(i + 3) % palette.length] };
    }).filter(branch => branch.postIndices.length > 0);

    const layout = el("div", "knowledge-map-layout");
    layout.setAttribute("role", "region");
    layout.setAttribute("aria-label", topicLabel + t.pathSuffix);
    layout.tabIndex = 0;

    const cosmos = el("div", "knowledge-map-cosmos");
    const sky = el("div", "knowledge-map-sky");

    const web = svgEl("svg", { class: "knowledge-map-web", "aria-hidden": "true" });

    // Central topic emblem hub (positioned dynamically by layout)
    const hub = el("div", "knowledge-map-hub");
    hub.setAttribute("aria-hidden", "true");
    const hubCore = el("div", "knowledge-map-hub-core");
    hubCore.append(
      icon(hubSymbol),
      el("span", "knowledge-map-hub-title", topicLabel),
      el("span", "knowledge-map-hub-count", t.articles(ordered.length))
    );
    hub.append(hubCore);

    const articleField = el("div", "knowledge-article-field");

    // Bottom HUD bar inside the left 90% cosmic area
    const hud = el("div", "knowledge-map-hud");
    hud.setAttribute("aria-live", "polite");
    const hudBadge = el("span", "knowledge-hud-badge");
    const hudTitle = el("span", "knowledge-hud-title");
    const hudDesc = el("span", "knowledge-hud-desc");
    hud.append(hudBadge, hudTitle, hudDesc);

    // Right 10% editorial recommended order rail
    // Quarto positions native asides in the page margin, outside this grid.
    const rail = el("div", "knowledge-order-rail");
    rail.setAttribute("role", "complementary");
    rail.setAttribute("aria-label", t.orderTitle);
    const railScroll = el("div", "knowledge-order-scroll");
    const railHeader = el("div", "knowledge-order-header");
    railHeader.append(el("strong", "knowledge-order-title", t.orderTitle));
    const railList = el("div", "knowledge-order-list");
    railScroll.append(railHeader, railList);
    rail.append(railScroll);

    const itemsMeta = [];
    const starNodes = new Map();
    const railNodes = [];
    const subNodes = [];
    const postToSubCluster = new Map();

    subClusters.forEach((cluster, subIdx) => {
      cluster.postIndices.forEach(idx => postToSubCluster.set(idx, subIdx));
    });

    // Render sub-constellation cluster nodes (clickable to explore deeper)
    subClusters.forEach((cluster, subIdx) => {
      const subLabel = getNodeLabel(cluster.node, isEn, editorial);
      const subSymbol = topicSymbols.get(cluster.node.key) || "generic";
      const subBtn = button("", "knowledge-subcluster-node",
        () => navigate(field, cluster.node));
      subBtn.dataset.subcluster = String(subIdx);
      subBtn.style.setProperty("--starlight", cluster.tint);
      if (!isEn && editorial.descriptions?.[cluster.node.key]) {
        subBtn.title = editorial.descriptions[cluster.node.key];
      }

      const drift = el("span", "knowledge-field-star knowledge-subcluster-drift");
      setDrift(drift, 0.45);
      drift.append(
        icon(subSymbol),
        el("span", "knowledge-subcluster-name", subLabel),
        el("span", "knowledge-subcluster-meta", `${t.articles(cluster.node.posts.size)} ↗`)
      );
      subBtn.append(drift);
      subNodes.push(subBtn);
    });

    const items = el("ol", "knowledge-order-items");
    ordered.forEach((post, index) => {
      const numText = String(index + 1).padStart(2, "0");
      const subClusterIndex = postToSubCluster.get(index) ?? -1;
      const leaf = post.categories.find(path => path === topic.path || path.startsWith(topic.path + " > "))
        ?.split(separator).at(-1);
      const leafLabel = leaf && leaf !== topic.key
        ? (isEn ? (leaf === "Math" ? "Mathematics" : leaf) : (editorial.labels?.[leaf] || leaf))
        : "";

      const meta = {
        index,
        numText,
        color: subClusters[subClusterIndex]?.tint ?? palette[0],
        title: post.title,
        leafLabel,
        description: post.description || "",
        subClusterIndex
      };
      itemsMeta.push(meta);

      const starLink = el("a", "knowledge-article-star");
      starLink.href = post.href;
      starLink.dataset.index = String(index);
      starLink.setAttribute("aria-label", post.title);
      starLink.title = post.title;
      starLink.style.setProperty("--starlight", meta.color);
      starLink.style.setProperty("--spark-size", (.75 + Math.random() * .44).toFixed(2) + "rem");
      const drift = el("span", "knowledge-field-star knowledge-article-drift");
      setDrift(drift, 0.6);
      drift.append(el("span", "knowledge-article-spark"));
      starLink.append(drift);
      articleField.append(starLink);
      starNodes.set(index, starLink);

      const li = el("li");
      const railLink = el("a", "knowledge-order-item");
      railLink.href = post.href;
      railLink.dataset.index = String(index);
      railLink.style.setProperty("--starlight", meta.color);
      railLink.title = `${numText}. ${post.title}` + (post.description ? `\n${post.description}` : "");
      const dot = el("span", "knowledge-order-dot");
      dot.setAttribute("aria-hidden", "true");
      railLink.append(
        dot,
        el("span", "knowledge-order-num", numText),
        el("span", "knowledge-order-text", post.title)
      );
      li.append(railLink);
      items.append(li);
      railNodes.push(railLink);
    });
    railList.append(items);

    let activeIndex = -1;
    let activeSub = -1;

    function updateHud(idx, subIdx = -1) {
      if (subIdx >= 0 && subClusters[subIdx]) {
        const cluster = subClusters[subIdx];
        const subLabel = getNodeLabel(cluster.node, isEn, editorial);
        hud.classList.add("is-preview");
        hud.style.setProperty("--hud-accent", cluster.tint);
        hudBadge.textContent = `${subLabel} · ${t.articles(cluster.node.posts.size)}`;
        hudTitle.textContent = isEn
          ? `Click to explore the ${subLabel} constellation`
          : `${subLabel} 별자리로 더 깊이 들어가기 ↗`;
        hudDesc.textContent = !isEn && editorial.descriptions?.[cluster.node.key]
          ? editorial.descriptions[cluster.node.key]
          : "";
        return;
      }
      if (idx < 0 || !itemsMeta[idx]) {
        hud.classList.remove("is-preview");
        hudBadge.textContent = topicLabel;
        hudTitle.textContent = t.hudIdle;
        hudDesc.textContent = "";
        return;
      }
      const m = itemsMeta[idx];
      hud.classList.add("is-preview");
      hud.style.setProperty("--hud-accent", m.color);
      hudBadge.textContent = m.numText + (m.leafLabel ? ` · ${m.leafLabel}` : "");
      hudTitle.textContent = m.title;
      hudDesc.textContent = m.description;
    }

    function syncHighlights() {
      const targetSub = activeSub >= 0 ? activeSub
        : (activeIndex >= 0 ? itemsMeta[activeIndex]?.subClusterIndex ?? -1 : -1);

      starNodes.forEach((node, i) => {
        const isHit = i === activeIndex || (activeSub >= 0 && itemsMeta[i]?.subClusterIndex === activeSub);
        node.classList.toggle("is-active", isHit);
      });
      subNodes.forEach((node, sIdx) => {
        node.classList.toggle("is-active", sIdx === targetSub);
      });
      railNodes.forEach((node, i) => {
        const isHit = i === activeIndex || (activeSub >= 0 && itemsMeta[i]?.subClusterIndex === activeSub);
        node.classList.toggle("is-active", isHit);
      });
      web.querySelectorAll("[data-from], [data-sub]").forEach(edge => {
        const byPost = activeIndex >= 0
          && (Number(edge.dataset.from) === activeIndex || Number(edge.dataset.to) === activeIndex);
        const bySub = targetSub >= 0 && Number(edge.dataset.sub) === targetSub;
        edge.classList.toggle("is-active", Boolean(byPost || bySub));
      });
      updateHud(activeIndex, activeSub);
    }

    function setActivePost(idx, source) {
      activeSub = -1;
      activeIndex = idx;
      syncHighlights();
      if (idx >= 0 && source === "sky" && railNodes[idx]) {
        const target = railNodes[idx];
        const listRect = railList.getBoundingClientRect();
        const itemRect = target.getBoundingClientRect();
        if (itemRect.top < listRect.top || itemRect.bottom > listRect.bottom) {
          const offset = railList.scrollTop + itemRect.top - listRect.top
            + (itemRect.height - listRect.height) / 2;
          railList.scrollTo({ top: Math.max(0, offset), behavior: "smooth" });
        }
      }
    }

    function setActiveSub(subIdx) {
      activeIndex = -1;
      activeSub = subIdx;
      syncHighlights();
    }

    starNodes.forEach((node, i) => {
      node.addEventListener("mouseenter", () => setActivePost(i, "sky"));
      node.addEventListener("mouseleave", () => { if (activeIndex === i) setActivePost(-1, "sky"); });
      node.addEventListener("focus", () => setActivePost(i, "sky"));
      node.addEventListener("blur", () => { if (activeIndex === i) setActivePost(-1, "sky"); });
    });

    subNodes.forEach((node, sIdx) => {
      node.addEventListener("mouseenter", () => setActiveSub(sIdx));
      node.addEventListener("mouseleave", () => { if (activeSub === sIdx) setActiveSub(-1); });
      node.addEventListener("focus", () => setActiveSub(sIdx));
      node.addEventListener("blur", () => { if (activeSub === sIdx) setActiveSub(-1); });
    });

    railNodes.forEach((node, i) => {
      node.addEventListener("mouseenter", () => setActivePost(i, "rail"));
      node.addEventListener("mouseleave", () => { if (activeIndex === i) setActivePost(-1, "rail"); });
      node.addEventListener("focus", () => setActivePost(i, "rail"));
      node.addEventListener("blur", () => { if (activeIndex === i) setActivePost(-1, "rail"); });
    });

    updateHud(-1);

    sky.append(web, hub, ...subNodes, articleField);
    cosmos.append(sky, hud);
    layout.append(cosmos, rail);

    atlas.append(header, layout);
    content.append(atlas);

    const seed = Math.floor(Math.random() * 4294967296);
    // Place small branches first without changing keyboard or reading order.
    const branchSize = item => subClusters[item.subClusterIndex]?.postIndices.length ?? Infinity;
    const stars = [...itemsMeta].sort((a, b) => branchSize(a) - branchSize(b));
    const nodes = [hub, ...subNodes, ...stars.map(item => starNodes.get(item.index))];

    function drawMapWeb() {
      const width = sky.clientWidth;
      if (!width) return;
      sky.style.removeProperty("min-height");
      const available = sky.clientHeight;
      const { points, height } = scatterConstellation(nodes, width, available, seed, postToSubCluster);
      if (height > available) sky.style.minHeight = height + "px";

      points.forEach((point, i) => {
        const node = nodes[i];
        node.style.left = point.x + "px";
        node.style.top = point.y + "px";
      });

      // Stop each segment at the emblem's edge so it never crosses the title.
      function inset(point, ux, uy) {
        if (point.isStar) return 8;
        return Math.min(point.halfWidth / Math.abs(ux), point.halfHeight / Math.abs(uy)) * .92;
      }
      web.setAttribute("viewBox", `0 0 ${width} ${height}`);
      web.replaceChildren();
      for (const { from, to, length, primary } of buildConstellationEdges(points)) {
        const a = points[from];
        const b = points[to];
        const ux = (b.x - a.x) / length;
        const uy = (b.y - a.y) / length;
        const start = inset(a, ux, uy);
        const end = inset(b, ux, uy);
        if (length <= start + end) continue;
        const line = svgEl("line", {
          class: "knowledge-constellation-edge" + (primary ? "" : " is-secondary"),
          "data-from": nodes[from].dataset.index ?? -1,
          "data-to": nodes[to].dataset.index ?? -1,
          x1: a.x + ux * start, y1: a.y + uy * start,
          x2: b.x - ux * end, y2: b.y - uy * end
        });
        const firstBranch = postToSubCluster.get(Number(line.dataset.from));
        const sub = nodes[from].dataset.subcluster ?? nodes[to].dataset.subcluster;
        if (sub !== undefined) line.dataset.sub = sub;
        else if (firstBranch !== undefined && firstBranch === postToSubCluster.get(Number(line.dataset.to))) {
          line.dataset.sub = String(firstBranch);
        }
        web.append(line);
      }
      syncHighlights();
    }

    let frame = requestAnimationFrame(drawMapWeb);
    let observer = null;
    const scheduleDraw = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(drawMapWeb);
    };
    if (typeof ResizeObserver !== "undefined") {
      observer = new ResizeObserver(scheduleDraw);
      observer.observe(sky);
      observer.observe(hub);
      subNodes.forEach(node => observer.observe(node));
    } else {
      window.addEventListener("resize", scheduleDraw);
    }
    cleanupView = () => {
      cancelAnimationFrame(frame);
      if (observer) observer.disconnect();
      else window.removeEventListener("resize", scheduleDraw);
    };
  }

  function updateLaunchTexts() {
    const lang = currentLang();
    setSoundLabels?.(i18n[lang].sound);
    const t = i18n[lang].launch;
    entrance.lang = lang;
    entrance.querySelectorAll("[data-launch-text]").forEach(node => {
      node.textContent = t[node.dataset.launchText];
    });
    entrance.querySelector(".knowledge-entrance-scene img").alt = t.illustration;
  }

  function render() {
    cleanupView?.();
    cleanupView = null;
    const isEn = currentLang() === "en";
    const t = i18n[isEn ? "en" : "ko"];
    content.replaceChildren();
    hero.dataset.view = topic ? "map" : field ? "topics" : "fields";
    hero.className = "knowledge-tree" + (field ? " knowledge-color-" + (fieldArt.get(field.key) || defaultArt).color : "");
    if (topic) renderMap(isEn, t);
    else if (field) renderTopics(isEn, t);
    else renderFields(isEn, t);
    content.querySelector(".knowledge-atlas-header").prepend(controls);

    const fieldLabel = field ? getNodeLabel(field, isEn, editorial) : "";
    const topicLabel = topic ? getNodeLabel(topic, isEn, editorial) : "";
    status.textContent = topic ? t.statusMap(topicLabel, topic.posts.size)
      : field ? t.statusTopics(fieldLabel, topics().length) : t.atlasHint;
  }

  launch.setAttribute("aria-controls", content.id);
  launch.addEventListener("click", event => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.defaultPrevented) return;
    event.preventDefault();
    entrance.inert = true;
    content.hidden = false;
    navigate(null);
  });

  function updateLanguage() {
    updateLaunchTexts();
    if (!content.hidden) render();
  }
  window.addEventListener("mathastro-lang-changed", updateLanguage);
  window.addEventListener("storage", e => {
    if (e.key === "mathastro_lang") updateLanguage();
  });
  updateLanguage();
}

if (typeof document !== "undefined") {
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", setup);
  else setup();
}
