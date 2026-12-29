# Tab colour handoff

Source dfd9fd27, desktop renderer, Dockview tab context menu. Retain the current five swatches (default plus four presets). Below them, give Custom colour and Rainbow separate named actions, with a spectrum icon for Rainbow. A selected colour always has a text equivalent. Keep the title, icon, close control and active indicator legible over every tint.

| State | Action | Result |
| --- | --- | --- |
| Preset or default | Select a swatch | Apply immediately to this tab. Default removes its override. |
| Custom | Open Custom colour | Focus a modal using the existing continuous spectrum editor, exact hex entry, channels, palettes and shared speed. Show the tab name and preview. |
| Invalid | Enter malformed text | Preserve the last valid colour. Keep validation beside the field. |
| Rainbow | Select Rainbow | Paint this tab with the shared cycle. A stationary spectrum identifies it with motion reduced. |
| Restored | Reload or move a tab | Read the override by destination ID. Ignore malformed stored values. |

Use existing Material surface, typography, spacing, focus rings and tonal buttons. Keep the editor opaque over the dimmed workspace. Scroll inside it at narrow widths. Tab and Shift+Tab stay in the dialog. Escape and Close return focus to the owning tab. Provide English, Cantonese and bilingual names. No new external assets.

Check each state at 1180 × 850 and 360 × 480, light and dark, each language, 100%, 125%, 150% and 200% scale. Exercise high and low contrast colours, resets and separate tab persistence. This handoff records intent only.

Independent review approved this design with clarifications. Only Apply or Reset commits a draft. Escape or Close discards pending edits. Reject writes after the original panel disappears. Use a full-colour stripe above a subtle surface tint to keep text and controls readable throughout the cycle. Use the appearance speed variable and stop animation for reduced motion, motion off and low stimulation.
