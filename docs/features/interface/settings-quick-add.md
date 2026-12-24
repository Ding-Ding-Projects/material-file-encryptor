# Quick entry beside Settings pointers

## What it does

A message that tells the person to set something in Settings carries the matching input with its Save action right beside it, so the person fixes the thing where they met the message. The Settings page stays the full home of the value.

## Hand-written pointer list

`src/renderer/features/settings-quick-add/pointers.js` lists every message in the application that points at Settings. Each entry either carries a quick entry (a switch, a picker, a text box or a masked secret box) that names the stored key it writes, or is exempt with a specific reason.

| Pointer | Quick entry |
| --- | --- |
| Select an installed narration voice (English and Cantonese) | Voice picker, offered by the Choose a voice action on the "Narration unavailable" notification |
| The clean-up reminder was turned off | Turn on again action on that notification, which writes the same value as the Settings switch |
| Local access is still loading | Exempt: asks the person to wait and retry, there is no value to add |
| Sign in on the Docker Hub backup page | Exempt: credentials are entered only on the official sign-in page and never pasted here |
| Open the backup page to turn on automatic backup | Exempt: needs the sign-in above first |
| You can change language and theme later in Settings | Exempt: informational, the choices are already on the same screen |

## One writer per value

`writers.js` holds the shared writers. The quick entry and the Settings row write through the same stored key, so they cannot drift. The narration writer produces the same patch and reason as the Personalization row. The reminder switch writes through `reminder.update`, which the Settings switch also uses.

## Rules each quick entry follows

The value is validated before it is saved. A bad value saves nothing and says why, without echoing the value. A secret box is a password field, is cleared after every save attempt, is never logged and never reaches a notification, status text or error. Success is confirmed with a non-blocking notification. Controls are labelled, at least 44 px tall and keyboard reachable; the card closes with Escape. The card is created only when a real quick entry is opened, never for an exempt pointer.

## Failure modes

A writer that throws is reported as a save failure with no detail leaked. An unknown or exempt pointer builds nothing.

## Not yet verified

The picker card has not been driven in a built application. No pointer currently needs a secret box, so the masked secret path is covered by a synthetic pointer in the tests only.

## Verification

`test/settings-quick-add.test.js` checks the hand-written list and each key against its Settings row, scans the renderer source for any English "go to Settings" message that is not in the list, compares the written patch with the Personalization row, and covers validation, secret masking, throwing writers, sizing and the card lifecycle. These are source tests, not built-interface evidence.

## On the documentation website

`docs/site/site-assist.js` keeps the website's own hand-written list, `SITE_SETTING_POINTERS`. The Settings page row "Language, theme and playfulness" points at Website preferences, so it carries quick entries for Language, Appearance and Use emoji in messages, each with Save. They write through the same visitor settings store as the Website preferences rows and their command palette entries, and they validate before saving. The playfulness sliders, the workspace note about settings of the installed application, the private wording note and the Personal wording row are exempt with their reasons in the list. `test/site-assist.test.js` checks the list and the writers; the entries have not been driven in a browser yet.
