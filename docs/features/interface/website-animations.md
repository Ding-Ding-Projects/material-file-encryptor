# Website animations and transitions

## What it does

The documentation website lets each visitor choose how its animations move. Open **Website preferences** from the page header or footer and find **Animations and transitions**. Every choice is saved in this browser only and applies at once, on every page, without a reload.

## Overall choices

| Control | What it does |
| --- | --- |
| Website animations | Full plays the animations. Reduced and Off stop every animation and transition on the website. |
| Animation profile | Calm, Standard, Expressive or Playful. Choosing a profile sets every kind below to that profile's values. |
| Overall animation speed | Speeds every animation up or slows it down together, from 0.25× to 2×. |

## Each kind of animation

Each animated element kind has its own card with an on switch, a speed from 0.25× to 3×, a style, **Preview** and **Reset**.

| Kind | What moves |
| --- | --- |
| Page transitions | Moving from one page of the website to the next. |
| Page entry | The headline and opening section as a page loads. |
| Lists and cards appearing | Cards and list items arriving one after another. |
| Scroll reveals | Sections fading in as you scroll to them. |
| Card hover | Cards and diagram blocks lifting under the pointer. |
| Menus | The navigation and Explore menus opening. |
| Dialogs | The preferences dialog opening. |
| Buttons | Buttons and chips responding to hover and press. |
| Important button glow | The soft glow around the main download button. |
| Important button sheen | The light that sweeps across the main download button. |
| Notifications | Short messages sliding in at the edge of the page. |
| Drawn lines and checks | Illustration strokes and check marks drawing in. |

The styles are Standard, Emphasized, Spring, Gentle and Linear. A kind's speed multiplies the overall speed, so a kind at 2× with the overall speed at 2× plays four times as fast as the profile's own timing.

Turning a kind off stops it completely, including the looping glow and sheen, from the first frame of the next page. Changing a speed or style plays that kind once on its preview sample, and **Preview** plays it again. **Reset** puts one kind back to its profile value, and **Reset all animations** goes back to the defaults.

The **Settings** page edits the same choices, with the duration in milliseconds and the travel distance as well, so the two always agree.

## Reduced motion

- When the device asks for reduced motion, the website shows no animation whatever is chosen here. The editor says so, previews do nothing, and your choices are kept for when that changes.
- Website animations set to Reduced or Off, the Motion setting set to Reduced, and the Plain look also stop all animation, and the editor names the reason.
- Low stimulation stops the looping glow and sheen of the main download button.

## Storage

The choices are stored under one key in this browser's local storage. Nothing is sent anywhere. If storage is unavailable, the choices last until the page is closed.

## Verification

`test/site-motion-preferences.test.js` covers the element kinds, per-kind speed, style and off, limits on stored values, the live change and preview, single and full reset, the reduced-motion and Plain look refusals, the generated dialog markup and its Cantonese text, and the stylesheet hooks for the menus, buttons, glow and sheen. These tests run with a stand-in document; no browser run of the dialog is recorded.

## Suggested articles

- [Animation and Transition authoring](animation-transition.md)
- [Material dialogs and motion](material-dialogs-and-motion.md)
