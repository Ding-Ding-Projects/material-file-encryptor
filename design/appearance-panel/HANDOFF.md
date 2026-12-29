# Appearance panel handoff

This is a design reference for the shared renderer in src/renderer/features/personalization/appearance.js and appearance.css. The symbols below indicate existing Material controls and hold no user data.

    Appearance                              [?] [×]
    Drive commands
    [ Search appearance controls             (.*) ]
    [    Appearance    | Animation and Transition ]
    State
    [Normal]  Hover  Focus  Active  Selected  ... ⇆
    Layers
    [1. Base]           [Hide]       [Lock layer]
    Images and groups                           ⌄
    Selection and masks                         ⌄
    Channels and effects                        ⌄
    Text and decoration presets                 ⌄
    Layer organization                          ⌃
      [Add layer] [Duplicate layer] [Move layer up]
      [Move layer down] [Remove layer]

At 360 × 480, the title wraps beside fixed actions, each mode gets half the available width, states scroll horizontally with keyboard access, and layer actions wrap below long names. Open sections reflow into a single column. The full panel scrolls vertically. Keep Close reachable. Do not force a minimum width on the contents.

- **Base** displays the target as a title with a small Appearance label, one search field, equal mode tabs, compact state navigation and a selected layer. Keep the existing state and layer help available via one contextual help toggle. Its expanded state must restore all per-control guidance, including its actual action binding. Close restores focus to the original target.
- **Motion** uses the same navigation and selected layer. Replace only the section body with the existing motion tools. Preserve current state when switching modes.
- **Group and locked** retain breadcrumbs, group entry, layer visibility, lock, unavailable reasons and the schedule notice. Selection needs both an accessible state and a visible indicator beyond colour. Keep all twelve states reachable.
- **Open section** uses a single compact tonal list with separators and expansion indicators. No gap between collapsed rows. Distinguish nested properties with surface roles, keep fields solid and let translated labels wrap.
- **Visual treatment** uses Material surface containers, primary selection, title large and label medium type, 16 px insets, 8 px spacing and 48 px targets. Only the floating toolbar may have light blur, with the same solid background when disabled, unsupported or reduced. Keep focus outlines and reduced motion.
- **Verification** exercises these states at 1180 × 850 and 360 × 480, in English, Cantonese and bilingual, both light and dark, at 100%, 125%, 150% and 200%. Verify search, its pattern builder, guidance, switching, long layer names and keyboard dismissal. This reference is not runtime evidence.

Independent review (gpt-6.2-sol) approved this handoff with clarifications. The toolbar Help switch displays adjacent information controls for state and layer actions. A guide opened from another entry remains visible. Material tabs move focus with arrows and scroll the focused state into view. Both mode labels wrap. Search uses the current rendered mode only. The compact toolbar stays reachable during vertical scrolling.
