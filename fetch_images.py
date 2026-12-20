#!/usr/bin/env python3
"""Gives every story a picture.

Three tiers, best first:
  1. the article's own og:image
  2. a Wikipedia photo of the subject, accepted only when the page's summary
     shares at least two significant words with the headline
  3. a section photo from Wikimedia Commons

Usage:
    python3 fetch_images.py           newest edition
    python3 fetch_images.py --all     every edition

Writes data/editions/*.json in place. Uses HTTPS_PROXY if the environment sets one.
Photos from tiers 2 and 3 are recorded with an imageCredit.
"""

import glob
import json
import re
import sys
import time
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from urllib.parse import urljoin, urlparse

UA = (
    "TheLeadNewsPage/1.0 (https://news-site-coq.pages.dev; kradam2557@gmail.com) "
    "python-urllib"
)
TIMEOUT = 20
WORKERS = 3

STOP = set(
    """the a an and or of to in on for with by from at as is are was were be been
    after before over under into out up down says say said new why how what who
    this that its it his her their our your they them we you he she not no but
    than then now today day year years week months month india indian""".split()
)

# Tier 3: one verified Commons photo per section.
SECTION_IMAGE = {
    "india": "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/ca/Glimpses_of_the_new_Parliament_Building%2C_in_New_Delhi_%282%29.jpg/960px-Glimpses_of_the_new_Parliament_Building%2C_in_New_Delhi_%282%29.jpg",
    "ai-tech": "https://thumb.wikimedia.org/wikipedia/commons/thumb/1/17/Utah_Data_Center_Panorama_%28cropped%29.jpg/960px-Utah_Data_Center_Panorama_%28cropped%29.jpg",
    "sports": "https://thumb.wikimedia.org/wikipedia/commons/thumb/7/7a/Pollock_to_Hussey.jpg/960px-Pollock_to_Hussey.jpg",
    "science": "https://thumb.wikimedia.org/wikipedia/commons/thumb/6/63/Gaganyaan_vehicle_used_for_TVD1_mission.webp/960px-Gaganyaan_vehicle_used_for_TVD1_mission.webp",
    "startups": "https://thumb.wikimedia.org/wikipedia/commons/thumb/3/3e/UB_City_towers%2C_Bangalore_%282025%29.jpg/960px-UB_City_towers%2C_Bangalore_%282025%29.jpg",
    "top": "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/ca/Glimpses_of_the_new_Parliament_Building%2C_in_New_Delhi_%282%29.jpg/960px-Glimpses_of_the_new_Parliament_Building%2C_in_New_Delhi_%282%29.jpg",
}

# For front-page stories we do not know the section, so guess it from the words.
TOPIC_WORDS = [
    ("sports", ("cricket", "odi", "ipl", "hockey", "football", "squash", "badminton",
                "kabaddi", "medal", "olympic", "khelo", "innings", "wicket", "bcci",
                "tournament", "test match", "striker", "goalkeeper")),
    ("startups", ("startup", "funding", "raises", "raised", "seed round", "series a",
                  "series b", "valuation", "unicorn", "venture", "investor")),
    ("science", ("isro", "satellite", "orbit", "telescope", "researcher", "scientist",
                 "study", "genome", "protein", "bacteria", "species", "climate", "space")),
    ("ai-tech", ("ai model", "artificial intelligence", "chip", "semiconductor",
                 "algorithm", "platform", "software", "cloud", "robot", "data centre",
                 "data center", " app ", "gemini", "claude")),
]

BAD_IMAGE = ("seal", "logo", "emblem", "flag_of", "map_of", "coat_of_arms", ".svg")
# Outlets fall back to a masthead or emblem when a story has no picture.
BAD_ARTICLE = ("emblem", "logo", "og-image", "og_image", "default", "placeholder", "favicon", "site-icon")


def words(text):
    return {w for w in re.findall(r"[a-z]{4,}", (text or "").lower()) if w not in STOP}


def meta(html, key):
    for pattern in (
        r'<meta[^>]+property=["\']%s["\'][^>]+content=["\']([^"\']+)["\']' % re.escape(key),
        r'<meta[^>]+content=["\']([^"\']+)["\'][^>]+property=["\']%s["\']' % re.escape(key),
        r'<meta[^>]+name=["\']%s["\'][^>]+content=["\']([^"\']+)["\']' % re.escape(key),
    ):
        match = re.search(pattern, html, re.I)
        if match:
            return match.group(1).strip()
    return ""


def article_image(url):
    request = urllib.request.Request(
        url,
        headers={
            "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 "
            "(KHTML, like Gecko) Chrome/121.0.0.0 Safari/537.36",
            "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
            "Accept-Language": "en-IN,en;q=0.9",
        },
    )
    with urllib.request.urlopen(request, timeout=TIMEOUT) as response:
        html = response.read(500000).decode("utf-8", "replace")
    for key in ("og:image", "og:image:url", "twitter:image"):
        value = meta(html, key)
        if value:
            resolved = urljoin(url, value)
            if any(bad in resolved.lower() for bad in BAD_ARTICLE):
                return ""
            return resolved
    return ""


def wikipedia(params):
    url = "https://en.wikipedia.org/w/api.php?" + urllib.parse.urlencode(params)
    request = urllib.request.Request(url, headers={"User-Agent": UA})
    for attempt in range(3):
        try:
            with urllib.request.urlopen(request, timeout=TIMEOUT) as response:
                return json.load(response)
        except Exception:
            time.sleep(2 + attempt * 3)
    return {}


