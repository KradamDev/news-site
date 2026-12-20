#!/usr/bin/env python3
"""Adds a photo to every story that has none, read from the article's og:image.

Usage:
    python3 fetch_images.py           newest edition only
    python3 fetch_images.py --all     every edition

Writes data/editions/*.json in place. Uses HTTPS_PROXY if the environment sets one.
"""

import glob
import json
import re
import sys
import time
from concurrent.futures import ThreadPoolExecutor
from urllib.parse import urljoin, urlparse
from urllib.request import Request, urlopen

UA = (
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 "
    "(KHTML, like Gecko) Chrome/121.0.0.0 Safari/537.36"
)
TIMEOUT = 20
WORKERS = 4


def meta(html, key):
    patterns = (
        r'<meta[^>]+property=["\']%s["\'][^>]+content=["\']([^"\']+)["\']' % re.escape(key),
        r'<meta[^>]+content=["\']([^"\']+)["\'][^>]+property=["\']%s["\']' % re.escape(key),
        r'<meta[^>]+name=["\']%s["\'][^>]+content=["\']([^"\']+)["\']' % re.escape(key),
    )
    for pattern in patterns:
        match = re.search(pattern, html, re.I)
        if match:
            return match.group(1).strip()
    return ""


def og_image(url):
    request = Request(
        url,
        headers={
            "User-Agent": UA,
            "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
            "Accept-Language": "en-IN,en;q=0.9",
        },
    )
    with urlopen(request, timeout=TIMEOUT) as response:
        html = response.read(500000).decode("utf-8", "replace")

    for key in ("og:image", "og:image:url", "twitter:image"):
        value = meta(html, key)
        if value:
            return urljoin(url, value)
    return ""


def stories_of(edition):
    stories = []
    today = edition.get("today") or {}
    if today.get("lead"):
        stories.append(today["lead"])
    stories += today.get("stories") or []
    for items in (edition.get("sections") or {}).values():
        stories += items or []
    return stories


def main():
    files = sorted(glob.glob("data/editions/*.json"), reverse=True)
    if not files:
        sys.exit("No editions found. Run this from the repo root.")
    targets = files if "--all" in sys.argv else files[:1]

    added = 0
    failed = {}

    for path in targets:
        with open(path) as handle:
            edition = json.load(handle)

        pending = [s for s in stories_of(edition) if not s.get("image") and s.get("url")]
        changed = False

        def fill(story):
            nonlocal changed
            try:
                image = og_image(story["url"])
            except Exception as error:  # network, 403, timeout
                host = urlparse(story["url"]).netloc
                failed[host] = failed.get(host, 0) + 1
                print("  %s: %s — %s" % (path, host, str(error)[:60]))
                return
            if image.startswith("http"):
                story["image"] = image
                changed = True
                print("  ok: %s" % urlparse(story["url"]).netloc)

        with ThreadPoolExecutor(max_workers=WORKERS) as pool:
            list(pool.map(fill, pending))

        if changed:
            with open(path, "w") as handle:
                json.dump(edition, handle, indent=2, ensure_ascii=False)
                handle.write("\n")
            print("%s updated" % path)
            added += sum(1 for s in pending if s.get("image"))

    print()
    print("%d photos added." % added)
    if failed:
        print("Could not read:")
        for host, count in sorted(failed.items(), key=lambda kv: -kv[1]):
            print("  %-32s %d" % (host, count))


if __name__ == "__main__":
    main()
