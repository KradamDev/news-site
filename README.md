# news-site

A daily newspaper on the web. Plain HTML, CSS and JavaScript — no framework, no build step, no `npm install`.

Every day one file is added to `data/editions/` and three index files are updated. The pages read those files and draw themselves. Nothing in the HTML, CSS or JavaScript needs to change from day to day.

The front page is the exception: a small Cloudflare Pages Function puts the newest edition straight into the HTML, so the news is there on first paint instead of arriving after a fetch.

Live sections: **Today's News** (the front page), then **India**, **AI & Tech**, **Indian Sport**, **Science** and **Startups**. Past days are kept in the archive.

---

## 1. See it on your computer

Open a terminal in this folder and start a tiny web server:

```bash
python3 -m http.server 8000
```

Then open <http://localhost:8000> in your browser.

You need the server. If you double-click `index.html`, the page opens as a `file://` address and the browser refuses to load the JSON files, so you get the "could not be loaded" message instead of the news.

## 2. What each file does

| File | What it is |
| --- | --- |
| `index.html` | Front page: the lead story as a hero, a three-up row, then wide rows under each topic, then About. |
| `archive.html` | Every edition ever published, newest first. |
| `search.html` | Search every story ever published. |
| `topics.html` | The five sections, with a line on each and how many stories it has run. The list is drawn from `SECTIONS`; a `noscript` copy carries the names for readers without JavaScript. |
| `edition.html` | One past edition. It reads `?date=2026-12-18` from the address bar. |
| `style.css` | Dark, image-led layout: hero, three-up cards, wide rows. A light theme is one attribute away. |
| `script.js` | Loads the JSON files and builds the page, draws the loading skeleton, runs the theme toggle. Also holds the list of topic sections. |
| `data/index.json` | The list of edition dates. The site only shows editions that are listed here. |
| `data/editions/` | One JSON file per day, named after its date. Empty to begin with — the `.gitkeep` file is only there so git keeps the folder. |
| `data/archive.json` | One entry per edition: the date and its lead headline. The archive page reads this single file. |
| `data/search.json` | Every story ever published, for the search page. |
| `fonts/` | Atkinson Hyperlegible Next, self-hosted as two woff2 files (latin and latin-ext of one variable font). |
| `images/` | The author photo in the About block, cropped square and compressed to about 10 KB. |
| `functions/index.js` | The Cloudflare Pages Function that injects the newest edition into the front page HTML. |
| `validate.mjs` | Checks an edition before it is committed. `node validate.mjs data/editions/2026-12-18.json`, or `node validate.mjs --all` for the whole archive. |
| `fetch_images.py` | Gives every story a photo: the article's own `og:image`, else a Wikipedia photo of the subject when the match is unambiguous, else a section photo from Wikimedia Commons. `python3 fetch_images.py` for the newest edition, `--all` for every one. |

## 3. How one edition is stored

Two things are written each day.

**a. The edition file** — `data/editions/2026-12-18.json`:

```json
{
  "date": "2026-12-18",
  "updatedAt": "2026-12-18T07:30:00+05:30",
  "today": {
    "lead": {
      "title": "The one story that matters most today",
      "summary": "Two or three sentences on why it matters. This is the text under the big headline.",
      "source": "The Hindu",
      "url": "https://www.thehindu.com/...",
      "image": "https://.../photo.jpg"
    },
    "stories": [
      {
        "title": "Second most important story",
        "summary": "One or two sentences.",
        "source": "Reuters",
        "url": "https://www.reuters.com/...",
        "publishedAt": "2026-12-18T06:10:00+05:30",
        "image": "https://.../photo.jpg"
      }
    ]
  },
  "sections": {
    "india": [],
    "ai-tech": [],
    "sports": [],
    "science": [],
    "startups": []
  }
}
```

**b. The date** — added to `data/index.json`, newest first:

```json
{
  "editions": ["2026-12-18", "2026-12-17"]
}
```

### What each story field means

| Field | Required | Notes |
| --- | --- | --- |
| `title` | yes | The headline. Plain text, no HTML. |
| `url` | yes | Must start with `http://` or `https://`. A story without a working link is skipped by the page. |
| `summary` | no | Two or three sentences. Skipped if missing. |
| `source` | no | Publication name, e.g. `The Hindu`. |
| `publishedAt` | no | ISO 8601 with a timezone. Shown in IST. |
| `image` | no | Any story, not just the lead. A direct URL. The page shows it as a thumbnail in the 16:9 frame, and leaves the frame out entirely when there is none. |
| `imageCredit` | no | `Wikimedia Commons` when the picture did not come from the article itself. Not displayed; it records where the picture came from. |