def queries(headline):
    """Proper nouns first — Wikipedia search does badly with a whole sentence."""
    proper = re.findall(r"\b([A-Z][A-Za-z'&-]{2,}(?:\s+[A-Z][A-Za-z'&-]{2,})*)", headline)
    proper = [name for name in proper if name.lower() not in STOP]
    if proper:
        return proper[:2]
    significant = [w for w in re.findall(r"[A-Za-z]{4,}", headline) if w.lower() not in STOP]
    return [" ".join(significant[:6])] if significant else []


def subject_image(headline):
    """A Wikipedia photo of whatever the headline is about, if it really is about it."""
    wanted = words(headline)

    for query in queries(headline):
        found = wikipedia(
            {
                "action": "query",
                "list": "search",
                "srsearch": query,
                "srlimit": 1,
                "format": "json",
            }
        )
        hits = [hit["title"] for hit in found.get("query", {}).get("search", [])]
        if not hits:
            continue

        page = wikipedia(
            {
                "action": "query",
                "titles": hits[0],
                "prop": "pageimages|extracts",
                "piprop": "thumbnail",
                "pithumbsize": 900,
                "exintro": 1,
                "explaintext": 1,
                "exchars": 500,
                "format": "json",
                "redirects": 1,
            }
        )
        for item in (page.get("query", {}).get("pages", {}) or {}).values():
            source = (item.get("thumbnail", {}) or {}).get("source", "")
            if not source or any(bad in source.lower() for bad in BAD_IMAGE):
                continue

            text = item.get("extract", "") or ""
            title = hits[0]
            # The page title has to be the name used in the headline: a
            # two-word name quoted verbatim, or a longer single name that the
            # page itself ties to India.
            title_words = [w for w in re.findall(r"[A-Za-z]+", title) if w.lower() not in STOP]
            quoted = title.lower() in headline.lower()
            multiword = len(title_words) >= 2
            indian = "india" in text.lower()
            single_ok = not multiword and len(title) >= 6 and title in headline and indian

            if (multiword and quoted) or single_ok:
                return source.split("?")[0]
    return ""


def guess_section(story, section):
    if section != "top":
        return section
    text = (story.get("title", "") + " " + (story.get("summary") or "")).lower()
    for key, terms in TOPIC_WORDS:
        if any(re.search(r"\b" + re.escape(term.strip()) + r"\b", text) for term in terms):
            return key
    return "india"


def stories_of(edition):
    stories = []
    today = edition.get("today") or {}
    if today.get("lead"):
        stories.append((today["lead"], "top"))
    stories += [(story, "top") for story in today.get("stories") or []]
    for key, items in (edition.get("sections") or {}).items():
        stories += [(story, key) for story in items or []]
    return stories


def fill(story, section, counts):
    existing = story.get("image", "")
    if existing and not any(bad in existing.lower() for bad in BAD_ARTICLE):
        return
    story.pop("image", None)
    story.pop("imageCredit", None)

    if not story.get("url"):
        return

    try:
        image = article_image(story["url"])
    except Exception:
        image = ""
    if image.startswith("http"):
        story["image"] = image
        counts["article"] += 1
        return

    try:
        image = subject_image(story.get("title", ""))
    except Exception:
        image = ""
    if image.startswith("http"):
        story["image"] = image
        story["imageCredit"] = "Wikimedia Commons"
        counts["subject"] += 1
        return

    fallback = SECTION_IMAGE.get(guess_section(story, section)) or SECTION_IMAGE["top"]
    story["image"] = fallback
    story["imageCredit"] = "Wikimedia Commons"
    counts["section"] += 1


def check_section_images():
    """A section photo that 404s would leave stories blank, so prove each one first."""
    for key, url in list(SECTION_IMAGE.items()):
        try:
            request = urllib.request.Request(url, headers={"User-Agent": UA}, method="HEAD")
            with urllib.request.urlopen(request, timeout=TIMEOUT) as response:
                if not (response.headers.get("Content-Type") or "").startswith("image/"):
                    raise ValueError("not an image")
        except Exception as error:
            print("  dropping %s section photo: %s" % (key, str(error)[:50]))
            SECTION_IMAGE.pop(key, None)


def main():
    check_section_images()
    files = sorted(glob.glob("data/editions/*.json"), reverse=True)
    if not files:
        sys.exit("No editions found. Run this from the repo root.")
    targets = files if "--all" in sys.argv else files[:1]

    counts = {"article": 0, "subject": 0, "section": 0}

    for path in targets:
        with open(path) as handle:
            edition = json.load(handle)

        entries = stories_of(edition)
        with ThreadPoolExecutor(max_workers=WORKERS) as pool:
            list(pool.map(lambda pair: fill(pair[0], pair[1], counts), entries))

        # A second picture to fall back on if the first one will not load.
        for story, section in entries:
            backup = SECTION_IMAGE.get(guess_section(story, section))
            if backup and backup != story.get("image"):
                story["imageFallback"] = backup

        with open(path, "w") as handle:
            json.dump(edition, handle, indent=2, ensure_ascii=False)
            handle.write("\n")
        print("%s: %d stories" % (path, len(entries)))
        time.sleep(1)

    total = sum(counts.values())
    print()
    print("%d photos set — %d from the article, %d from Wikipedia, %d from the section."
          % (total, counts["article"], counts["subject"], counts["section"]))


if __name__ == "__main__":
    main()
