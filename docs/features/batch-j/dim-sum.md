# Dim sum surprise and catalogue

## What it does

Dim sum is the application's playful side. Occasionally, at startup, a photo of a dim sum dish appears with its English and Chinese names, and a dim sum catalogue page lets you browse the whole public collection.

## The startup surprise

- About one start in ten, within the first 15 seconds, a dish appears.
- It never appears on the first run, in School mode, during quiet hours, while an update check, an error, a dialog or other work is in progress, or after you have started using the window.
- Photos come only from the published public dim sum catalogue and are verified before they are shown. Nothing is stored in this repository.

## The catalogue page

Nothing is requested until you press **Load**. Search, category filters and your personal list run locally, and illustrations are fetched one at a time, only when you ask for them. Names show in English, Chinese or both, following the language setting.

## Current state

Built: the startup surprise with all its conditions, and the catalogue page with search, categories and a personal list.

In progress: a Settings switch for the surprise that playfully springs back on, and the startup photo on the website.

## Verification

`test/dimsum-catalogue.test.js` covers catalogue loading, search, categories and image requests with a fake catalogue.

## Suggested articles

- [Startup photo host](../interface/startup-photo-host.md)
- [School mode](school-mode.md)
- [Unlock ladder](unlock-ladder.md)
