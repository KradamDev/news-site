// Serves the front page with today's edition already inside the HTML.
// Runs on Cloudflare Pages for "/" only; every other route is served as a static file.

const SCRIPT_ID = "edition-data";

function escapeText(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function escapeScript(json) {
  return json.replace(/</g, "\\u003c").replace(/\u2028/g, "\\u2028").replace(/\u2029/g, "\\u2029");
}

function renderNoscript(edition) {
  const today = edition.today || {};
  const stories = [];
  if (today.lead) stories.push(today.lead);
  if (Array.isArray(today.stories)) stories.push(...today.stories);

  const sections = edition.sections || {};
  for (const key of Object.keys(sections)) {
    if (Array.isArray(sections[key])) stories.push(...sections[key]);
  }

  const items = stories
    .filter((story) => story && story.title && story.url)
    .map((story) => {
      const source = story.source ? " <span>— " + escapeText(story.source) + "</span>" : "";
      return (
        '<li><a href="' + escapeText(story.url) + '">' + escapeText(story.title) + "</a>" + source + "</li>"
      );
    });

  if (!items.length) return "";

  return (
    '<noscript><h2>Today\u2019s stories</h2><ul class="noscript-list">' +
    items.join("") +
    "</ul></noscript>\n"
  );
}

export function injectEdition(html, edition) {
  if (typeof html !== "string" || !edition || !edition.date) return html;

  const lead = edition.today && edition.today.lead ? edition.today.lead : null;
  const headline = lead && lead.title ? String(lead.title) : "";
  const title = headline ? "THE LEAD — " + headline : "THE LEAD";
  const description =
    lead && lead.summary ? String(lead.summary) : headline || "One edition a day of news from India.";

  let out = html;
  out = out.replace(/<title>[^<]*<\/title>/, "<title>" + escapeText(title) + "</title>");
  out = out.replace(
    /<meta name="description" content="[^"]*">/,
    '<meta name="description" content="' + escapeText(description) + '">'
  );
  out = out.replace(
    /<meta property="og:title" content="[^"]*">/,
    '<meta property="og:title" content="' + escapeText(title) + '">'
  );
  out = out.replace(
    /<meta property="og:description" content="[^"]*">/,
    '<meta property="og:description" content="' + escapeText(description) + '">'
  );

  const block =
    '<script type="application/json" id="' + SCRIPT_ID + '">' +
    escapeScript(JSON.stringify(edition)) +
    "</script>\n";

  // A reader without JavaScript still gets the day's headlines and links.
  const noscript = renderNoscript(edition);
  if (noscript) out = out.replace(/(<main[^>]*>)/, "$1\n" + noscript);

  // The block has to sit before the script that reads it, or the page fetches instead.
  const scriptTag = '<script src="script.js"></script>';
  if (out.includes(scriptTag)) return out.replace(scriptTag, block + scriptTag);

  return out.replace("</body>", block + "</body>");
}

async function loadNewestEdition(env, request) {
  const indexResponse = await env.ASSETS.fetch(new URL("/data/index.json", request.url));
  if (!indexResponse.ok) return null;

  const index = await indexResponse.json();
  const dates = Array.isArray(index.editions) ? index.editions.slice() : [];
  if (!dates.length) return null;

  const newest = dates.sort().reverse()[0];
  const editionResponse = await env.ASSETS.fetch(
    new URL("/data/editions/" + newest + ".json", request.url)
  );
  if (!editionResponse.ok) return null;

  return editionResponse.json();
}

export async function onRequestGet(context) {
  const { request, env, next } = context;
  const response = await next();

  const contentType = response.headers.get("content-type") || "";
  if (!contentType.includes("text/html")) return response;

  try {
    const edition = await loadNewestEdition(env, request);
    if (!edition) return response;

    const html = await response.text();
    const headers = new Headers(response.headers);
    // The HTML is identical from day to day; the edition inside it is not.
    headers.delete("etag");
    headers.delete("last-modified");
    headers.set("cache-control", "no-cache");

    return new Response(injectEdition(html, edition), { status: response.status, headers });
  } catch (error) {
    return response;
  }
}
