# Startup & unlocking • drive picker

Desktop renderer, Settings / Startup & unlocking, based on ec6beee8. The separate Start with Windows switch stays global. Use the existing solid surface and tonal selection roles, inherited type, rounded corners and high-contrast focus. No new assets or animation.

## Reference layout

    Start with Windows                                 [on]

    Drive for automatic unlock
    [ Search drives by name, letter or status        ][.*]
    ┌────────────────────────────────────────────────────┐
    │ ✓  Documents · M: · Mounted · Primary drive         │
    │    Archive · R: · Locked                           │
    └────────────────────────────────────────────────────┘
    Automatically unlock Documents · M:               [off]
    [Existing protection explanation]
    [Existing saved-key disclosure]       [Forget saved credential]

## Interaction and states

- Use configured session summaries only. Never display storage paths or authentication material. The first drive carries the Primary drive marker even if another session is selected.
- Searching does not select. Reuse the independent search component with its regex builder. No results or invalid search leaves the current selection visible in the switch label. Empty configuration has a setup hint and no enabled drive actions.
- The single-select listbox supports pointer, Tab, arrows, Home, End, Enter and Space. Moving focus previews an option. Activation uses the existing session switch and never unlocks, saves or forgets. Commit the selection visually only on a successful response.
- Show the active drive's name and letter in the action heading and confirmation. Disable saving while locked. Secondary drives explain the startup restriction. Recheck drive identity at confirmation and prevent competing selections while busy.
- Narrow screens stack the text, switch and forget button. Labels wrap, rows are at least 48 px, and long lists scroll. Focus and selection are distinct without colour. Retain the existing search and keyboard affordances at every width.

## Verification targets

Use 1180 × 850 and 360 × 480, light and dark, English, Cantonese and bilingual, with 100%, 125%, 150% and 200% scales. Include long labels, filtered-out selection, no matches, no configuration, locked primary, mounted primary, secondary, interrupted switch and cancellation. This reference describes expected behaviour only.
