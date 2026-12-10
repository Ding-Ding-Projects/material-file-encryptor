# Installer builder, December 2026: design handoff

Checked-in copy of the design canvas. A board is a design, not shipped behaviour.

- `InstallerBuilder.dc.html` is the installer builder page, built from the real Virtual machines page in `material-polish-2026-12` so it keeps the same window, rail, tabs, panes, rows, chips and motion.
- Stages (the stage Tweak): empty, ready, building, failed and built.
- Targets: Inno Setup, NSIS, WiX MSI, Squirrel.Windows, 7-Zip self-extracting and zip, all from one `installer.isproj.json` project.
- Build tools are pinned by version and SHA-256. Signing is off and every installer must report NotSigned.
- The details pane has Project, Payload, Build log and Install test tabs. A failed target keeps its earlier output.

Tweaks: the shared accent, motion, dark and density, plus stage.
