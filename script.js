"use strict";

// Topic sections, in the order they appear on the page.
// A key must match a key under "sections" in an edition file.
const SECTIONS = [
  { key: "india", label: "India" },
  { key: "ai-tech", label: "AI & Tech" },
  { key: "sports", label: "Indian Sport" },
  { key: "science", label: "Science" },
  { key: "startups", label: "Startups" },
];

const INDEX_PATH = "data/index.json";
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
// The archive shows every date, but only reads the newest editions for a headline preview.
const PREVIEW_LIMIT = 60;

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

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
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
  const card = element("article", "story");
  card.append(storyTitle(story, "story-title"));
  if (story.summary) card.append(element("p", "story-summary", story.summary));
  const meta = storyMeta(story);
  if (meta) card.append(meta);
  return card;
}

function leadCard(story) {
  const card = element("article", "lead");
  const body = element("div", "lead-body");
  body.append(element("p", "lead-flag", "Top story"));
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
  const count = stories.length + (stories.length === 1 ? " story" : " stories");
  head.append(element("h2", null, section.label));
  head.append(element("span", "block-meta", count));
  const grid = element("div", "grid");
  stories.forEach((story) => grid.append(storyCard(story)));
  block.append(head, grid);
  return block;
}

function showNotice(message) {
  const notice = document.getElementById("notice");
  notice.textContent = message;
  notice.hidden = false;
}

function renderEdition(edition) {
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
  const link = element("a", "edition-link");
  link.href = "edition.html?date=" + date;
  link.append(element("span", "edition-date", formatDate(date)));
  const lead = edition && edition.today ? edition.today.lead : null;
  if (isStory(lead)) link.append(element("span", "edition-lead", lead.title));
  item.append(link);
  return item;
}

async function initArchive() {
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
    dates.forEach((date, index) =>
      list.append(archiveRow(date, index < preview.length ? editions[index] : null))
    );
  } catch (error) {
    showNotice("The archive could not be loaded.");
    console.error(error);
  }
}

async function initEdition() {
  const date = new URLSearchParams(window.location.search).get("date");
  if (!DATE_PATTERN.test(date || "")) {
    showNotice("That edition link is not valid.");
    return;
  }
  try {
    renderEdition(await loadJSON(editionPath(date)));
    document.title = formatDate(date) + " — THE EDITION";
  } catch (error) {
    showNotice("No edition was published on " + formatDate(date) + ".");
    console.error(error);
  }
}

const page = document.body.dataset.page;

if (page === "home") initHome();
else if (page === "archive") initArchive();
else if (page === "edition") initEdition();
