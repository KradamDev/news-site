#!/usr/bin/env node
// Checks an edition file before it is committed, or the whole archive with --all.
// Usage:
//   node validate.mjs data/editions/2026-12-18.json
//   node validate.mjs --all

import { readFileSync, readdirSync, existsSync } from "node:fs";

const SECTION_KEYS = ["india", "ai-tech", "sports", "science", "startups"];
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

const errors = [];
const warnings = [];

const fail = (message) => errors.push(message);
const flag = (message) => warnings.push(message);

function readJSON(path) {
  try {
    return JSON.parse(readFileSync(path, "utf8"));
  } catch (error) {
    fail(`${path}: ${error.message}`);
    return null;
  }
}

const wordCount = (text) => String(text).trim().split(/\s+/).filter(Boolean).length;

// Editions are dated in IST, so "today" must be the IST date, not the UTC one.
const todayInIST = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());

function checkStory(story, where, seenUrls) {
  if (!story || typeof story !== "object") {
    fail(`${where}: not an object`);
    return;
  }

  const title = typeof story.title === "string" ? story.title.trim() : "";
  if (!title) fail(`${where}: missing title`);
  else if (title.length > 90) flag(`${where}: title is ${title.length} characters, aim for 90 or fewer`);

  if (typeof story.url !== "string" || !/^https?:\/\//i.test(story.url)) {
    fail(`${where}: url must start with http:// or https://`);
  } else if (seenUrls.has(story.url)) {
    fail(`${where}: duplicate url, already used earlier in this edition: ${story.url}`);
  } else {
    seenUrls.add(story.url);
  }

  if (!story.summary) {
    flag(`${where}: no summary`);
  } else {
    const words = wordCount(story.summary);
    if (words < 20 || words > 60) flag(`${where}: summary is ${words} words, aim for 25 to 45`);
  }

  if (story.publishedAt && Number.isNaN(new Date(story.publishedAt).getTime())) {
    fail(`${where}: publishedAt is not a valid date`);
  }

  if (story.image && !/^https?:\/\//i.test(story.image)) {
    fail(`${where}: image must be a URL`);
  }

  if (story.image && !story.imageAlt) {
    flag(`${where}: image without imageAlt`);
  }
}

function checkEdition(edition, path) {
  if (!edition) return;

  const fileDate = path.match(/(\d{4}-\d{2}-\d{2})\.json$/);
  if (!DATE_PATTERN.test(edition.date || "")) {
    fail(`${path}: date must be YYYY-MM-DD`);
  } else {
    if (fileDate && fileDate[1] !== edition.date) {
      fail(`${path}: date ${edition.date} does not match the file name`);
    }
    if (edition.date > todayInIST) {
      fail(`${path}: date ${edition.date} is in the future`);
    }
  }

  if (!edition.updatedAt || Number.isNaN(new Date(edition.updatedAt).getTime())) {
    flag(`${path}: updatedAt missing or not a valid date`);
  }

  const seenUrls = new Set();
  const today = edition.today || {};

  if (!today.lead) fail(`${path}: today.lead is missing`);
  else checkStory(today.lead, `${path} today.lead`, seenUrls);

  if (!Array.isArray(today.stories)) {
    flag(`${path}: today.stories is not an array`);
  } else {
    today.stories.forEach((story, index) =>
      checkStory(story, `${path} today.stories[${index}]`, seenUrls)
    );
  }

  const sections = edition.sections || {};
  for (const key of Object.keys(sections)) {
    if (!SECTION_KEYS.includes(key)) fail(`${path}: unknown section key "${key}"`);
  }
  for (const key of SECTION_KEYS) {
    const stories = sections[key];
    if (stories === undefined) {
      flag(`${path}: section "${key}" is missing`);
      continue;
    }
    if (!Array.isArray(stories)) {
      fail(`${path}: section "${key}" is not an array`);
      continue;
    }
    stories.forEach((story, index) => checkStory(story, `${path} sections.${key}[${index}]`, seenUrls));
  }

  const total =
    (today.lead ? 1 : 0) +
    (Array.isArray(today.stories) ? today.stories.length : 0) +
    SECTION_KEYS.reduce(
      (sum, key) => sum + (Array.isArray(sections[key]) ? sections[key].length : 0),
      0
    );

  if (!total) fail(`${path}: no stories at all`);
}

function checkArchive() {
  const index = readJSON("data/index.json");
  if (!index) return;

  const dates = Array.isArray(index.editions) ? index.editions : [];
  if (!dates.length) fail("data/index.json: no editions listed");

  const sorted = dates.slice().sort().reverse();
  if (dates.join(",") !== sorted.join(",")) {
    fail("data/index.json: editions are not newest first");
  }
  if (new Set(dates).size !== dates.length) {
    fail("data/index.json: the same date is listed twice");
  }

  for (const date of dates) {
    if (!DATE_PATTERN.test(date)) {
      fail(`data/index.json: "${date}" is not YYYY-MM-DD`);
      continue;
    }
    const path = `data/editions/${date}.json`;
    if (!existsSync(path)) {
      fail(`${path}: listed in index.json but the file is missing`);
      continue;
    }
    checkEdition(readJSON(path), path);
  }

  const onDisk = existsSync("data/editions")
    ? readdirSync("data/editions")
        .filter((name) => DATE_PATTERN.test(name.replace(/\.json$/, "")))
        .map((name) => name.replace(/\.json$/, ""))
    : [];
  for (const date of onDisk) {
    if (!dates.includes(date)) fail(`data/editions/${date}.json exists but is not listed in index.json`);
  }

  const archive = existsSync("data/archive.json") ? readJSON("data/archive.json") : null;
  if (archive) {
    const listed = (Array.isArray(archive.editions) ? archive.editions : []).map((entry) => entry.date);
    for (const date of dates) {
      if (!listed.includes(date)) flag(`data/archive.json: ${date} is missing from the archive summary`);
    }
  } else {
    flag("data/archive.json: missing");
  }

  const search = existsSync("data/search.json") ? readJSON("data/search.json") : null;
  if (search) {
    const stories = Array.isArray(search.stories) ? search.stories : [];
    for (const date of dates) {
      if (!stories.some((story) => story.date === date)) {
        flag(`data/search.json: no stories for ${date}`);
      }
    }
  } else {
    flag("data/search.json: missing");
  }
}

const args = process.argv.slice(2);

if (!args.length) {
  console.error("Usage: node validate.mjs <edition.json> | --all");
  process.exit(2);
}

if (args[0] === "--all") {
  checkArchive();
} else {
  for (const path of args) {
    if (!existsSync(path)) {
      fail(`${path}: no such file`);
      continue;
    }
    checkEdition(readJSON(path), path);
  }
}

for (const message of warnings) console.warn("warn  " + message);
for (const message of errors) console.error("error " + message);

console.log(
  `${errors.length} error(s), ${warnings.length} warning(s)`
);

process.exit(errors.length ? 1 : 0);
