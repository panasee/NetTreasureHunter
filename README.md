<h1 align="center"><img src="docs/art/chart.svg" width="960" alt="Internet Treasure Hunter · 互联网寻宝"></h1>

<p align="center">
  <strong>English</strong> · <a href="README.zh-CN.md">简体中文</a>
</p>

<p align="center">
  <a href="https://panasee.github.io/NetTreasureHunter/"><img width="288" src="docs/art/open.svg" alt="Explore the live site"></a>
</p>

[Start exploring](https://panasee.github.io/NetTreasureHunter/) without an account or installation. Pick **Surprise Me** to visit one of 70 curated corners of the web. The **EN / 中** switch at the top remembers your choice in this browser.

> **Archived · v1.0.0** — This experiment is complete. The site remains available, with no further updates planned. Links were last checked on December 26, 2026 and may change or stop working.
>
> [Download the offline edition](https://github.com/panasee/NetTreasureHunter/releases/download/v1.0.0/NetTreasureHunter-v1.0.0.html) and open the HTML file in a browser. Only visits to external sites require an internet connection.

## Your first trail

<p align="center"><img src="docs/art/trail.svg" width="760" alt="Downpour, Frog Chorus and Where’s Madeleine?"></p>

1. Press `/`, search for **Downpour** and open **Turn photos into branching stories**.
2. Select **Treasure map** and follow **A pond where everyone croaks** to *Frog Chorus*.
3. Use **←** to go back, then take **Find the cat in the photo** to *Where’s Madeleine?*. Can you spot her?

| To… | Try this |
|---|---|
| Find something unexpected | **Surprise Me** picks from your current results. Read the suggested activity and verification notes, then choose **Visit site** to visit the original site. |
| Narrow the list | Search in English or Chinese, click a tag, or use **Filters** to combine language, type, category and trail. Try **New**, **Start here**, **Unexpected** or **Tested**. |
| Follow a connection | On **Treasure map**, solid lines have supporting sources. Dashed lines show editorial or thematic connections. The map can take you beyond your filters. Close it to return to the filtered list. Refreshing, drawing again or choosing a new starting point resets the trail. |
| Get daily picks | **Daily** offers three picks and explains why. Mark a find **Surprising**, **Worth revisiting** or **Already knew it** to shape future picks. |
| Save a find | Click the bookmark to add it to **Saved**. Choose **Try later** or **Not interested**. Under **Marks**, open the item and click the same mark to undo it. Hidden items remain searchable. |
| Retrace your steps | **History** records when you clicked through to another site. It cannot tell whether the page loaded. |

## Your data

Personalization is on by default. Only explicit feedback shapes **Daily**. Without feedback, picks rotate daily. Turning **Personalize** off there keeps hidden items hidden. [How recommendations work](docs/preferences.md)

Bookmarks, history, marks and settings stay in your browser. The live site, local server and offline file have separate storage. Before switching browsers or clearing data, open **Data and backup** at the top right and select **Export JSON**. Use **Merge backup** to merge a backup. The merge keeps both sets of bookmarks and visits, the latest action for each mark and the current device’s personalization setting. An older backup can restore deleted bookmarks. Avoid editing in multiple tabs.

[GitHub Pages logs visitor IP addresses for security](https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages#data-collection).

## How we checked the collection

**Edition 3 · December 26, 2026** — We recorded 400 candidates, attempted to verify 194, read substantive material on 135 and published 70 picks. For 14 picks we recorded an interaction or observed dynamic behavior. For the other 56 we reviewed the content without testing the main feature. A separate local queue held 134 unreviewed leads.

AI assisted with discovery, writing and verification. Each card explains what was checked. Third-party works belong to their respective rights holders.

<details>
<summary>Research, data and review notes (mostly in Chinese)</summary>

| Topic | References |
|---|---|
| The collection | [Field guide](docs/treasures.md) · [Catalog JSON](data/catalog/resources.json) |
| Selection criteria | [Product design](docs/product.md) · [Original brief](docs/first-milestone.md) |
| Discovery methods | [Research and sources](docs/research.md) · [First experiment](docs/experiment.md) · [First counts](docs/first-counts.md) · [Cumulative results](docs/counts.md) |
| Later experiments | [Incremental discovery](docs/round2.md) · [Following authors and works](docs/round3.md) · [Routes and links](data/catalog/routes.json) |
| Evidence, including rejected candidates | [Records](data/candidates/) · [Languages](docs/languages-log.md) · [Science](docs/science-log.md) · [Independent web](docs/indie-log.md) |
| Architecture and testing | [Design and roadmap](docs/architecture.md) · [First review](docs/review-1.md) · [Second review](docs/review-2.md) · [Validation](docs/validation.md) |

</details>

## Optional setup for contributors

For everyday browsing, [open the live site](https://panasee.github.io/NetTreasureHunter/). On pushes to `main`, [GitHub Actions](.github/workflows/pages.yml) builds and tests the project, then publishes only `build/index.html` if the checks pass.

<details>
<summary>Run locally, read offline or deploy manually</summary>

Use Python 3.10+ with the standard library. On Windows, double-click [start.cmd](start.cmd). It looks for Miniconda under ProgramData first, then Python on PATH. Alternatively, run this from the repository root.

```sh
python -B -X utf8 build.py --serve --open
```

Keep the terminal open while using the [local reader](http://127.0.0.1:18743/). Press Ctrl+C to stop it. If the port is busy, check for another running copy.

For an offline copy, run `python -B -X utf8 build.py` and open the generated `build/index.html`. The catalog, illustrations and navigation work offline. External sites still require internet access. To host your own copy, place only this file at the root of your static site as `index.html`. Keep the review queue and collection logs local.

</details>

<details>
<summary>Export a snapshot, run tests or collect new leads</summary>

The optional SQLite snapshot contains the catalog and evidence. Choose a new output path. Node.js is needed only for the frontend tests.

```powershell
python -B -X utf8 build.py --export "$env:TEMP\treasure-01.sqlite"
python -B -X utf8 -m unittest discover -s tests -v
node --test tests/library.test.js
```

The first command below rebuilds `build/inbox.html` from local collection logs. A fresh clone has an empty queue. The second contacts the [configured sources](data/discovery/seeds.json) once. Check each source’s access rules first and run on one machine at a time.

```sh
python -B -X utf8 discover.py
python -B -X utf8 discover.py --fetch
```

The collector saves changes and rebuilds `data/discovery/inbox.jsonl`. It reports failed sources and exits with a nonzero status while keeping successful records. It does not visit candidate links, rate them or publish them. No scheduler or paid model API is required.

- Append a new JSONL file to [the candidate records](data/candidates/). Preserve line order because routes reference filenames and line numbers. Record sources, redirects, dates, access conditions and reasons for both selections and rejections.
- Read supporting first-party material before selecting a resource. Add a Chinese title, tags, an activity and verification limits. Follow the [example](data/candidates/trail_science.jsonl) and use the next positive integer for `edition`. The highest selected edition appears under New.
- Add the record to one [route](data/catalog/routes.json) with at least three distinct resources. Document [evidence and relationship types](docs/round3.md). Rebuild the queue offline to remove known URLs and confirmed redirects.
- Add English card text under its stable resource ID in [entries.en.json](data/catalog/entries.en.json). Translate new filter terms, trails and connection notes in [terms.en.json](data/catalog/terms.en.json). The build checks both files before publishing.
- Edit the source data, [collector](src/collector/) or [site](src/site/), then rebuild and run the [tests](tests/). The build regenerates `resources.json`, `counts.md`, `treasures.md` and the HTML.

</details>
