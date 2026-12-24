# Public website

This static site is published at the repository’s GitHub Pages URL. Its build bundles the shared Material controls and stages verified local fonts, reviewed images, and complete documentation. The deployed pages need no CDN, analytics, or server API. Stage the website independently on a supported Node.js runtime, matching the Pages workflow:

```sh
npm ci --ignore-scripts --no-audit --no-fund
node scripts/build-site.mjs
python3 -m http.server 8080 --directory out/site
```

Open `http://localhost:8080/`. The deployment places the diagrams in `images/` alongside the page, so all assets also work beneath the repository’s GitHub Pages path. The repository’s Pages workflow owns the final deployed directory layout.

The Windows application build also stages the website through `build.bat /s`. In a proxy-configured Node.js environment, use its supported proxy setting for dependency and font acquisition; keep TLS verification enabled.

## Phone-size PDF edition

The Windows release publisher generates `MaterialFileEncryptor-Documentation.pdf` from the same reviewed article and wiki catalog used for the website. It includes the English and Cantonese articles, a tappable table of contents, in-document links to available sections, and web links for references outside the book. The release manifest records the size and SHA-256 of the PDF, and the publisher verifies the uploaded bytes before promotion.

The documentation library page links to the PDF attached to the latest normal release. The PDF supplements the hosted website and never replaces it.

To regenerate locally after installing the project's Node.js dependencies, run `node scripts/build-documentation-pdf.mjs`. On Windows it prints with Microsoft Edge, as the release build does; on other systems it prints with the project's own Electron (under `xvfb-run -a` without a display). Set `DOCUMENTATION_PDF_BROWSER=electron` or `chromium` to choose explicitly. Table of contents order and link rules live in `scripts/documentation-pdf-plan.mjs` and are covered by `test/documentation-pdf-plan.test.js`. The output is `out/documentation/MaterialFileEncryptor-Documentation.pdf`. The build verifies the catalog, phone page dimensions and internal destinations before writing the PDF. `pdfinfo -dests` provides an independent destination inventory.

Run the content and behavior checks with `node --test test/site*.test.js` from the repository root. Check 320px layouts, keyboard navigation, light/dark/system appearance, the mobile menu, documentation search, guide links, FAQ, and the preferences dialog in a real browser before publishing.

## Navigation and reading

The header keeps workflow, security, documentation, and release status prominent. Explore groups the complete documentation library, wiki, browser workspace, and capture gallery. Compact navigation presents the same destinations in named groups. The opening links directly to the documentation; the source link remains available below it.

Page tools expands the existing search, notifications, tabs, and tab actions. It starts collapsed, preserves keyboard shortcuts, and leaves active Home content and notification delivery available. Section links reveal their content even when the URL already contains the same fragment. Preference search matches English and Cantonese labels. Documentation articles use scoped paragraph, list, and heading spacing that follows the visitor's font scale.

After staging, run the optional browser interaction checks with a Playwright Chromium installation or `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH`:

```sh
SITE_NAVIGATION_ROOT="$PWD/out/site" node --test scripts/check-site-navigation.mjs
```

These browser checks are separate from the platform-independent source suite. They do not verify Windows drive mounting, an installer, or historical capture replacement. The reviewed design and affected-state inventory are in [`design/website-usability.md`](../../design/website-usability.md).

The site identifies the published preview in `release.js`, but its direct installer CTA stays disabled until independently downloaded, packaged, installed and uninstall receipts are all verified for the exact release source and installer hash. Each receipt also records its actual verification time. `verifiedDownload` rejects missing, pending, draft, mismatched and malformed records. The browser reads this checked-in public summary; it does not independently verify installer bytes. Update it only from completed source-bound receipts. Workflow images are explanatory diagrams, not proof of native integration.

Personal vocabulary files use the canonical `schemaVersion: 1` contract with an `entries` object mapping source strings to replacement strings. Legacy `version: 1` files with a `replacements` array of exact `from`/`to` pairs remain accepted. Files are limited to 256 KiB, source strings to 1–160 Unicode code points, replacement strings to 1,000 Unicode code points, and JSON nesting to depth 8. There is no separate entry-count ceiling. Duplicate keys, unsafe keys, control characters, extra fields, and invalid entries are rejected. Valid wording is applied after the private profile is unlocked and saved locally when browser storage is available. Storage failure leaves wording active for the current session only. Invalid files preserve the prior valid mapping. Reset restores original wording and removes saved wording when storage permits. Nothing is uploaded. Public and locked text stays unchanged; links, technical identifiers, markup, and user input remain canonical. No personal vocabulary file, mapping, or user path belongs in the repository.


The language selector covers English, Cantonese, and bilingual text, including guide content, accessibility names, validation, captions, and dynamic status messages. Commands, URLs, source revisions, and product names remain exact. Search matches both original English and currently displayed translated guide content.

The interactive architecture explainer is conceptual. Its part-size calculation uses an illustrative 16 MB file with the current engine’s 36-byte record framing and up-to-64-KB data records, packed within the chosen physical part cap. The input matches the application’s inclusive 1 KB–1 GB limits (1 KB = 1,024 bytes) and requires a whole number of bytes. It describes example data, not the user’s files. Availability changes the read/write explanation. Playback runs only after a user action, pauses when hidden or offscreen, and becomes manual stepping under reduced motion. No diagram action invokes a filesystem or native driver.

