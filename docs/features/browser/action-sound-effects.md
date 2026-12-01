# Action sound effects in the browser extension

The extension plays short, quiet sounds for a few meaningful outcomes, and everything it tells you with sound is also shown as text on screen. Sounds are optional and never change what an action does.

## Which actions have a sound

| Outcome | Cue |
| --- | --- |
| A setting (language, theme, playfulness, emoji, display name or accent) was saved | one soft tick |
| A setting could not be saved to this browser | a falling pair of notes |
| A personal wording file dropped on the workspace or popup was applied | a rising pair of notes |
| A dropped wording file was refused | a falling pair of notes |
| **Play a test sound** in Personalization | the rising pair |

Moving between sections, pairing and other actions have no sound. The cue only plays after the outcome is known, so a refused or failed action never plays the success pair.

## Settings

Personalization, under **Sound effects**, holds the controls. They are saved in this browser, apply on the next cue without a reload, and the popup reads the same settings.

- **Play short sounds for actions** is the master switch. When it is off, nothing plays and the other controls are disabled.
- **Sound volume** goes from 0 to 100. Zero is muted.
- **Quiet hours** silences cues between two hours on a 24-hour clock. A window may wrap midnight (22:00 to 07:00). If the two hours are equal there is no quiet window.
- **Play a test sound** plays the success cue and says in text what happened: played, off, muted, quiet hours, skipped because another sound was still playing, or audio unavailable.

The extension has no separate reduced-sound preference, so volume 0 and the switch are the ways to silence it. Nothing here changes the computer's audio settings.

## How it works

All cues go through one playback service in `browser-extension/sound-effects.js`. Tones are synthesised with the Web Audio API, so there are no audio files and no network requests. The service is non-blocking: it never waits, never throws and returns one word describing what it did. If audio is unavailable or the platform refuses playback, the action result is unchanged and the next cue tries again. A cue that arrives while another is still sounding is skipped, so repeated actions never pile up into noise.

## Failure modes

- Saved sound settings that are unreadable, too large or tampered with fall back to the defaults, and Personalization says so.
- If the browser cannot store the settings, the change still applies to the open page and the status line says it was not saved.
- Browsers may keep audio suspended until you interact with the page. The first cue after that point plays normally.

## Security and privacy

Sound settings contain only a switch, a volume and two hours. They are kept in this browser's extension storage and are never sent anywhere.

## Verification

`test/browser-extension-sound.test.js` checks the settings schema, the switch, volume, quiet hours across midnight, the overlap guard, unavailable audio, write failures, the settings controls and their persistence, and that the options page, the popup and the build are wired to the one service. A headless browser pass served the staged extension pages at 360 pixels wide and confirmed the controls, immediate persistence and the cue frequencies through a stubbed audio context. Playback through a real audio device and an installed extension are not verified.
