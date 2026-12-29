# Material File Encryptor

**An encrypted Windows Explorer drive with recoverable file history and an encrypted offline cache.** A native .NET engine and WinFsp adapter handle encryption and mounted filesystem operations. The desktop workspace brings storage, transfers, recovery, settings and documentation together.

[Documentation website](https://ding-ding-projects.github.io/material-file-encryptor/) · [Feature library](docs/features/README.md) · [中文文件](docs/features/README.zh-HK.md) · [Roadmap](ROADMAP.md) · [Current handoff](HANDOFF.md) · [Releases](https://github.com/Ding-Ding-Projects/material-file-encryptor/releases)

[Screenshot gallery and verified capture provenance](https://ding-ding-projects.github.io/material-file-encryptor-captures/). Historical captures retain their original source and verification scope.

**Install:** Windows 10 or 11 on x64. Download the unsigned Squirrel.Windows installer from the [releases page](https://github.com/Ding-Ding-Projects/material-file-encryptor/releases); Windows may show an unknown-publisher warning. To build from a checkout, run `build.bat /s` and then `build-installer.bat /s` (see [Build, package and verify](#build-package-and-verify)). Explorer mounting also needs the WinFsp driver.

**Price:** free. There are no purchases, subscriptions or paid features, nothing is unlocked by paying, and nothing here asks for payment details.

**Desktop icon resources:** [installed icon packaging](docs/features/desktop/installed-icons.md) documents the folder-and-lock mark, executable and shortcut resources, installer branding, and the distinction between source checks and installed verification.

![Home in the packaged app: the drive card with its space ring, the navigation tree and the tab strip](docs/images/captures/packaged-20261202/home-dark-en-1280.png)

**Contents:** [Choose a workflow](#choose-a-workflow) · [Architecture](#architecture) · [What happens to a file](#what-happens-to-a-file) · [Current captures](#current-captures) · [Build, package and verify](#build-package-and-verify) · [Security](#security-and-recovery-boundaries) · [Size and human-time estimate](#project-size-and-human-time-estimate) · [Frequently asked questions](#frequently-asked-questions) · [Documentation and contributing](#documentation-and-contributing). Long reference sections are collapsed: choose a summary line to open it.

## Material 3 redesign

The app follows the Material 3 redesign. These captures, like every capture in this README, come from the packaged application built from source `f1900c52` on 2026-12-02; see [Current captures](#current-captures) for every page, its limits and its provenance.

| Home, light theme | My drive |
|---|---|
| ![Home, light theme: navigation tree, New drive, the drive card and the tab strip](docs/images/captures/packaged-20261202/home-light-en-1280.png) | ![My drive, dark theme: file table, details pane and Transfers line](docs/images/captures/packaged-20261202/drive-dark-en-1280.png) |

| New tab catalogue | My drive, light theme |
|---|---|
| ![New tab catalogue: search every page, tool and setting](docs/images/captures/packaged-20261202/catalog-dark-en-1280.png) | ![My drive, light theme](docs/images/captures/packaged-20261202/drive-light-en-1280.png) |

| Docker Hub backup | Settings |
|---|---|
| ![Docker Hub backup with Back up all now, Restore and state filter chips](docs/images/captures/packaged-20261202/storage-dark-en-1280.png) | ![Settings with a category list and its own search](docs/images/captures/packaged-20261202/settings-dark-en-1280.png) |

**Ordinary installed 1.823.1 verification:** Version 1.823.1 is verified in the ordinary user installation from release source `14d6e07636a1f1d62e6dd345273a0c6866664562`. All 910 payload files matched; four opened-file handles resolved to ordinary installation paths. Independent queries through the existing Explorer desktop confirmed the installation folder and Desktop/Start menu shortcut targets. The installer operation returned 0. Its original continuous observer failed, so operation exit and recorded-process absence were recovered separately and remain separate verdicts. The detailed original receipts remain preserved privately. The installed English/light initial setup screen and five native window icon handles were observed with an isolated verification profile. Both ordinary-shell shortcut icon images were separately inspected and show the green folder-lock mark with the shortcut arrow; this is extracted shell-icon evidence, not a rendered Explorer/taskbar/tray screenshot. The runtime observer failed its Python-wrapper identity handshake; separate recovery found every recorded identity absent and the hidden desktop unavailable, while replacement processes were left untouched. Console observation covers only the capture interval, not startup history. Rendered taskbar/tray icons, full workflows and a disposable fresh-machine installation remain unverified. Independent recovery is now recorded separately. Canonical capture promotion remains pending because release source 14d6e07636a1f1d62e6dd345273a0c6866664562 differs from verifier checkout edf13cba77968c81a3c7eca392fdc1f740126868. The genuine capture remains private and unpromoted; no tool-context image is presented as ordinary-installed proof.

> **Historical verified baseline:** `411ce5d55b96958799d996713374b7b683552234` records verified PDF packaging and documentation catalogue caching, plus the updater controller and future release-index repair. This is a fixed evidence reference, not the latest main revision. The exact root builds and bounded component results are recorded below. Complete required features, current Material Design 3 acceptance, installed startup, automatic updating and restart continuity remain unfinished. A successful build or release does not certify those outcomes.

Promotion retries retain their verified producer identity and check exact downloaded provenance before current-main promotion. [Release delivery](docs/features/release/preview-delivery.md) distinguishes source checks, downloaded bytes and still-unverified installed behavior.

## Current interface implementation

<details>
<summary>Interface implementation status, feature ledger counts and protected mediation</summary>

The shared titlebar, main workspace, content panel, data table and selection toolbar now use registered components with their own structure, styles and connection lifecycle. Original record rows and action nodes remain in place. The combined source inventory and component checks pass 59 tests. The exact root build of composition candidate `4959f2af4a2ced2980b2a68d2ba9fb4056458e35` passed; its package contains 6,066 entries with zero privacy rejections. Bounded real captures found incomplete table focus visibility. A separately preserved inset-outline candidate exposes the sides and bottom, but its top remains covered by the header. Full rendered composition acceptance remains incomplete. Existing images retain their historical source and do not certify this newer candidate.

The feature ledger now contains 327 assessments: 109 feature families on each of the desktop, website and extension surfaces. Desktop has 99 unverified and 10 not applicable, the website 97 unverified and 12 not applicable, and the extension 98 unverified and 11 not applicable. The combined catalogue declares 1,075 concrete surfaces and 257 public routes; these are inventory counts, not completed workflows.

Protected browser mediation has focused source and compiled synthetic pipe verification. Production profile authentication controls remain unavailable until their native callbacks and real extension interactions are implemented and accepted. [Shared compositions](docs/features/interface/shared-compositions.md) · [Extension assessments](docs/features/platform/extension-assessment.md) · [Protected mediation boundaries](docs/features/interface/protected-browser-mediation.md)

</details>

## Using a locked drive in a small window

Scroll inside **My drive** to reach the drive list and the folder actions. When **Details** is docked, it scrolls separately. A narrow pane puts the folder actions below each drive name.

![Locked drive with the complete folder chooser and safety note above the drive list](docs/images/captures/locked-drive-40eec7ab.png)

[Packaged layout checks and scope](docs/evidence/locked-drive-40eec7ab.json)

## Choose a workflow

| Workflow | Behavior and guide |
|---|---|
| Create and unlock a drive | Choose separate encrypted storage and cache roots, set a password or key file, and mount for ordinary Explorer access. You can create a second drive while the first is mounted. Cheap LFS now includes an in-app GitHub account and organization browser, separate repository searches, assisted CLI sign-in, and repository creation with private or public visibility. Home drive cards also offer **Remove from list** for locked, idle drives, preserving their encrypted files. The new browser, Home control and restore retry changes still need a packaged-app walkthrough. [Drive integration](docs/features/drive/README.md) · [Multiple vaults](docs/features/drive/multiple-vaults.md) · [Split storage](docs/features/storage/split-storage.md) · [Docker Hub drive restore](docs/features/storage/docker-hub-drive.md) · [Encrypted folder images](docs/features/drive/encrypted-folder-images.md) · [Native storage](docs/features/storage/native-vault.md) |
| Work offline | Pin authenticated encrypted content in the local cache. Pending publication remains queued when the backing folder is unavailable. [Transfers and safe lifecycle](docs/features/storage/transfer-lifecycle.md) |
| Recover changes or deletions | Browse retained versions and restore recoverable Recycle Bin entries. Retention does not promise reclaimed storage. [History and Recycle Bin](docs/features/storage/history-and-recycle-bin.md) · [File activity](docs/features/storage/file-history-activity.md) |
| Transfer encrypted objects | Use a backing folder or configured encrypted Git transport. Local durability and provider upload are distinct. [Encrypted transport](docs/features/storage/git-transport.md) |
| Back up and synchronize encrypted snapshots | Open Docker Hub storage, verify sign-in, choose explicit public or private visibility, schedule synchronization, inspect immutable revisions, restore into a fresh folder and review concurrent file changes. The synthetic public-provider round trip is verified; installed scheduling and complete GUI acceptance remain pending. [Registry synchronization](docs/features/storage/registry-sync.md) |
| Host files as web links | Deploy a small download server with one click on this computer or an SSH host, optionally behind a Cloudflare tunnel, then turn any Docker Hub share into a web link with an expiry, a download limit and a QR code. The server stores only ciphertext; the browser decrypts with the key after `#`. A local build, Compose start, LAN check, GUI deployment and browser decryption were verified; the published image, SSH hosts and tunnels are not yet. [File hosting](docs/features/storage/file-hosting.md) |
| Customize the workspace | Language, appearance, typography, motion and attention controls retain their documented limits. Specialized editors and contextual guidance remain incomplete. [Settings](docs/features/interface/settings-completeness.md) · [Appearance](docs/features/interface/appearance-editor.md) · [Guidance](docs/features/interface/settings-guidance.md) · [Destructive actions](docs/features/interface/destructive-actions.md) |
| Propose a browser download | Pair explicitly, propose a public HTTPS link, then choose a native destination and confirm Start in the desktop. Pairing does not start a transfer or authenticate a browser profile. [Browser download handoff](docs/features/workflows/browser-download-handoff.md) · [Extension workspace](docs/features/workflows/browser-extension-workspace.md) |
| Inspect local tools | Conversion, local models and server preparation require their own supported providers. Their documentation does not certify complete running workflows. [Converter](docs/features/converter/README.md) · [Local models](docs/features/ollama/README.md) · [Server preparation](docs/features/server-manager/README.md) |

Browser workspace, profile mediation, native server provisioning and interface redesign source is integrated on main. Their runtime and visual acceptance remain pending and are not presented here as verified behavior.

## Architecture

The desktop sends bounded requests to the native host. Explorer uses the mounted filesystem. The engine persists encrypted objects and metadata; the configured backing-folder provider controls its own remote delivery.

<details>
<summary>Architecture diagram and the browser extension boundary</summary>

```mermaid
flowchart LR
    Desktop["Desktop workspace"] --> Main["Trusted main process"]
    Main -->|"Private pipe"| Host["Native .NET host"]
    Explorer["Windows Explorer"] --> Driver["WinFsp mounted drive"]
    Driver --> Host
    Host --> Core["Encrypted storage engine"]
    Core --> Cache["Encrypted local cache and journal"]
    Core --> Backing["Encrypted backing folder"]
    Backing --> Provider["Configured synchronization provider"]
```

The browser extension is a separate proposal surface. Its native messaging broker checks the reviewed origin, explicit pairing and desktop admission. Read-only protection observations distinguish native profile verification from shared mode; `browserPermission` remains `unavailable`. Neither a pairing session nor a protection label grants browser profile authority. See [native transport](docs/features/workflows/browser-native-host.md) and [protection observations](docs/features/workflows/browser-protection-observations.md).

</details>

## What happens to a file

Writes become durable encrypted objects and journal state before source publication. Closing the final writable handle can trigger background physical-part packing. Reads authenticate ciphertext before returning plaintext through the unlocked drive.

<details>
<summary>File workflow diagram and the physical part cap</summary>

```mermaid
flowchart TD
    Write["Write through the mounted drive"] --> Encrypt["Encrypt and authenticate records"]
    Encrypt --> Durable["Flush encrypted objects and local journal"]
    Durable --> Close["Final writable handle closes"]
    Close --> Pack["Background packing with generation checks"]
    Pack --> Queue["Queue encrypted source publication"]
    Queue --> Backing["Publish objects before commit metadata"]
    Durable --> Read["Read cached or hydrated ciphertext"]
    Read --> Verify["Authenticate before decrypting"]
    Verify --> Plain["Return plaintext while unlocked"]
```

New vaults default to an **80 MiB physical part cap (83,886,080 bytes)**. The maximum remains **90,000,000 bytes**, including authentication framing. Existing data needs explicit packing or resplitting; historical versions and pending work remain protected. See [physical packing](docs/features/storage/physical-packing.md). Existing user-data migration remains deferred.

</details>

## Current continuation

<details>
<summary>Latest recorded continuation and open work</summary>

Main 07a9d286 records the completed e7099d37 strict UTF-8 article repair. All 234 deployed files, the complete deployment archive, article bytes and exact About homepage were accepted at that observation. Later source requires its own live verification.

GUI source 04bf6c25 is preserved remotely with independent merge review and 34 focused checks. Its frozen isolated build started at 2026-10-12T22:58:04.8123288Z; package and runtime remain pending. Separate converter 18f98d53 has accepted build/package production, but actual admission d6e3 failed with BEHAVIORAL_PROBE_FAILED/provider-probe before customer input or hex sanity conversion. Its precise failed subpredicate is unknown; a typed diagnostic variant is planned, not executed.

The 105-family/210-row goal remains open, with 22 routes declared, 67 unavailable providers, zero of 4,272 accepted visual tuples and 74 design gaps. One offline-populated source unit is in progress without acceptance. Installed update and parity remain unfinished; initial installation, removal and real-data migration remain deferred. Deletion awaits the unavailable verified archive destination. See the [handoff](HANDOFF.md) and [roadmap](ROADMAP.md) for source-specific evidence.

</details>

## Source-bound verification

<details>
<summary>Verification table, unfinished delivery and the preview capture history</summary>

Evidence applies to the named source and scope. Later revisions do not inherit earlier installed or visual verdicts.

| Unit | Observed result | Limit |
|---|---|---|
| PDF packaging, `a0239c91d517ca06d9725f36dd76874f5ab33ece` | Exact `build.bat /s` exited 0. All **994 retained PDF files** match source hashes; **560 maps** are excluded. Five extracted-runtime checks cover creation/text, inspection, extraction order, rotation and metadata. Package privacy accepted **5713 entries**, zero rejected. | Existing packager omission of `yarn.lock` is separate. Upstream PDF source mappings are unavailable for runtime debugging. No installer-size or speed claim. |
| Documentation cache, `187364a3094b1f66e5798d10991f2e3d09d40af9` | Exact root build exited 0; package privacy accepted **5714 entries**, zero rejected. Production source bytes match the package. Eight focused checks passed and were independently repeated. | Installed and renderer acceptance remain separate. The cache retains parsed catalogue memory during its service lifetime. |
| Actual cache component timing | On one **7,863,011-byte** packaged catalogue, 31 alternating samples measured **17.3215 ms** fresh versus **0.0182 ms** reused request medians, and **28.5182 ms** versus **0.0065 ms** concurrent medians. First read/parse/freeze took **24.9591 ms**. | Same-host local Node component measurement. Excludes IPC, original ASAR access, renderer work and installed responsiveness. |
| Historical storage baseline | Source `e06df2a14643932f5f23289ae4eea2d8e45b3676` passed its exact build, 43 native core checks and synthetic mounted lifecycle with authenticated reopen. | Existing data migration and complete current desktop interaction remain unverified. |

[Selected public proof](docs/evidence/main-performance-20261012.json) includes package and input hashes, source bindings and limits. The build generator changed only a registered component's line endings; configured normalized source identity was proven. Original build receipts retain that observation. [Package verification](docs/features/desktop/package-integrity.md) and [catalogue caching](docs/features/platform/packaged-documentation-cache.md) describe behavior and trade-offs.

Package inspection also validates each ASAR file's declared SHA-256 and block hashes, including unpacked files. Same-length corruption and missing or malformed integrity metadata are rejected. Embedded hashes establish consistency with the archive header, not publisher authenticity; production, downloaded-byte and installed acceptance remain separate.

### Unfinished delivery and current images

The inventory contains **109 required feature identifiers and 218 desktop/website rows**. It does not count completed features. The [goal](GOAL.md), [roadmap](ROADMAP.md) and [interface design](DESIGN.md) retain the outstanding controls, guidance, accessibility, language/theme/scale states and full visual matrix.

Inspected captures of the rebuilt desktop app appear in [Current captures](#current-captures), with their receipt. The full visual matrix across every language, theme and scale remains pending.

### Verified preview captures

Earlier captures were replaced by the current ones listed below and remain unchanged in Git history, with their original dates, sources and hashes in the [preview inventory](docs/images/captures/preview/inventory.json), [preview summary](docs/images/captures/preview/verification-summary.json), [Linux provenance](docs/images/captures/provenance.json) and [Windows provenance](docs/images/captures/windows/provenance.json). These diagrams explain workflows; they are not screenshots.

Updater source and future BOM-free release-index production are delivered on main. Local installer production passed at `ab975`; main `411ce5d` retains the same complete source tree after a preserved unpublished message correction. Hosted release [v1.344.1](https://github.com/Ding-Ding-Projects/material-file-encryptor/releases/tag/v1.344.1) passed the older installed-controller metadata check with an available verdict, and its independently downloaded Setup/package bytes passed archive and embedding checks. [Selected update proof](docs/evidence/hosted-update-1344-20261012.json) keeps those results separate from pending installed GUI and actual native apply acceptance. Installed startup, ready/Later interaction, restart continuity and removal are not certified. Local models must follow the documented one-click application-managed Ollama runtime procedure. The shared instructions may be updated only after actual installation and runtime proof; no shared physical directory is implied, existing installations remain untouched, and this documentation change starts no model service. See [local model boundaries](docs/features/ollama/local-models.md).

</details>

## Storage write path and part size

<details>
<summary>Write path, publication queue and the 80 MiB physical part cap</summary>

Writes first become durable encrypted objects and journal state. Closing the final writable handle can trigger background physical-part packing. Source publication is separate and may remain queued. Reads return authenticated plaintext through the unlocked mounted drive, without a plaintext working folder.

The [file workflow diagram](#what-happens-to-a-file) above shows this sequence and its separate read and publication paths.

New vaults now default to an **80 MiB physical part cap (83,886,080 bytes)**. The maximum remains **90,000,000 bytes**, including authentication framing. This is a physical storage cap, not a plaintext allocation size. Existing data requires an explicit packing or resplitting workflow; versions and pending work remain protected. [Physical packing and migration](docs/features/storage/physical-packing.md) is the current source of truth for this behavior.

</details>

## Current evidence and its limits

<details>
<summary>Source-bound evidence table, evidence summaries and feature acceptance</summary>

Each row below applies only to its recorded source and scope. Later integration does not inherit an earlier binary, capture or installed-runtime verdict.

| Area | Source-bound result | What remains unverified |
|---|---|---|
| Latest integrated root build | `53d2b4612b96559c5afaac2c28e2888fa0a3ba91` passed the exact `build.bat /s` entrypoint with unchanged source at completion. | Packaging and installed execution of later source, full interface interaction and visual acceptance. |
| Reviewed downloadable baseline | Normal release [v1.303.1](https://github.com/Ding-Ding-Projects/material-file-encryptor/releases/tag/v1.303.1), source `3aebe66ded78bbfb0e3b8f8d829e64100371f446`: independent asset hashes, archive integrity and Setup embedding passed; all **861** extracted payload files matched. | Setup execution, installed startup, updater behavior, restart continuity and uninstall acceptance. |
| Encrypted storage packing | Source `e06df2a14643932f5f23289ae4eea2d8e45b3676`: exact root build, **43 native core checks**, synthetic mounted lifecycle and authenticated reopen passed. Measured parts fit the selected physical cap. | Existing user-data migration and the complete current desktop workflow. |
| Portable runtime provisioning | Source `33ed0f8b58b1238ff28264aa0ea8b019759a7a55`: **12 actual native pipe checks** passed, with **315 runtime files and 62 directories** read back against the pinned inventory; host exit was normal. | Java execution, a running server, active cancellation, installed lifecycle and current GUI acceptance. |
| Runtime member lifetime | Source `f2f20c077cccdbb46c572b84df8cc8fca11f89ca`: **8 synthetic lifetime checks** passed. The deliberate negative control exited 1 when protection was removed. | Complete loading-tree isolation, writable-mapping limitations, exact-version configuration admission and real server startup. |
| Compiled protection transport | Test source `adb2f92198c9cf848ddd4377cf778ce84d135da1` passed its actual compiled pipe case using the host built at `53d2b4612b96559c5afaac2c28e2888fa0a3ba91`. The provider was synthetic and browser permission stayed unavailable. An earlier timeout remains retained with its cause unknown. | A real renderer grant, installed extension identity, genuine browser/native interaction and runtime revocation. |
| Package and catalogue optimization | Source `7ad539a937f5c2828572884cc7ef7111290ba62c` removed **560 PDF source maps** while all **994 retained PDF files** remained byte-identical; the exact extracted PDF runtime round-trip passed. A separately measured catalogue cache reduces repeated service work. | Startup improvement, installed memory behavior and compressed installer-size attribution. |

Evidence summaries: [native and package boundaries](docs/evidence/resume-native-20261012.json), [component performance measurements](docs/evidence/resume-performance-20261012.json), [storage measurements](docs/evidence/storage-packing-e06df2a.json), and [release verification](docs/features/release/preview-verification.md). The native summary includes the recorded root build and compiled-pipe result with their separate source and execution limits.

### Feature and interface acceptance

The historical inventory retains **105 feature identifiers and 210 desktop/website rows**. At source `53d2b4612b96559c5afaac2c28e2888fa0a3ba91`, the supplementary registry declares **901 concrete surfaces and 94,605 independently unverified assessments**. Empty proof remains unverified. These are acceptance inventories, not a count of completed features.

Material Design 3 applies to the desktop, documentation website, extension and nested controls. Current layout, keyboard interaction, accessible names, language/theme/scale coverage, complete contextual guidance and the remaining specialized editors require real rendered evidence. The [interface design](DESIGN.md), [surface inventory documentation](docs/features/platform/documentation-and-status.md), [goal](GOAL.md) and [checklist roadmap](ROADMAP.md) describe the unfinished work.

</details>

### Current captures

Every image below is a genuine, unedited capture of the packaged application (version 0.2.0) built with `build.bat /s` from source `f1900c52` and captured on 2026-12-02 (America/Toronto). The app ran on a hidden desktop with an isolated verification profile and throwaway storage and cache folders, with made-up sample files and a made-up repository name; each page was captured through Chrome DevTools Protocol at 1280 by 800 pixels (1280 by 720 for the drive pages, so the storage path in the details pane stays out of view) or 360 by 800. The [capture provenance](docs/images/captures/packaged-20261202/provenance.json) records the executable and `app.asar` hashes, each image's hash, viewport, theme and language, whether it was viewed by eye or checked automatically, and the captures withheld because they showed a local path (wizard steps 1 and 5 and the wrong-password dialog).

Limits of these captures: GitHub sign-in and Docker Hub requests are refused in verification runs, so Cheap LFS shows its not-signed-in state and the Docker Hub backup page cannot read its status; a real upload, backup and restore are not shown. They also predate the in-app GitHub repository browser, the visibility selector, restore-folder reuse and the visible unlock progress state, so those current-source states are not represented. Two other fixes made after this build are not in the images: the active tab could be cut at the tab strip edge (fixed in `e626b31c`), and the unlock dialog showed the create wizard's review list (fixed in `eb50af63`). The Force Lock confirmation shows its Keep running button in Cantonese while the app is in English. The current branch tip is later than `f1900c52`. Earlier captures, with their original dates and provenance, are listed in the [superseded capture archive](design/superseded-captures.md).

<details>
<summary>Home, the New tab catalogue and help (13)</summary>

Home lists the drives with their space and state. The New tab button opens a catalogue of every page, tool and setting with its own search, and Help holds How it works, the documentation and the changelog.

| Home | Home, light theme | Home in Cantonese |
|---|---|---|
| ![Home: the drive card with its space ring, Open files and Open folder, and the tab strip](docs/images/captures/packaged-20261202/home-dark-en-1280.png) | ![Home, light theme](docs/images/captures/packaged-20261202/home-light-en-1280.png) | ![Home in Cantonese](docs/images/captures/packaged-20261202/home-dark-yue-1280.png) |

| New tab catalogue | New tab catalogue, light theme | How it works |
|---|---|---|
| ![New tab catalogue: search every page, tool and setting, with Opened on pages already open and Open every tab](docs/images/captures/packaged-20261202/catalog-dark-en-1280.png) | ![New tab catalogue, light theme](docs/images/captures/packaged-20261202/catalog-light-en-1280.png) | ![Help, How it works: choose encrypted storage, keep an encrypted cache and lock when finished](docs/images/captures/packaged-20261202/help-dark-en-1280.png) |

| How it works, light theme | How it works in Cantonese | How it works from the New tab |
|---|---|---|
| ![Help, How it works, light theme](docs/images/captures/packaged-20261202/help-light-en-1280.png) | ![Help, How it works, in Cantonese](docs/images/captures/packaged-20261202/help-dark-yue-1280.png) | ![How it works opened as its own tab from the New tab catalogue](docs/images/captures/packaged-20261202/how-it-works-dark-en-1280.png) |

| Documentation | Documentation, light theme | Changelog |
|---|---|---|
| ![Documentation page](docs/images/captures/packaged-20261202/documentation-dark-en-1280.png) | ![Documentation page, light theme](docs/images/captures/packaged-20261202/documentation-light-en-1280.png) | ![Changelog page](docs/images/captures/packaged-20261202/changelog-dark-en-1280.png) |

| Changelog, light theme |
|---|
| ![Changelog page, light theme](docs/images/captures/packaged-20261202/changelog-light-en-1280.png) |

</details>

<details>
<summary>Creating, locking and unlocking drives (8)</summary>

A new drive is created in a five-step dialog: Where, Backup, Details, Unlock and Review. The Backup step now includes assisted GitHub CLI sign-in, owner and organization selection, repository search, and private/public creation. If a completed Docker Hub snapshot is already restored locally, opening it again reuses that folder; progress stays visible through unlock and mount. These new states are not in the historical captures below. Force Lock asks for confirmation first. Steps 1 and 5 are not shown because they list local folder paths.

| Step 2, Backup | Step 3, Details | Step 4, Unlock |
|---|---|---|
| ![Create a drive, step 2 of 5: optional Cheap LFS backup to a GitHub repository, with the not-signed-in note](docs/images/captures/packaged-20261202/wizard-2-backup-dark-en-1280.png) | ![Create a drive, step 3 of 5: drive letter and drive name](docs/images/captures/packaged-20261202/wizard-3-details-dark-en-1280.png) | ![Create a drive, step 4 of 5: unlock with a password or a key file](docs/images/captures/packaged-20261202/wizard-4-unlock-dark-en-1280.png) |

| Cheap LFS notice | Force Lock confirmation | Drive unlocked |
|---|---|---|
| ![Notice after creating a drive without a GitHub sign-in: the drive was created, but Cheap LFS could not be set up](docs/images/captures/packaged-20261202/drive-created-notice-dark-en-1280.png) | ![Force Lock confirmation: what force lock cancels and closes before the drive locks](docs/images/captures/packaged-20261202/force-lock-confirmation-dark-en-839.png) | ![Drive unlocked notice after unlocking again with the right password](docs/images/captures/packaged-20261202/unlocked-again-dark-en-1280.png) |

| Setup guide | Setup guide, light theme |
|---|---|
| ![Setup guide: six steps from Welcome to Finish](docs/images/captures/packaged-20261202/setup-guide-dark-en-1280.png) | ![Setup guide, light theme](docs/images/captures/packaged-20261202/setup-guide-light-en-1280.png) |

</details>

<details>
<summary>Working with files (10)</summary>

The drive page shows the file table with Availability, a details pane with versions, cloud backup and the mounted drive, and the Transfers line. Available offline, History, Recycle Bin and File details each have their own page.

| My drive | My drive, light theme | My drive in Cantonese |
|---|---|---|
| ![My drive: file table with Availability, the details pane and the Transfers line](docs/images/captures/packaged-20261202/drive-dark-en-1280.png) | ![My drive, light theme](docs/images/captures/packaged-20261202/drive-light-en-1280.png) | ![My drive in Cantonese](docs/images/captures/packaged-20261202/drive-dark-yue-1280.png) |

| Available offline | Available offline, light theme | History |
|---|---|---|
| ![Available offline: files kept on this PC and the space they use](docs/images/captures/packaged-20261202/offline-dark-en-1280.png) | ![Available offline, light theme](docs/images/captures/packaged-20261202/offline-light-en-1280.png) | ![History: search, file and folder filters, versions kept and how long history is shown](docs/images/captures/packaged-20261202/history-dark-en-1280.png) |

| History, light theme | Recycle Bin | Recycle Bin, light theme |
|---|---|---|
| ![History, light theme](docs/images/captures/packaged-20261202/history-light-en-1280.png) | ![Recycle Bin page](docs/images/captures/packaged-20261202/recycle-dark-en-1280.png) | ![Recycle Bin page, light theme](docs/images/captures/packaged-20261202/recycle-light-en-1280.png) |

| File details |
|---|
| ![File details: versions and activity with date and regular expression filters](docs/images/captures/packaged-20261202/file-details-dark-en-1280.png) |

</details>

<details>
<summary>Backup, split storage, sharing and file hosting (9)</summary>

Docker Hub backup, Split storage, Shared files and File hosting keep encrypted copies elsewhere or share them. In these verification runs Docker Hub requests are refused, so the backup page shows that its status could not be read.

| Docker Hub backup | Docker Hub backup, light theme | Docker Hub backup in Cantonese |
|---|---|---|
| ![Docker Hub backup: Back up all now, Restore and the state filter chips; here the status could not be read because registry requests are refused in verification runs](docs/images/captures/packaged-20261202/storage-dark-en-1280.png) | ![Docker Hub backup, light theme](docs/images/captures/packaged-20261202/storage-light-en-1280.png) | ![Docker Hub backup in Cantonese](docs/images/captures/packaged-20261202/storage-dark-yue-1280.png) |

| Split storage | Split storage, light theme | Shared files |
|---|---|---|
| ![Split storage: the main storage folder and its locations](docs/images/captures/packaged-20261202/split-storage-dark-en-1280.png) | ![Split storage, light theme](docs/images/captures/packaged-20261202/split-storage-light-en-1280.png) | ![Shared files: Shared files, Share a file and Receive, with Revoke all](docs/images/captures/packaged-20261202/shared-dark-en-1280.png) |

| Shared files, light theme | File hosting | File hosting, light theme |
|---|---|---|
| ![Shared files, light theme](docs/images/captures/packaged-20261202/shared-light-en-1280.png) | ![File hosting: Instances, Set up and Create a link](docs/images/captures/packaged-20261202/file-hosting-dark-en-1280.png) | ![File hosting, light theme](docs/images/captures/packaged-20261202/file-hosting-light-en-1280.png) |

</details>

<details>
<summary>Local tools (17)</summary>

Local tools groups every tool by task, with search and favourites. Each tool opens in its own tab.

| Local tools | Local tools, light theme | Converter |
|---|---|---|
| ![Local tools grouped by task: Convert and create, Text and data, Share and connect](docs/images/captures/packaged-20261202/tools-dark-en-1280.png) | ![Local tools, light theme](docs/images/captures/packaged-20261202/tools-light-en-1280.png) | ![Converter](docs/images/captures/packaged-20261202/converter-dark-en-1280.png) |

| Converter, light theme | Sketch board | Screen recording |
|---|---|---|
| ![Converter, light theme](docs/images/captures/packaged-20261202/converter-light-en-1280.png) | ![Sketch board](docs/images/captures/packaged-20261202/sketch-board-dark-en-1280.png) | ![Screen recording](docs/images/captures/packaged-20261202/screen-recording-dark-en-1280.png) |

| Type generator | Base64 toolkit | Local models |
|---|---|---|
| ![Type generator](docs/images/captures/packaged-20261202/type-generator-dark-en-1280.png) | ![Base64 toolkit](docs/images/captures/packaged-20261202/base64-toolkit-dark-en-1280.png) | ![Local models](docs/images/captures/packaged-20261202/local-models-dark-en-1280.png) |

| Local models, light theme | Pair a browser | Server preparation |
|---|---|---|
| ![Local models, light theme](docs/images/captures/packaged-20261202/local-models-light-en-1280.png) | ![Pair a browser](docs/images/captures/packaged-20261202/pair-a-browser-dark-en-1280.png) | ![Server preparation](docs/images/captures/packaged-20261202/server-preparation-dark-en-1280.png) |

| Virtual disks | Documents and downloads | Live charts |
|---|---|---|
| ![Virtual disks](docs/images/captures/packaged-20261202/virtual-disks-dark-en-1280.png) | ![Documents and downloads: document workflow with Browse document, Browse project folder and New blank document](docs/images/captures/packaged-20261202/documents-and-downloads-dark-en-1280.png) | ![Live charts](docs/images/captures/packaged-20261202/live-charts-dark-en-1280.png) |

| Status | Dim sum |
|---|---|
| ![Status: whether status updates reach the status service](docs/images/captures/packaged-20261202/status-dark-en-1280.png) | ![Dim sum](docs/images/captures/packaged-20261202/dim-sum-dark-en-1280.png) |

</details>

<details>
<summary>Settings and personalization (9)</summary>

Settings has a category list with its own search. Personalization, Local access and Updates sit under Settings in the navigation tree.

| Settings | Settings, light theme | Settings in Cantonese |
|---|---|---|
| ![Settings, Startup and unlocking: start with Windows, automatic unlock and Forget saved credential](docs/images/captures/packaged-20261202/settings-dark-en-1280.png) | ![Settings, light theme](docs/images/captures/packaged-20261202/settings-light-en-1280.png) | ![Settings in Cantonese](docs/images/captures/packaged-20261202/settings-dark-yue-1280.png) |

| Updates | Updates, light theme | Personalization |
|---|---|---|
| ![Settings, Updates](docs/images/captures/packaged-20261202/updates-dark-en-1280.png) | ![Settings, Updates, light theme](docs/images/captures/packaged-20261202/updates-light-en-1280.png) | ![Personalization](docs/images/captures/packaged-20261202/personalization-dark-en-1280.png) |

| Personalization, light theme | Local access | Local access, light theme |
|---|---|---|
| ![Personalization, light theme](docs/images/captures/packaged-20261202/personalization-light-en-1280.png) | ![Local access](docs/images/captures/packaged-20261202/access-dark-en-1280.png) | ![Local access, light theme](docs/images/captures/packaged-20261202/access-light-en-1280.png) |

</details>

<details>
<summary>Narrow window (14)</summary>

At 360 pixels wide the navigation folds into the title bar, the file table becomes cards and the actions move into a bottom bar with More.

| Home at 360 pixels | Home at 360 pixels, light theme | My drive at 360 pixels |
|---|---|---|
| ![Home at 360 pixels wide](docs/images/captures/packaged-20261202/home-dark-en-360.png) | ![Home at 360 pixels wide, light theme](docs/images/captures/packaged-20261202/home-light-en-360.png) | ![My drive at 360 pixels wide: files as cards with Upload and More](docs/images/captures/packaged-20261202/drive-dark-en-360.png) |

| My drive at 360 pixels, light theme | Available offline at 360 pixels | History at 360 pixels |
|---|---|---|
| ![My drive at 360 pixels wide, light theme](docs/images/captures/packaged-20261202/drive-light-en-360.png) | ![Available offline at 360 pixels wide](docs/images/captures/packaged-20261202/offline-dark-en-360.png) | ![History at 360 pixels wide](docs/images/captures/packaged-20261202/history-dark-en-360.png) |

| Recycle Bin at 360 pixels | Docker Hub backup at 360 pixels | Split storage at 360 pixels |
|---|---|---|
| ![Recycle Bin at 360 pixels wide](docs/images/captures/packaged-20261202/recycle-dark-en-360.png) | ![Docker Hub backup at 360 pixels wide](docs/images/captures/packaged-20261202/storage-dark-en-360.png) | ![Split storage at 360 pixels wide](docs/images/captures/packaged-20261202/split-storage-dark-en-360.png) |

| Shared files at 360 pixels | Local tools at 360 pixels | How it works at 360 pixels |
|---|---|---|
| ![Shared files at 360 pixels wide](docs/images/captures/packaged-20261202/shared-dark-en-360.png) | ![Local tools at 360 pixels wide](docs/images/captures/packaged-20261202/tools-dark-en-360.png) | ![How it works at 360 pixels wide](docs/images/captures/packaged-20261202/help-dark-en-360.png) |

| Settings at 360 pixels | Settings at 360 pixels, light theme |
|---|---|
| ![Settings at 360 pixels wide](docs/images/captures/packaged-20261202/settings-dark-en-360.png) | ![Settings at 360 pixels wide, light theme](docs/images/captures/packaged-20261202/settings-light-en-360.png) |

</details>
## Build, package and verify

**Windows 10/11 x64 is the delivery target.** The quickest start from a checkout is one command, which fetches the pinned tools, asks what to build, builds it and starts the application ([setup command](docs/features/release/setup-command.md)):

```bat
setup.bat
```

The same steps run through the real root entrypoints:

```bat
build.bat /s
build-installer.bat /s
```

The first builds the product. The second produces the genuine **unsigned Squirrel.Windows** installer. Unknown-publisher warnings are expected. [Bootstrap](scripts/bootstrap.ps1) uses [pinned dependency metadata](dependencies.json), obtains missing supported tools and reuses verified caches. Explorer mounting requires the genuine WinFsp driver and user-supplied elevation where applicable. A required license, unavailable credential or restart remains a separate boundary.

**Command on PATH:** installing puts the `mfe` command on the per-user PATH without an extra step or an administrator prompt. The installer writes one launcher, `mfe.cmd`, into the fixed folder `%LOCALAPPDATA%\MaterialFileEncryptor\bin` and appends that folder to the user `Path` value only when it is not already listed, keeping every other entry and the stored value type unchanged. Updates rewrite the launcher and never add a second entry; uninstalling removes only that entry and the launcher. A portable copy does not change PATH. Open a new terminal after installing to use it ([command on PATH](docs/features/desktop/install-on-path.md)).

Local checks are separate from production:

```powershell
pwsh -NoProfile -File scripts/verify-local.ps1
```

This script runs broad local checks; consult affected feature documentation for focused checks. Production GitHub Actions runs builds and packaging without tests or lint. Build, package inspection, native execution, GUI interaction and release delivery are separate verdicts.

```mermaid
flowchart LR
    Source["Exact source revision"] --> Build["Root build entrypoint"]
    Build --> Package["Root installer entrypoint"]
    Package --> Bytes["Inspect package and downloaded bytes"]
    Bytes --> Install["Verify installation and updating"]
    Install --> Runtime["Verify native and GUI workflows"]
    Runtime --> Evidence["Review source-bound evidence"]
    Evidence --> Release["Verify normal release and documentation delivery"]
```

The verification diagram is a path, not a claim that every step passed. Releases must have draft and prerelease flags false, an immutable unique tag, intended source and verified assets. Hosted metadata alone does not prove installation or runtime behavior.

## Security and recovery boundaries

<details>
<summary>Security, privacy and recovery boundaries in full</summary>

- Keep credentials and backups outside storage/cache roots. There is no promised password-recovery service.
- Password or key-file credentials protect the vault key. Content, namespace metadata, journals and history use authenticated encryption. [Native storage](docs/features/storage/native-vault.md) specifies the format.
- Storage and cache roots must be separate and non-overlapping. Managed symbolic-link and reparse paths are rejected.
- Applications receive plaintext through the unlocked drive. Copying outside it intentionally creates plaintext; Windows or other applications may also retain temporary data.
- Startup registration and current-user protected automatic unlock are separate controls. Automatic unlock does not protect data from an already unlocked operating-system session.
- Local durability, source publication and synchronization-provider upload are distinct. Ciphertext sizes, object counts and activity timing are not hidden.
- History and recycling preserve recovery without promising secure erasure or reclaimed space. Failed operations retain recovery state.
- Browser pairing is deliberate and temporary. Downloads still require a desktop destination and confirmation. Read-only protection observations cannot authorize browser profile access or personal wording.
- Server preparation verifies reviewed files without accepting the server license, installing Java globally or starting a server. Local process, local Docker, SSH process and SSH Docker operational acceptance remain unavailable until their own requirements are met.
- Existing installations, mounted user data and incomplete branches remain protected while verification continues.

</details>

## Project size and human-time estimate

**Estimate, not a measurement:** writing this project by hand would plausibly take one person about **153.1 to 306.3 person-months** (3,063 to 6,126 working days). Nobody built it that way; this gives a sense of scale and is not a claim about effort, quality or value.

| Hand-written code | Files | Non-blank lines | Multiplier | Weighted lines |
|---|---:|---:|---:|---:|
| Application source (JavaScript) | 661 | 65,606 | 1 | 65,606 |
| Native engine and drive adapter (C#) | 67 | 9,572 | 1.5 | 14,358 |
| Styles and markup (CSS, HTML) | 59 | 4,969 | 1 | 4,969 |
| Tests | 614 | 51,232 | 1 | 51,232 |
| Build, release and tooling scripts | 164 | 16,983 | 1 | 16,983 |
| **Total** | | **148,362** | | **153,148** |

**Arithmetic:** 153,148 weighted lines ÷ 50 lines per day = 3,063 days, and 153,148 ÷ 25 = 6,126 days; at 20 working days per month that is 153.1 to 306.3 person-months.

**Assumptions:** 25 (conservative) to 50 (optimistic) non-blank lines per 8-hour day of finished, reviewed, debugged code, a common industry rule of thumb rather than a measurement of this team. The native engine counts at 1.5 times because encrypted storage and a filesystem adapter are harder than their size suggests. Part of the application source is written as long lines, so line counts understate it. Design, research and review time beyond the test code are not included.

**Left out, exactly as the line count leaves them out:** images, JSON data and catalogues, and other non-code files (578 files); Markdown prose (counted separately, not estimated) (311 files); design reference prototypes (285 files); vendored, bundled or build-output trees (20 files); lockfiles (1 files). Markdown prose (22,622 non-blank lines in 311 files) is not estimated.

Reproduce it with `node scripts/human-time-estimate.mjs` (prints the same table from `git ls-files`) and refresh this block with `node scripts/human-time-estimate.mjs --write`. The block may lag the tree by up to 10 percent before `--check` and the test fail.

## Frequently asked questions

The same questions appear in the app (Help, FAQ) and on the [website FAQ page](https://ding-ding-projects.github.io/material-file-encryptor/faq.html).

### Getting started

<details>
<summary>Do I need a cloud account?</summary>

No. The storage folder can be local. OneDrive and Google Drive are examples of services that can synchronize the encrypted folder; the design does not depend on either provider. In the app: **My drive** · [Read the guide](docs/features/drive/README.md)

</details>

<details>
<summary>Is the website the encryption app?</summary>

No. The website is the project’s public documentation. The application is a separate Windows desktop program. The website cannot open, unlock, or encrypt a drive. In the app: **How it works** · [Read the guide](docs/features/README.md)

</details>

<details>
<summary>Does it cost anything?</summary>

No. Material File Encryptor is free. There are no purchases, subscriptions or paid features, and nothing in it asks for payment details. In the app: **How it works**

</details>

### Unlocking and keys

<details>
<summary>How do I unlock a drive?</summary>

Choose the drive and enter its password or choose its key file. The drive is then mounted as an ordinary Explorer drive. Lock unmounts it and clears the key; if a program keeps a file open, Lock refuses and Force lock is the way out. In the app: **My drive** · [Read the guide](docs/features/drive/README.md)

</details>

<details>
<summary>Password or key file: which should I use?</summary>

Either one protects the drive’s random master key, through PBKDF2-HMAC-SHA-256 with 600,000 iterations and AES-256-GCM. A password is something you type; a key file is a file of 32 bytes to 1 MiB whose exact contents are the credential. A drive uses one of the two. Keep a safe copy of it outside the drive’s storage and cache folders. In the app: **My drive** · [Read the guide](docs/features/storage/native-vault.md)

</details>

<details>
<summary>What if I lose my password or key file?</summary>

There is no recovery service and no back door: without the password or key file, the drive’s contents cannot be decrypted. Automatic unlock, if you turned it on, is tied to your Windows account on this computer and does not replace the password or key file. Keep a recovery copy somewhere safe, outside the storage and cache folders. In the app: **Settings** · [Read the guide](docs/features/storage/native-vault.md)

</details>

<details>
<summary>What does automatic unlock do, and is it safe?</summary>

It is optional, under Settings, Startup and unlocking. It saves the drive key protected by Windows DPAPI for your Windows account, so that account can open the drive without the password; the password and key-file path are not saved. It protects the saved key at rest, not an already signed-in Windows session. Starting with Windows is a separate setting. Turning automatic unlock off deletes the saved key; do that before uninstalling, because uninstalling keeps it. In the app: **Settings** · [Read the guide](docs/features/drive/README.md)

</details>

### Folders, sync and offline

<details>
<summary>Does encrypted mean uploaded?</summary>

No. Encryption describes the stored file contents. Your sync service manages cloud upload and reports its own progress, errors, and conflicts. In the app: **My drive** · [Read the guide](docs/features/storage/transfer-lifecycle.md)

</details>

<details>
<summary>Why are there two folders, storage and cache?</summary>

The storage folder holds only encrypted objects and is the one a sync service may copy. The cache folder holds this computer’s encrypted copies and the encrypted journal. They must be separate and must not overlap, and symbolic links or junctions there are refused. Neither ever holds decrypted files. In the app: **My drive** · [Read the guide](docs/features/storage/native-vault.md)

</details>

<details>
<summary>Can I keep the storage folder in a cloud sync folder?</summary>

Yes. Choose a folder your sync service watches, for example OneDrive or Google Drive, as the storage folder, and keep the cache folder outside it. Each computer publishes its own encrypted changes instead of overwriting one file, and edits made on two computers at once keep both versions, with one marked as a conflict copy. In the app: **My drive** · [Read the guide](docs/features/storage/native-vault.md)

</details>

<details>
<summary>What can someone see in the storage folder while the drive is locked?</summary>

File and folder names, contents, file lengths, timestamps and history are encrypted. The drive’s configuration file stays readable: its identifier, credential type, key-derivation settings and wrapped key. The sizes of the encrypted objects, how many there are and when they change are not hidden. In the app: **How it works** · [Read the guide](docs/features/storage/native-vault.md)

</details>

<details>
<summary>Can I use my files offline?</summary>

Yes, for content that is on this computer. Content downloads on demand; Keep offline pins chosen files so their encrypted bytes stay in the local cache, and you read them through the unlocked drive. Changes made while the storage folder is unreachable stay queued until it is back. Pinning cannot bring back bytes that were never downloaded. In the app: **Available offline** · [Read the guide](docs/features/storage/transfer-lifecycle.md)

</details>

<details>
<summary>What is the part size, and should I change it?</summary>

Files are stored as encrypted parts. New drives use an 80 MiB cap per part (83,886,080 bytes); the largest allowed is 90,000,000 bytes, including encryption framing. A changed cap applies to new and edited files. Existing files keep theirs until you pack or resplit them, and their history stays protected. In the app: **Docker Hub storage** · [Read the guide](docs/features/storage/physical-packing.md)

</details>

<details>
<summary>Is a file I copy out of the drive still encrypted?</summary>

No. Programs read plaintext through the unlocked drive, so copying a file somewhere outside it creates an ordinary unencrypted copy. Windows and other programs may also keep temporary data of their own. In the app: **My drive** · [Read the guide](docs/features/drive/README.md)

</details>

### History and recovery

<details>
<summary>How do I get back an older version of a file?</summary>

A version is kept after a file has been unchanged for 30 seconds, or when you choose Save version now, and versions are kept forever by default. Open History, pick a version and restore it: it becomes the current content as a new version, and the replaced content is kept too. In the app: **History** · [Read the guide](docs/features/storage/history-and-recycle-bin.md)

</details>

<details>
<summary>Does emptying the Recycle Bin delete files for good?</summary>

No. Deleted files and folders go to the app’s Recycle Bin, where you can search and restore them; restoring into an occupied place keeps both copies. Emptying the bin removes its entries, but their versions stay recoverable through History. It does not promise permanent erasure or reclaimed space. In the app: **Recycle Bin** · [Read the guide](docs/features/storage/history-and-recycle-bin.md)

</details>

<details>
<summary>What happens if my computer restarts or loses power while a drive is unlocked?</summary>

A write is acknowledged only after its encrypted data and journal entry are on disk. On a clean Windows shutdown the app locks the drive first. After a crash or power loss, the next unlock replays the journal, so acknowledged writes are kept; a write that was not yet acknowledged may be missing, but a half-written one is never shown. In the app: **My drive** · [Read the guide](docs/features/drive/README.md)

</details>

<details>
<summary>What can other people see in a Docker Hub backup?</summary>

Backups go to a public repository. Only encrypted data is uploaded, but anyone can see that the repository exists, how many drives and snapshots it holds, their sizes, backup times and drive labels. File names and contents are never visible. Nothing is uploaded automatically until you turn on automatic backup. In the app: **Docker Hub storage** · [Read the guide](docs/features/storage/automatic-backup.md)

</details>

### Installing and updates

<details>
<summary>What do I need to install?</summary>

Windows 10 or 11 on x64, and the WinFsp driver, which mounts the drive in Explorer. If the driver is missing, the app says so and leaves the drive unmounted. The setup guide checks for it without changing anything. In the app: **Setup guide** · [Read the guide](docs/features/drive/README.md)

</details>

<details>
<summary>Where do I download a release?</summary>

From the project’s GitHub releases page, where each release names its exact source revision. The installer is an unsigned Squirrel.Windows preview. Keep independent backups of files you use for evaluation. In the app: **Updates** · [Read the guide](docs/features/release/preview-delivery.md)

</details>

<details>
<summary>How do updates work?</summary>

In the installed app, check from Settings, Updates or the command palette. An update is downloaded and checked against the published hashes, then a banner offers Restart to install update or Later. Nothing restarts unless you choose it, and the update waits while work is running. A copy that was not installed with Setup cannot update itself. In the app: **Updates** · [Read the guide](docs/features/release/native-update-controller.md)

</details>

<details>
<summary>Why does Windows warn about an unknown publisher?</summary>

The installer and its updates are not code-signed, so Windows may show an unknown-publisher warning. The update check proves a package matches the published release hashes, not who made it. Download only from the project’s releases page. In the app: **Updates** · [Read the guide](docs/features/release/preview-delivery.md)

</details>

## Documentation and contributing

Browse [all categories](docs/features/README.md), [storage](docs/features/storage/README.md), [desktop verification](docs/features/desktop/README.md), [interface](docs/features/interface/README.md), [access](docs/features/access/README.md), [platform](docs/features/platform/README.md), [release procedures](docs/features/release/README.md), [changelog](CHANGELOG.md), [deployed library](https://ding-ding-projects.github.io/material-file-encryptor/library.html) and [wiki snapshot](https://ding-ding-projects.github.io/material-file-encryptor/wiki.html). Live documentation delivery is separate from this source revision.

Read [AGENTS.md](AGENTS.md), the handoff and affected documentation before editing. Preserve unrelated work, reconcile fetched history, use the root entrypoints, run proportionate local checks and retain failed receipts. Integrate completed work into `main`, push it and verify the remote ref. Keep unfinished work explicitly incomplete, never force-push without reviewed authorization, and never delete uncommitted, unmerged or unpushed work.

Keep credentials, private instructions, machine paths and unapproved data out of source and published material. Review text and pixels before publication. Agents must never initiate restart, shutdown, sign-out, sleep or hibernation of the user's current computer. User-approved settings changes are separate from actual power actions; native elevated consent comes from the user. External communications require explicit authorization.

The root [CONTRIBUTING.md](CONTRIBUTING.md), [SECURITY.md](SECURITY.md), [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md) and [LICENSE](LICENSE) files appear as tabs above this README on GitHub, so they are not repeated here.

## Agent conversation vocabulary

Agents working in this repository use the shared private conversation vocabulary defined in
the maintainer's canonical agent instructions for every reply, including chat prose, visible
reasoning, status lines, and task or session titles. Read those instructions and apply them
in full. They are deliberately not restated here, because this file is part of this
repository's public record.

That vocabulary never appears in anything published. Keep it out of commit messages, branch
names, code, code comments, test names, documentation, this file, issues, pull requests,
discussions, release notes, published sites, logs, and every other file in this repository.
Published writing uses ordinary professional English, and exact technical identifiers always
keep their literal spelling. The single documented public-safe exception is named in those
canonical instructions; do not infer any other.

Scan any text bound for a public surface against that vocabulary before publishing it. A
reviewer cannot tell a correct release note from a leaking one by reading it, so the scan is
a step, not a habit.

## Guidance and responsive interface candidate

<details>
<summary>Guidance playgrounds, responsive documentation controls and the table focus ring</summary>

The current candidate replaces persistent guidance text entries with accessible information icons and isolated worked examples. All 88 static settings descriptors have authored practice fixtures; scheduled scalar values, clear actions and snapshot operations have separate synthetic examples. Other control families and the complete built acceptance inventory remain unfinished. See [guidance playgrounds](docs/features/interface/guidance-playgrounds.md) for exact boundaries and remaining work.

Every capable control in the desktop shell markup, on the website's home page and shared preferences dialog, and in the browser extension popup and workspace now has its own compact information icon immediately before it. The icon opens a control-specific explanation, guided steps and an isolated worked sample that never starts the real operation or reads a live value. A guard test removes the icon, the target binding, the keyboard action and the contextual panel one at a time and requires each removal to fail, and a coverage test reads each page's markup so an unexplained control fails. Controls that feature modules create after start-up are not covered yet, and no built-app capture of these icons is recorded. See [information icons](docs/features/interface/info-icon-guidance.md).

The desktop app also has a first-run [setup guide](docs/features/interface/setup-guide.md): language and appearance, a read-only WinFsp and server runtime check, naming a drive and opening the existing create or unlock dialog, and showing the browser pairing code. It saves progress, can be skipped, works from the keyboard, and reopens from Help or the command palette. Its source checks use fakes for the preference, driver, dialog and pairing services; a built-app run and capture of the first-run flow are not recorded yet.

Public document controls now prepare real Material Web components before listeners and localization snapshots. The navigation menu follows its measured header height, and tab information panels use the actual navigation scrollport width. Focused source checks pass; two representative source-bound documentation captures are inspected and inventoried. The full language/theme/scale matrix and live publication checks remain pending. Existing historical images retain their original provenance.

The table keyboard-focus ring now paints above sticky headers. Independent review verified twelve source-bound captures and unchanged geometry at both desktop sizes. This bounded English, scale-1 result does not complete the full visual acceptance matrix.

</details>

## Browser workflow source update

<details>
<summary>Browser workspace notes and external-editor workflow (English and Cantonese)</summary>

The browser workspace includes full note reading and an external-editor workflow using native file selection, signed-editor selection and explicit desktop confirmation. See [browser workflows](docs/features/browser/README.md) for behavior and verification boundaries. Current installed-extension, native-dialog and visual acceptance remains pending; earlier captures retain their original source identity.

瀏覽器工作區加入完整筆記閱讀，同經原生檔案選擇、已簽署編輯器選擇及桌面確認嘅外部編輯流程。行為同驗證邊界見[瀏覽器工作流程](docs/features/browser/README.zh-HK.md)。目前安裝後擴充功能、原生對話框同畫面驗收仍然待做，舊畫面證據保留原本來源身份。

</details>

**Encrypted registry storage:** [backup, restore and configurable synchronization](docs/features/storage/registry-sync.md) describes immutable revisions, multi-computer conflicts, mounted snapshots and signed-in background schedules. The direct Docker Hub storage entry is included in normal release v1.851.1. The [synthetic public-provider round trip](docs/evidence/registry-public-6bf655f9.json) and [source-bound root build](docs/evidence/registry-build-015bfac7.json) have independent evidence; installed scheduling and complete GUI acceptance remain pending.

Selected-session registry conflict review now includes strict reviewed-version validation and a main-owned confirmation boundary in local source. Packaged and mounted acceptance remain pending; see [registry synchronization](docs/features/storage/registry-sync.md#version-bound-conflict-review) for the current behavior and evidence limits.

[Reviewed historical screenshot gallery](https://ding-ding-projects.github.io/material-file-encryptor-captures/) contains the separate public evidence inventory and its limits. Current registry/conflict runtime screenshots remain pending.

Registry storage source now includes guided official device sign-in and an explicit public/private destination choice. Existing private settings retain their visibility. Focused source checks pass; the rebuilt sign-in flow, console teardown and production round trip remain unverified. See the [guided sign-in documentation](docs/features/storage/registry-sync.md#guided-sign-in-and-explicit-visibility).

Open **Docker Hub storage** from the main navigation to reach sign-in and backup destination setup directly. The storage view leads with sync, schedule and restore controls, while retaining packing and image export below them. The downloaded console relay has separate [native lifecycle evidence](docs/evidence/registry-login-native-81cb8ca5.json); live interface and installed-update verification remain distinct.

## Dim Sum condition

The dim sum code (the dim sum surprise, its switch and the dim sum release code
names) can never be turned off and may not be modified, removed or bypassed
without written permission. See `ADDITIONAL-TERMS.md`.

## Feature conditions

Each feature the software ships is protected by its own condition in `ADDITIONAL-TERMS.md`. No one may modify,
remove, disable or bypass a protected feature without written permission.
