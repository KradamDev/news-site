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
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
// The archive lists every date, but only reads the newest editions for a headline preview.
const PREVIEW_LIMIT = 60;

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

function storyTitle(story, className) {
  const heading = element("h3", className);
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
  const time = story.publishedAt ? formatTime(story.publishedAt) : "";
  if (time) meta.append(element("span", null, time));
  return meta.childElementCount ? meta : null;
}

function storyCard(story) {
  const card = element("article", "card story");
  card.append(storyTitle(story, "story-title"));
  if (story.summary) card.append(element("p", "story-summary", story.summary));
  const meta = storyMeta(story);
  if (meta) card.append(meta);
  return card;
}

function leadCard(story) {
  const card = element("article", "card lead");
  const body = element("div", "lead-body");
  body.append(element("p", "pill", "Top story"));
  body.append(storyTitle(story, "lead-title"));
  if (story.summary) body.append(element("p", "lead-summary", story.summary));
  const meta = storyMeta(story);
  if (meta) body.append(meta);
  card.append(body);

  if (typeof story.image === "string" && /^https?:\/\//i.test(story.image)) {
    const figure = element("figure", "lead-figure");
    const image = element("img");
    image.src = story.image;
    image.alt = story.imageAlt || "";
    image.loading = "eager";
    figure.append(image);
    card.append(figure);
    card.classList.add("has-image");
  }
  return card;
}

function sectionBlock(section, stories) {
  const block = element("section", "block");
  const head = element("div", "block-head");
  const title = element("h2", "block-title");
  title.append(icon(section.icon), element("span", null, section.label));

  head.append(title);
  head.append(
    element("span", "block-meta", stories.length + (stories.length === 1 ? " story" : " stories"))
  );

  const grid = element("div", "grid");
  stories.forEach((story) => grid.append(storyCard(story)));

  block.append(head, grid);
  return block;
}

/* Skeleton loading */

function skeletonLines() {
  return [
    element("div", "skeleton sk-title"),
    element("div", "skeleton sk-title sk-short"),
    element("div", "skeleton sk-line"),
    element("div", "skeleton sk-line sk-short"),
  ];
}

function skeletonCard() {
  const card = element("div", "card skeleton-card");
  card.append(element("div", "skeleton sk-pill"), ...skeletonLines());
  return card;
}

function skeletonLead() {
  const card = element("div", "card lead skeleton-card");
  card.append(
    element("div", "skeleton sk-pill"),
    element("div", "skeleton sk-hero"),
    element("div", "skeleton sk-line"),
    element("div", "skeleton sk-line sk-short")
  );
  return card;
}

function skeletonRow() {
  const row = element("li", "edition-row");
  const card = element("div", "card skeleton-card");
  card.append(element("div", "skeleton sk-date"), element("div", "skeleton sk-title sk-short"));
  row.append(card);
  return row;
}

function showSkeleton() {
  const lead = document.getElementById("today-lead");
  const stories = document.getElementById("today-stories");
  const list = document.getElementById("editions");
  const date = document.getElementById("edition-date");

  if (lead) lead.replaceChildren(skeletonLead());
  if (stories) stories.replaceChildren(skeletonCard(), skeletonCard(), skeletonCard());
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

function showNotice(message) {
  clearSkeletons();
  const notice = document.getElementById("notice");
  notice.textContent = message;
  notice.hidden = false;
}

function renderEdition(edition) {
  clearSkeletons();

  const dateLabel = formatDate(edition.date);
  const updated = formatTime(edition.updatedAt);
  document.getElementById("edition-date").textContent = updated
    ? dateLabel + " · updated " + updated
    : dateLabel;

  const today = edition.today || {};
  const lead = isStory(today.lead) ? today.lead : null;
  const topStories = usableStories(today.stories).filter((story) => story !== lead);

  if (lead) document.getElementById("today-lead").append(leadCard(lead));
  topStories.forEach((story) =>
    document.getElementById("today-stories").append(storyCard(story))
  );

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

async function initHome() {
  showSkeleton();
  try {
    const dates = await loadEditionDates();
    if (!dates.length) {
      showNotice("No edition yet. The daily run will publish the first one.");
      return;
    }
    renderEdition(await loadJSON(editionPath(dates[0])));
  } catch (error) {
    showNotice("Today's edition could not be loaded.");
    console.error(error);
  }
}

function archiveRow(date, edition) {
  const item = element("li", "edition-row");
  const link = element("a", "card edition-link");
  link.href = "edition.html?date=" + date;
  link.append(element("span", "edition-date", formatDate(date)));
  const lead = edition && edition.today ? edition.today.lead : null;
  if (isStory(lead)) link.append(element("span", "edition-lead", lead.title));
  item.append(link);
  return item;
}

async function initArchive() {
  showSkeleton();
  const list = document.getElementById("editions");
  try {
    const dates = await loadEditionDates();
    if (!dates.length) {
      showNotice("No editions yet.");
      return;
    }
    const preview = dates.slice(0, PREVIEW_LIMIT);
    const editions = await Promise.all(
      preview.map((date) => loadJSON(editionPath(date)).catch(() => null))
    );
    clearSkeletons();
    dates.forEach((date, index) =>
      list.append(archiveRow(date, index < preview.length ? editions[index] : null))
    );
  } catch (error) {
    showNotice("The archive could not be loaded.");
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
    document.title = formatDate(date) + " — The Lead";
  } catch (error) {
    showNotice("No edition was published on " + formatDate(date) + ".");
    console.error(error);
  }
}

/* Start */

initTheme();

const page = document.body.dataset.page;

if (page === "home") initHome();
else if (page === "archive") initArchive();
else if (page === "edition") initEdition();