Section keys are fixed: `india`, `ai-tech`, `sports`, `science`, `startups`. A section that is empty or missing is left off the page entirely — no blank blocks.

## 4. Rules for the daily run

If you automate the daily edition, keep to these and the site stays intact:

1. Write one new file, `data/editions/YYYY-MM-DD.json`, using the schema above.
2. Add that same date to the front of the `editions` array in `data/index.json`. Keep the older dates.
3. Add `{ "date", "lead" }` to the front of `data/archive.json`, and append every story of the day — date, section, title, source, url — to `data/search.json`.
4. Never edit `index.html`, `archive.html`, `edition.html`, `search.html`, `style.css`, `script.js` or `functions/`.
5. Only link to articles that exist, and copy the headline and summary in your own words rather than pasting whole articles.
6. Set `updatedAt` to the time you wrote the file, in IST (`+05:30`).
7. Give every story a photo: run `python3 fetch_images.py`, or set `image` yourself to the article's own `og:image`. A story with no photo still publishes, as text only.
8. Run `node validate.mjs data/editions/YYYY-MM-DD.json` and fix what it reports before committing.

To publish a day by hand, copy an existing edition file, rename it to the new date, change the content, add the date to `index.json`, add the entry to `archive.json`, append its stories to `search.json`, then run the validator.

## 5. Changing the paper

**The name.** It appears in the `<span class="brand-name">` of the five HTML files and in the `<title>` of each. The past-edition page also sets it in `document.title` from `script.js`.

**The topics.** Edit the `SECTIONS` list at the top of `script.js`:

```js
const SECTIONS = [
  { key: "india", label: "India" },
  { key: "ai-tech", label: "AI & Tech" },
];
```

`key` must match a key under `sections` in the edition files. `label` is what readers see. Also update the footer text in the three HTML files.

**The look.** The light tokens sit in `:root` and the dark ones in `:root[data-theme="dark"]`, at the top of `style.css`: `--bg`, `--surface`, `--text`, `--muted`, `--line`, `--accent`, plus the spacing (`--s1` to `--s16`) and radius (`--r-sm` to `--r-lg`) scales. Change `--accent` in both blocks and the whole page follows. Type is Atkinson Hyperlegible Next, served from `fonts/` in this repo — two woff2 files, no third-party request. `@font-face` with `font-weight: 400 700` covers both weights from one variable file.

**The theme.** The toggle in the header saves the choice in `localStorage` under `lead-theme`. With no saved choice the page follows the operating system's light or dark setting. A small script in the `<head>` applies the theme before the page paints, so there is no flash of the wrong one.

## 6. Publishing

The site is live on Cloudflare Pages at **https://news-site-coq.pages.dev**, connected to this repo's `main` branch. Every push to `main` builds and publishes in about a minute. There is no build command, no output transformation and no environment variable: Pages serves the files as they are, from the repo root.

`functions/index.js` is picked up by Pages automatically. It answers `/` only: it reads `data/index.json` and the newest edition, then writes the edition into the HTML as a JSON block and sets the page title and description from the lead story. Every other route is a plain static file. If the function ever fails, the page still loads and fetches its data as before — nothing breaks, it just goes back to the skeleton first.

To publish by hand, commit and push. To publish somewhere else, any static host works — on Netlify, drag the folder onto the deploy page or connect this repo with no build command and `.` as the publish directory.

## 7. If something looks wrong

- **"Today's edition could not be loaded"** — you opened the file directly instead of through a server (see step 1), or `data/index.json` is missing, or the newest date in it has no matching file in `data/editions/`. There is a "Try again" button on that message.
- **The front page shows an older edition** — the Pages Function injects whatever `data/index.json` lists first. Check that file.
- **Search says it isn't available** — `data/search.json` is missing, or has no `stories` array.
- **Archive rows show a date but no headline** — `data/archive.json` is missing that date, so the page fell back to the date list.
- **A date is missing from the archive** — the site reads `data/index.json`, not the folder. Add the date to the list.
- **A story does not appear** — it has no `url`, or the `url` does not start with `http`. The page skips those on purpose.
- **A story shows no photo** — either the edition has no `image` for it, or the host refused `fetch_images.py`. Run that script where the network is open; outlets that block scripted requests (Times of India, NDTV) will still refuse.
- **Two stories share a picture** — both fell back to the same section photo. Replace either `image` with the article's own, and the next run will keep it.
- **Dates look off by one day** — write dates as `YYYY-MM-DD`. The page reads that as a calendar date, not as a time.
