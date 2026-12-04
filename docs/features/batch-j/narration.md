# Spoken narration

## What it does

The narrator reads notifications and status changes aloud with the voices installed on the computer. It is meant for people who want to hear what happened without looking at the screen.

## How it works

- English messages use an English voice and Cantonese messages use a Cantonese (Hong Kong) voice. In bilingual mode both are spoken in turn.
- You can pick a voice for each language; when none is picked, a local voice is chosen automatically.
- Rate and pitch can be adjusted.
- When a screen reader is active, the narrator stays silent so the two do not talk over each other.
- If no suitable voice is installed, a notification says so and offers a voice picker right there.
- Repeated messages are not read again in quick succession.

## Current state

Built: narration of notifications in English and Cantonese, voice selection, rate and pitch, screen reader detection and the missing-voice notice.

In progress: showing which voice is in effect, an explicit "Choose automatically" option per language, limits per message category, and narration controls on the website.

## Verification

`test/notification-narration.test.js` covers voice choice, queueing, the screen reader rule and the missing-voice path with fake speech engines.

## Suggested articles

- [Language, narration, schedules and attention modes](../interface/local-personalization.md)
- [School mode](school-mode.md)
- [Quick entry beside Settings pointers](../interface/settings-quick-add.md)