The gallery preserves five genuine Linux captures and the historical Windows evidence at their original source revisions. Four current packaged Windows captures at source `1e16dea8` show reviewed recovery and appearance states; their inventory contains original hashes and recorded UTC times. These images do not substitute for verification of a later published installer.

Capture provenance uses a translated description followed by a literal revision in a `code` element. Update the revision independently of the locale catalog. Image dimensions match `docs/images/captures/provenance.json`. The key-file selection image shows the real credential controls and scrollbar; the recording never autoplays.

## Publication inventory and privacy

`language-pairs.json` explicitly binds all 56 English feature articles and category indexes to their complete Cantonese counterparts. Each record contains both paths and SHA-256 hashes of UTF-8 content normalized to LF line endings. Both paths also belong to the publication catalog. These bindings describe article coverage, not completed native runtime acceptance.

Run `node --test test/documentation-translations.test.js` after changing an article or its translation. Its independent required list checks complete pairing, publication inclusion, exact code blocks, inline technical literals and link targets. Negative cases exercise omitted pairs, missing files, stale hashes, unpublished articles and changed protected content. Updating a hash requires reviewing the actual translation against its source; the check cannot prove semantic translation quality or visual layout. It does not automatically regenerate the manifest or approve new articles.

The hand-written `content-catalog.json` includes every current Markdown article under `docs/features`, plus the design reference and the two fetched wiki pages. The current converter additions are [the minimal runtime recipe](../features/converter/minimal-runtime.md) and [the reviewed minimal component](../features/converter/minimal-component.md). The [native update controller](../features/release/native-update-controller.md), [desktop update workspace](../features/surface-foundation/updates-panel.md) and [schedule category](../features/schedules/README.md) are also included. Staging compares the explicit article list with the actual feature tree and fails on an omitted article.

The wiki menu still points to the complete bundled [Home snapshot](wiki/Home.md) and [continuation snapshot](wiki/CLOSEOUT_PROMPT.md), sourced from the exact wiki revision recorded in the catalog. Those historical snapshot bytes have not been edited to imply a newer wiki fetch. Current source facts belong to [current integration status](../features/platform/current-integration.md). This local inventory repair does not claim a new wiki publication or live documentation deployment.

The root build publishes a fresh stage from explicit runtime assets, conceptual diagrams and reviewed original captures. It does not recursively publish `docs/site` or `docs/images`. Raw receipts and source snapshots remain outside the deployment. An existing stage is moved to a separate ignored preservation directory before replacement, so stale files cannot remain reachable in the new stage.

`gallery-review.json` lists approved original paths and binds each to its reviewed source revision and image SHA-256. `publication.mjs` verifies these bindings, original bytes and dimensions before staging. Generated `gallery-inventory.json` is the public, selected metadata record. Missing original capture timestamps remain unavailable.

Two historical captures are withheld because their pixels contain absolute local storage or cache paths. Their original bytes were preserved privately before removal from the current tree. No image was edited or reconstructed. Current removal does not undo historical publication and does not rewrite history. New captures require individual pixel review and source-bound provenance before joining the allowlist.

## Reviewed gallery publication pipeline

The gallery keeps its finite approved inventory in `docs/site/gallery-review.json`: 14 historical originals and two explicit exclusions. No new desktop or website capture is accepted by this change. Fresh runtime and publication verification remain separate requirements.

Approved records are grouped under reviewed workflow IDs with stable anchors. Each exact image SHA-256 appears once in the visual gallery; every recorded occurrence retains its own state, source revision, original-image link, theme, renderer scale, timestamp/timezone and verification scope. A duplicate across workflows belongs visually to the first approved occurrence's workflow and remains searchable by every occurrence's workflow. Original bytes and approved paths are retained, never rewritten or discarded. Images load lazily with intrinsic dimensions; provenance uses native expandable details. Search counts image cards, hides empty workflow groups and their navigation links, and leaves exclusions visible.

The public JSON is an explicit field projection. Unknown metadata, raw receipts, process identities, machine paths and approval bookkeeping are not copied into it. New additions require an explicit approved path and reviewed source/image binding, an exact `promotionReceiptSha256`, and `reviewedBindings[path].metadataSha256` matching SHA-256 of `JSON.stringify(projectGalleryRecord(record))` after its reviewed workflow is applied. The promotion receipt remains private; its digest is a reference, not proof that a reviewer inspected pixels. Perform the source-bound promotion workflow before approving the row. No digest replaces real provenance, closure or privacy inspection.

Optional public provenance fields are `artifactSha256`, `promotionReceiptSha256`, `viewportWidth` and `viewportHeight`. Missing historical values remain absent or visibly unavailable. Capture dates and timezone come only from validated producer provenance, never filenames, filesystem timestamps or publication time. Scale describes the recorded renderer scale and does not establish physical display scaling.

Focused verification uses `node --test test/site-publication.test.js test/site.test.js`. Negative cases cover unreviewed metadata, missing promotion proof, malformed provenance, overlapping exclusions and duplicate workflow IDs. A synthetic 445-occurrence case verifies exact-byte deduplication without losing occurrence records; it is a data test, not a claim that 445 genuine captures exist. Rendered acceptance of this new grouping remains pending.
