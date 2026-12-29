# Sarkari Line

**Live: https://sarkari-line.vercel.app** · English and Hindi

Which open Indian government jobs can you apply for? Sarkari Line reads official notices and answers that question. Every rule it uses comes with the page and the exact words of the notice.

![The home page, with the jobs closing first](docs/home.png)

It also lists results, admit cards, answer keys, exam dates and admissions from 1,279 official websites. Every item links to the official page.

![The result of a check: each job with the reason and the line of the notice](docs/check.png)

- **No guessing.** When a notice is unclear, the answer is "please confirm", never a yes.
- **Private.** No login, ads or trackers. Answers, saved jobs and your CV stay on your own device.
- **Light.** Plain HTML, CSS and JavaScript. No packages, no server and no database.
- **Two languages.** Every page is in English and Hindi. The Hindi was translated by an AI model and has not been read by a Hindi editor.

This is not a government website. Always read the official notice before you apply or pay.

## Run it

You need Node 24 or later.

```bash
npm start
```

Then open http://localhost:4173.

| Command | What it does |
|---|---|
| `npm run collect` | Reads the official websites and updates `data/notices.json` (about a minute) |
| `npm run build` | Builds the whole site into `dist/` (under a second) |
| `npm run check` | Checks `data/jobs.json` for mistakes |
| `npm test` | Runs all tests |
| `node scripts/compare.mjs old.json` | Says if a new collection is safe to publish |

## Daily updates

`.github/workflows/update.yml` runs every morning, about 6:47 am in India. It reads the official websites, then saves `data/notices.json` only if all of these pass:

1. At least 90% of the websites answered, and the number of notices did not drop by more than 20% (`scripts/compare.mjs`).
2. The job rules have no mistakes (`npm run check`).
3. The site builds and every test passes.

Some big official websites do not answer servers outside India. In a trial on 30 December 2026, GitHub could read 1,230 of the 1,279 websites. A computer in India can read most of the others in about a minute, and should do so at least once every 14 days, because older notices of a silent website are dropped:

```bash
git pull && npm run collect -- --failed && npm test && git commit -am "Read the websites that did not answer" && git push
```

If a check fails, nothing changes and the live site stays as it was. The program updates links to notices only. It never adds or changes an eligibility rule: a rule is added only after the official notice has been read.

## Hosting

The site is on Vercel's free Hobby plan (project `sarkari-line`). To publish by hand, run this in the project folder:

```bash
vercel deploy --prod --yes --project sarkari-line
```

Vercel runs the data check and the build itself (`vercel.json`), so a job file with mistakes in it never goes live. The same file sets the security headers. If the address changes, change `SITE_URL` in `src/site.js`. Vercel's terms allow the Hobby plan only for personal or non-commercial use, so move to a paid plan or another host before adding ads.

## How it works

- **Notices.** `scripts/collect.mjs` reads the 1,279 official pages in `data/sources.json`. `src/notices.js` finds the notices, cleans the titles and sorts them into sections by keywords. A site that fails keeps its last notices for 14 days. The sorting is automatic and sometimes wrong.
- **Checked jobs.** `data/jobs.json` holds recruitments read one at a time from the official PDF, with an AI model doing the reading. A script checks that the rules are complete. Each rule keeps its page number and the exact words. `src/engine.js` compares them with a person's answers and says yes, no or "please confirm". It never guesses.
- **Alerts.** After a person fills in their answers, every visit compares them with the current jobs and marks new ones on "My jobs". `src/alerts-core.js` holds the rules, `src/watch.js` runs them on the page, and `src/sw.js` runs them in the background. `scripts/bundle.mjs` joins the files the background script needs into `dist/sw.js`.
- **CV and papers.** "My jobs" can keep a CV, photo, signature and certificates in the browser's own storage (`src/db.js`). They are never uploaded. PDF, Word, JPG, PNG and WebP, up to 10 MB each.
- **Listed jobs.** `data/listed.json` holds jobs with a confirmed last date whose rules have not been checked. The site says so.
- **Exam dates.** `data/exams.json` comes from the UPSC, NTA, GATE and CGPSC documents.
- **Two languages.** English text in the code and data is the key, and `data/hi.json` holds its Hindi. `src/i18n.js` looks it up. Quotes from notices and official titles are never translated.
- **Pages.** `scripts/build.mjs` writes real HTML pages for every section, state, education level and checked job, so search engines and slow phones can read them.
- **Search engines.** `scripts/schema.mjs` adds breadcrumbs, and describes a job to Google only when its page holds one job and the official website shows the day it was published. The sitemap gives the day the facts were last read.
- **Privacy.** Answers, saved jobs and ticks stay in the browser. Photos are resized on the device. A strict content security policy blocks every other website.

## Settings (`src/site.js`)

- `PORTFOLIO_URL`: your portfolio address. The name in the footer becomes a link once this is set.
- `SITE_URL`: the site's address once it is online. This adds canonical links and `sitemap.xml`.

## Add a checked job

Copy an entry in `data/jobs.json` and fill it only from the official notice. Every date, age, education and relaxation rule needs a `src` with the page and the exact words. Add `u` when the words are in a second official PDF. Add `posted` only when the official page or the notice gives its publishing date. If something is unclear, use `needs`, `doubt` or `unclear` so the site says "please confirm". Then run `npm run check` and `npm test`.

New English text needs Hindi. `npm run build` prints every text without Hindi. Add each one to `data/hi.json` as `"English": "Hindi"` and keep `{0}`, numbers and tags the same. The tests fail until nothing is missing.

## Known limits

- Alerts while the site is closed work only in Chrome, after the site is added to the home screen, and Chrome decides how often to check. Everyone else sees new jobs when they open the site. True push alerts need hosting and a small server.
- Alerts have been tested with a stand-in browser, not yet on a real phone.
- Clearing the browser's data also deletes saved jobs, answers and the CV.
- Checked jobs are not added automatically. Closing dates pass, so the list needs new jobs every week.
- Ten or so official websites cannot be read by the collector right now. The "How this site works" page lists them.
- Notices other than the checked and listed jobs are shown by title only. Their last dates are not checked.
- Titles and names from official websites stay in the language they were published in, also on Hindi pages.
- The Hindi was translated by an AI model and has not been read by a Hindi editor. The rules behind it are the same data as in English.
