# Feature documentation

## Storage and drive

- [Account publication and browser download handoff](workflows/README.md)

- [Encrypted storage and offline cache](storage/native-vault.md)
- [History and Recycle Bin](storage/history-and-recycle-bin.md)
- [Selected-file versions and encrypted activity](storage/file-history-activity.md)
- [Managed transfers, journal and safe lifecycle](storage/transfer-lifecycle.md)
- [Encrypted Git transport](storage/git-transport.md)
- [Windows Explorer drive and native protocol](drive/README.md)

## Desktop workflows

- [Shared tabs, search, command palette and notifications](surface-foundation/README.md)
- [Language, narration, schedules and attention modes](interface/local-personalization.md)
- [Element appearance editor and logo customization](interface/appearance-editor.md)
- [Local personal vocabulary](interface/personal-vocabulary.md)
- [Access, authenticator and support desk](access/local-access.md)
- [Local file converter](converter/README.md)
- [API machine](tools/api-machine.md)
- [Website builder](tools/site-builder.md)
- [Installer builder](release/installer-builder.md)
- [Setup command](release/setup-command.md)
- [Reviewed minimal media component](converter/minimal-component.md)
- [External schedule sources](schedules/external-sources.md)
- [Local model suite](ollama/README.md)
- [Offline documentation, changelog, status and delivery inventory](platform/documentation-and-status.md)
- [Modern surfaces and clearable fields](interface/modern-fields.md)
- [Startup registration readback](interface/startup-registration.md)

## Verification and delivery

- [Native helper measurements and strict limits](performance/native-helper.md)
- [Desktop packaging and verification](desktop/README.md)
- [Preview verification and delivery](release/preview-verification.md)
- [Current integration status](platform/current-integration.md)
- [Native update controller and recovery boundary](release/native-update-controller.md)
- [Desktop update workspace](surface-foundation/updates-panel.md)
- [Interface design](../../DESIGN.md)

## Tools, guidance and project records

- [Type generator](batch-j/quicktype-studio.md), [Base64 toolkit](batch-j/base64-tools.md), [Sketch board](batch-j/drawing-board.md) and [Virtual disk manager](batch-j/virtual-disks.md)
- [Onboarding wizard](batch-j/onboarding-wizard.md), [Take a tour](batch-j/take-a-tour.md), [Browser-style tabs](batch-j/tabs.md), [Command palette](batch-j/command-palette.md) and [Context menus](batch-j/context-menus.md)
- [Built-in authenticator](batch-j/authenticator.md), [Unlock ladder](batch-j/unlock-ladder.md), [School mode](batch-j/school-mode.md), [Spoken narration](batch-j/narration.md) and [Dim sum surprise and catalogue](batch-j/dim-sum.md)
- [Status page and Status Hub](batch-j/status-hub.md)
- [File hosting setup command](batch-j/file-hosting-setup.md) and [Release line counts](batch-j/release-line-counts.md)
- In progress: [Virtual machine manager](batch-j/vm-manager.md), [Minecraft whitelist approval](batch-j/minecraft-whitelist.md) and [Application extensions](batch-j/extension-support.md)

## Every category

- [Access, locks and support](access/README.md)
- [Appearance](appearance/README.md)
- [Browser extension](browser/README.md)
- [File converter](converter/README.md)
- [Desktop packaging](desktop/README.md)
- [Drive](drive/README.md)
- [Interface](interface/README.md)
- [Local models](ollama/README.md)
- [Performance](performance/README.md)
- [Platform and documentation](platform/README.md)
- [Releases and updates](release/README.md)
- [Schedules](schedules/README.md)
- [Server manager](server-manager/README.md)
- [Storage](storage/README.md)
- [Shared surfaces](surface-foundation/README.md)
- [Workflows](workflows/README.md)
- [Tools, guidance and project records](batch-j/README.md)

Each article distinguishes source implementation, focused checks, host integration and actual runtime acceptance. The feature delivery inventory (`contracts/feature-delivery.json`, 133 features on the desktop, website and extension surfaces) keeps every row unverified until its complete evidence exists. Historical captures and releases retain their original source boundaries.

The application introduces no public HTTP API. Its native JSONL channel and privileged feature bridge are local protocols, not a public web API. The local model service consumes Ollama's API, and the status module consumes its configured service. No new Postman collection is applicable to these modules.

- [Browser workflows](browser/README.md)
