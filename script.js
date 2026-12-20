"use strict";

const THEME_KEY = "lead-theme";

// Topic sections, in page order. `icon` is fixed markup from this file, never from data.
const SECTIONS = [
  {
    key: "india",
    label: "India",
    icon: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a15 15 0 0 1 0 18a15 15 0 0 1 0-18"/>',
  },
  {
    key: "ai-tech",
    label: "AI & Tech",
    icon: '<rect x="7" y="7" width="10" height="10" rx="2.5"/><path d="M10 3v4M14 3v4M10 17v4M14 17v4M3 10h4M3 14h4M17 10h4M17 14h4"/>',
  },
  {
    key: "sports",
    label: "Indian Sport",
    icon: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="3.2"/><path d="M12 3v5.8M12 15.2V21M3 12h5.8M15.2 12H21"/>',
  },
  {
    key: "science",
    label: "Science",
    icon: '<path d="M9 3h6M10 3v5.2L4.9 16.9A3 3 0 0 0 7.5 21h9a3 3 0 0 0 2.6-4.1L14 8.2V3"/><path d="M7.5 14h9"/>',
  },
  {
    key: "startups",
    label: "Startups",
    icon: '<circle cx="12" cy="12" r="9"/><path d="M12 16.5V8m0 0l-3.6 3.6M12 8l3.6 3.6"/>',
  },
];

const INDEX_PATH = "data/index.json";

// One line per topic, shown on topics.html.
const TOPIC_NOTES = {
  india: "Government, courts, states and the things that reach your street.",
  "ai-tech": "AI models, chips, platforms and the policy around them.",
  sports: "Cricket, hockey, athletics and the rest of Indian sport.",
  science: "Space, health, climate and research from Indian labs.",
  startups: "Funding, founders and the companies being built right now.",
};

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

/* Theme */

function currentTheme() {
  return document.documentElement.dataset.theme === "dark" ? "dark" : "light";
}

function applyTheme(theme) {
  document.documentElement.dataset.theme = theme;

  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute("content", theme === "dark" ? "#0a0c10" : "#ffffff");

  const button = document.getElementById("theme-toggle");
  if (!button) return;
  button.setAttribute("aria-label", "Switch to " + (theme === "dark" ? "light" : "dark") + " theme");
  button.setAttribute("aria-pressed", theme === "dark" ? "true" : "false");
}

function initTheme() {
  applyTheme(currentTheme());

  const button = document.getElementById("theme-toggle");
  if (!button) return;

  button.addEventListener("click", () => {
    const next = currentTheme() === "dark" ? "light" : "dark";
    applyTheme(next);
    try {
      localStorage.setItem(THEME_KEY, next);
    } catch (error) {
      // Storage can be blocked; the theme still changes for this page view.
    }
  });
}

/* Mobile */

function initLinkGuards() {
  // A long press on a link should not open the browser's link menu. Desktop
  // right-click keeps working, so links can still be copied or opened in a tab.
  document.addEventListener("contextmenu", (event) => {
    if (!window.matchMedia("(hover: none)").matches) return;
    const link = event.target && event.target.closest ? event.target.closest("a") : null;
    if (link) event.preventDefault();
  });
}

/* Data */

function editionPath(date) {
  return "data/editions/" + date + ".json";
}

async function loadJSON(path) {
  const response = await fetch(path, { cache: "no-cache" });
  if (!response.ok) {
    throw new Error(path + " returned HTTP " + response.status);
  }
  return response.json();
}

async function loadEditionDates() {
  const index = await loadJSON(INDEX_PATH);
  const dates = Array.isArray(index.editions) ? index.editions : [];
  return dates.filter((date) => DATE_PATTERN.test(date)).sort().reverse();
}

/* Formatting */

function parseDate(date) {
  const parts = date.split("-").map(Number);
  return new Date(parts[0], parts[1] - 1, parts[2]);
}

