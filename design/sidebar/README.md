# Navigation drawer and editor

Design handoff for the desktop renderer at dfd9fd27. These are layout references, not installed screenshots. Use Material Symbols Rounded from the bundled symbol module and the current Material color roles. Never import user screenshots.

## Drawer / expanded

    [ New drive            ] 
    [ ✎ Edit sidebar       ]
    Tools ──────────────────
      ⚒   Local tools
      ⇄   Converter
      ⌨   Base64 toolkit
      T   Type generator
    ( ↗   Live charts      )
      ▷   Screen recording
      ✎   Sketch board
    Build ──────────────────
      ↓   Installer builder
      ▤   Website builder
      ⤴   API machine
      ▣   Server preparation
      +   Extensions

Each line starts on the same 20 px icon column with a 12 px gap to its 14 px label. Only the selected page uses a secondary container pill and a filled symbol. Keyboard focus has its own primary outline. Labels wrap to fit. The drive tree and add action travel together with the Drives entry. Page membership in the compact workspace rail and tab strip stays stable. The editor changes the expanded drawer, including the narrow overlay.

## Editor / draft

    Edit sidebar                                 
    [ Add category ]                             
    ┌───────────────────────────────────────────┐
    │ ⠿ Tools                       ↑ ↓  ✎  🗑  │
    │   ⠿ ⇄ Converter               ↑ ↓  Move  │
    │   ⠿ T Type generator          ↑ ↓  Move  │
    │ ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ │
    │ ⠿ Reports                     ↑ ↓  ✎  🗑  │
    │   Drop items here                         │
    └───────────────────────────────────────────┘
    [ Reset ]                [ Cancel ] [ Save ]

Use a solid tonal modal over a subtle scrim with a scrolling list. At 360 px, stack controls and wrap actions. Drag a group or page onto a matching insertion line. Dropping a page on a header appends it. Up and down controls and a category chooser offer the same moves by keyboard or touch. Empty categories may be removed. Keep unavailable destinations in saved order. Add or rename uses plain text only. Preserve focus after moves. Cancel or Escape discards the draft. Reset stages defaults. Save persists locally and restores focus. Announce invalid names and write failures without losing the draft.

## Review decisions

The independent review approved the drawer with the following clarifications. Keep Edit sidebar outside the editable groups. Use Move to send every page to another category before removing a category. Announce the resulting position and keep focus on the moved page. A newly introduced destination is appended to its original category when the saved layout loads. Restore the category if it was removed. The full Frequently asked questions label must wrap, including in bilingual mode.

## Verification matrix

Exercise expanded selection, compact rail, overlay, editor, empty category, drag indicator, validation and saved states at 1180 × 850 and 360 × 480, English, Cantonese and bilingual, light and dark, 100%, 125%, 150% and 200%. Respect reduced motion. Verify keyboard, pointer, restart and failed storage independently in the built desktop shell. This reference makes no verification claim.