function formatDate(date) {
  if (!DATE_PATTERN.test(date || "")) return "";
  return parseDate(date).toLocaleDateString("en-IN", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

function formatShortDate(date) {
  if (!DATE_PATTERN.test(date || "")) return "";
  return parseDate(date).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function formatTime(value) {
  const time = new Date(value);
  if (Number.isNaN(time.getTime())) return "";
  const clock = time.toLocaleTimeString("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: "Asia/Kolkata",
  });
  return clock + " IST";
}

/* DOM helpers */

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}

function icon(markup) {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("class", "icon");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("fill", "none");
  svg.setAttribute("stroke", "currentColor");
  svg.setAttribute("stroke-width", "1.7");
  svg.setAttribute("stroke-linecap", "round");
  svg.setAttribute("stroke-linejoin", "round");
  svg.innerHTML = markup;
  return svg;
}

/* Stories */

function isStory(story) {
  return Boolean(
    story &&
      typeof story.title === "string" &&
      story.title.trim() &&
      typeof story.url === "string" &&
      /^https?:\/\//i.test(story.url)
  );
}

function usableStories(list) {
  return Array.isArray(list) ? list.filter(isStory) : [];
}

function storyTitle(story, className, tag) {
  const heading = element(tag || "h3", className);
  const link = element("a", null, story.title);
  link.href = story.url;
  link.target = "_blank";
  link.rel = "noopener";
  heading.append(link);
  return heading;
}

function storyMeta(story) {
  const meta = element("p", "story-meta");
  if (story.source) meta.append(element("span", null, story.source));
  const clock = story.publishedAt ? formatTime(story.publishedAt) : "";
  if (clock) {
    const time = element("time", null, clock);
    time.setAttribute("datetime", story.publishedAt);
    meta.append(time);
  }
  return meta.childElementCount ? meta : null;
}

function thumb(story) {
  const src =
    typeof story.image === "string" && /^https?:\/\//i.test(story.image) ? story.image : "";
  if (!src) return null;

  const link = element("a", "thumb");
  link.href = story.url;
  link.tabIndex = -1;
  link.setAttribute("aria-hidden", "true");

  const image = element("img");
  image.src = src;
  image.alt = "";
  image.loading = "lazy";
  image.decoding = "async";
  // Ask the host for the file without a referrer. If it refuses, try the
  // backup picture once, then drop the frame rather than show a broken image.
  image.referrerPolicy = "no-referrer";
  let triedBackup = false;
  image.addEventListener("error", () => {
    const backup = typeof story.imageFallback === "string" ? story.imageFallback : "";
    if (!triedBackup && backup && backup !== image.src) {
      triedBackup = true;
      image.src = backup;
      return;
    }
    link.remove();
  });
  link.append(image);

  return link;
}

function heroCard(story) {
  const article = element("article", "hero");
  const picture = thumb(story);
  if (picture) article.append(picture);

  const body = element("div", "hero-body");
  body.append(storyTitle(story, "hero-title", "h2"));
  if (story.summary) body.append(element("p", "hero-summary", story.summary));
  const meta = storyMeta(story);
  if (meta) body.append(meta);

  article.append(body);
  return article;
}

function cardStory(story) {
  const article = element("article", "card-story");
  const picture = thumb(story);
  if (picture) article.append(picture);

  const body = element("div", "card-body");
  body.append(storyTitle(story, "card-title", "h3"));
  const meta = storyMeta(story);
  if (meta) body.append(meta);

  article.append(body);
  return article;
}

function wideStory(story) {
  const article = element("article", "wide");
  const picture = thumb(story);
  if (picture) article.append(picture);

  const body = element("div", "wide-body");
  body.append(storyTitle(story, "wide-title", "h3"));
  if (story.summary) body.append(element("p", "wide-summary", story.summary));
  const meta = storyMeta(story);
  if (meta) body.append(meta);

  article.append(body);
  return article;
}

function cardsGrid(stories) {
  const grid = element("div", "cards");
  stories.forEach((story) => grid.append(cardStory(story)));
  return grid;
}

function widesList(stories) {
  const list = element("div", "wides");
  stories.forEach((story) => list.append(wideStory(story)));
  return list;
}

function sectionBlock(section, stories) {
  const block = element("section", "block");
  const head = element("div", "block-head section-head");
  const title = element("h2", "block-title");
  title.append(icon(section.icon), element("span", null, section.label));

  head.append(title);
  head.append(
    element("span", "block-meta", stories.length + (stories.length === 1 ? " story" : " stories"))
  );
  block.append(head);

  block.append(cardsGrid(stories.slice(0, 3)));
  if (stories.length > 3) block.append(widesList(stories.slice(3)));

  return block;
}

/* Skeleton loading */

function skeletonCard() {
  const card = element("div", "card-story skeleton-card");

  const body = element("div", "card-body");
  body.append(element("div", "skeleton sk-title"), element("div", "skeleton sk-line sk-short"));
  card.append(body);

  return card;
}

function skeletonHero() {
  const card = element("div", "hero skeleton-card");

  const body = element("div", "hero-body");
  body.append(
    element("div", "skeleton sk-hero"),
    element("div", "skeleton sk-line"),
    element("div", "skeleton sk-line sk-short")
  );
  card.append(body);

  return card;
}

function skeletonRow() {
  const row = element("li", "edition-row");
  const card = element("div", "skeleton-card");
  card.append(element("div", "skeleton sk-date"), element("div", "skeleton sk-title sk-short"));
  row.append(card);
  return row;
}

function showSkeleton() {
  const lead = document.getElementById("today-lead");
  const stories = document.getElementById("today-stories");
  const list = document.getElementById("editions");
  const date = document.getElementById("edition-date");

  if (lead) lead.replaceChildren(skeletonHero());

  if (stories) {
    const grid = element("div", "cards");
    grid.append(skeletonCard(), skeletonCard(), skeletonCard());
    stories.replaceChildren(grid);
  }

  if (list) list.replaceChildren(skeletonRow(), skeletonRow(), skeletonRow(), skeletonRow());
  if (date) date.replaceChildren(element("span", "skeleton sk-date"));
}

function clearSkeletons() {
  ["today-lead", "today-stories", "sections", "editions", "edition-date"].forEach((id) => {
    const node = document.getElementById(id);
    if (node) node.replaceChildren();
  });
}

/* Rendering */

function showNotice(message, retry) {
  clearSkeletons();
  const notice = document.getElementById("notice");
  notice.replaceChildren(document.createTextNode(message));

  if (typeof retry === "function") {
    const button = element("button", "button", "Try again");
    button.type = "button";
    button.addEventListener("click", () => {
      notice.hidden = true;
      retry();
    });
    notice.append(button);
  }

  notice.hidden = false;
}

function renderEdition(edition) {
  clearSkeletons();

  const dateLabel = formatDate(edition.date);
  const updated = formatTime(edition.updatedAt);
  const dateLine = document.getElementById("edition-date");
  const dateNode = element("time", null, dateLabel);
  dateNode.setAttribute("datetime", edition.date);
  dateLine.replaceChildren(dateNode);
  if (updated) dateLine.append(document.createTextNode(" · updated " + updated));

  const today = edition.today || {};
  const lead = isStory(today.lead) ? today.lead : null;
  const topStories = usableStories(today.stories).filter((story) => story !== lead);

  const leadSlot = document.getElementById("today-lead");
  const topSlot = document.getElementById("today-stories");

  if (lead) leadSlot.append(heroCard(lead));
  if (topStories.length) topSlot.append(cardsGrid(topStories.slice(0, 3)));
  if (topStories.length > 3) topSlot.append(widesList(topStories.slice(3)));

  let count = (lead ? 1 : 0) + topStories.length;
  const sectionsSlot = document.getElementById("sections");
  const sections = edition.sections || {};

  SECTIONS.forEach((section) => {
    const stories = usableStories(sections[section.key]);
    if (!stories.length) return;
    count += stories.length;
    sectionsSlot.append(sectionBlock(section, stories));
  });

  if (!count) showNotice("This edition has no stories yet.");
}

function readInlineEdition() {
  const node = document.getElementById("edition-data");
  if (!node) return null;
  try {
    const edition = JSON.parse(node.textContent);
    return edition && DATE_PATTERN.test(edition.date || "") ? edition : null;
  } catch (error) {
    return null;
  }
}

async function initHome() {
  // The front page ships its edition inside the HTML, so it usually renders without a fetch.
  const inline = readInlineEdition();
  if (inline) {
    renderEdition(inline);
    return;
  }

  showSkeleton();
  try {
    const dates = await loadEditionDates();
    if (!dates.length) {
      showNotice("No edition yet. The daily run will publish the first one.");
      return;
    }
    renderEdition(await loadJSON(editionPath(dates[0])));
  } catch (error) {
    showNotice("Today's edition could not be loaded.", initHome);
    console.error(error);
  }
}

function archiveRow(date, leadTitle) {
  const item = element("li", "edition-row");
  const link = element("a", "card edition-link");
  link.href = "edition.html?date=" + date;
  const dateNode = element("time", "edition-date", formatDate(date));
  dateNode.setAttribute("datetime", date);
  link.append(dateNode);
  if (leadTitle) link.append(element("span", "edition-lead", leadTitle));
  item.append(link);
  return item;
}

async function loadArchive() {
  try {
    const summary = await loadJSON("data/archive.json");
    const entries = Array.isArray(summary.editions) ? summary.editions : [];
    const usable = entries.filter((entry) => entry && DATE_PATTERN.test(entry.date || ""));
    if (usable.length) return usable;
  } catch (error) {
    // No summary file yet: fall back to the date list below.
  }

  const dates = await loadEditionDates();
  return dates.map((date) => ({ date: date, lead: "" }));
}

async function initArchive() {
  showSkeleton();
  const list = document.getElementById("editions");
  try {
    const entries = await loadArchive();
    if (!entries.length) {
      showNotice("No editions yet.");
      return;
    }
    clearSkeletons();
    entries.forEach((entry) => list.append(archiveRow(entry.date, entry.lead)));
  } catch (error) {
    showNotice("The archive could not be loaded.", initArchive);
    console.error(error);
  }
}

async function initEdition() {
  showSkeleton();
  const date = new URLSearchParams(window.location.search).get("date");
  if (!DATE_PATTERN.test(date || "")) {
    showNotice("That edition link is not valid.");
    return;
  }
  try {
    renderEdition(await loadJSON(editionPath(date)));
    document.title = formatDate(date) + " — THE LEAD";
  } catch (error) {
    showNotice("No edition was published on " + formatDate(date) + ".", initEdition);
    console.error(error);
  }
}

/* Search */

function sectionLabel(key) {
  const match = SECTIONS.find((section) => section.key === key);
  return match ? match.label : "";
}

function isSearchEntry(entry) {
  return Boolean(
    entry &&
      typeof entry.title === "string" &&
      entry.title.trim() &&
      typeof entry.url === "string" &&
      /^https?:\/\//i.test(entry.url) &&
      DATE_PATTERN.test(entry.date || "")
  );
}

function searchRow(entry) {
  const row = element("article", "row");
  row.append(storyTitle({ title: entry.title, url: entry.url }, "row-title", "h3"));

  const meta = element("p", "story-meta");
  const dateNode = element("time", null, formatShortDate(entry.date));
  dateNode.setAttribute("datetime", entry.date);
  meta.append(dateNode);
  if (entry.source) meta.append(element("span", null, entry.source));
  const label = sectionLabel(entry.section);
  if (label) meta.append(element("span", null, label));
  row.append(meta);

  return row;
}

async function initSearch() {
  const form = document.getElementById("search-form");
  const input = document.getElementById("search-input");
  const list = document.getElementById("search-results");
  const status = document.getElementById("search-status");

  list.replaceChildren(skeletonCard(), skeletonCard(), skeletonCard());

  let entries = [];
  try {
    const file = await loadJSON("data/search.json");
    entries = Array.isArray(file.stories) ? file.stories.filter(isSearchEntry) : [];
  } catch (error) {
    list.replaceChildren();
    showNotice("Search isn't available yet.", initSearch);
    console.error(error);
    return;
  }

  function render() {
    const query = input.value.trim().toLowerCase();
    const matches = query
      ? entries.filter((entry) =>
          (entry.title + " " + (entry.source || "") + " " + sectionLabel(entry.section))
            .toLowerCase()
            .includes(query)
        )
      : entries;

    list.replaceChildren();

    if (!matches.length) {
      status.textContent = "No stories match that search.";
      return;
    }

    status.textContent = query
      ? matches.length + (matches.length === 1 ? " story matches" : " stories match")
      : entries.length + (entries.length === 1 ? " story published so far" : " stories published so far");

    matches.slice(0, 50).forEach((entry) => list.append(searchRow(entry)));
  }

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    render();
  });
  input.addEventListener("input", render);
  render();
}

/* Topics */

function topicRow(section, count) {
  const item = element("li", "topic-row");

  const name = element("h2", "topic-name");
  name.append(icon(section.icon), element("span", null, section.label));
  item.append(name);

  const note = TOPIC_NOTES[section.key];
  if (note) item.append(element("p", "topic-desc", note));

  item.append(
    element("p", "topic-count", count ? count + (count === 1 ? " story so far" : " stories so far") : "No stories yet")
  );

  return item;
}

async function initTopics() {
  const list = document.getElementById("topics");
  if (!list) return;

  let counts = {};
  try {
    const file = await loadJSON("data/search.json");
    const stories = Array.isArray(file.stories) ? file.stories.filter(isSearchEntry) : [];
    counts = stories.reduce((totals, story) => {
      totals[story.section] = (totals[story.section] || 0) + 1;
      return totals;
    }, {});
  } catch (error) {
    counts = {};
  }

  SECTIONS.forEach((section) => list.append(topicRow(section, counts[section.key] || 0)));
}

/* Start */

initTheme();
initLinkGuards();

const page = document.body.dataset.page;

if (page === "home") initHome();
else if (page === "archive") initArchive();
else if (page === "edition") initEdition();
else if (page === "search") initSearch();
else if (page === "topics") initTopics();
