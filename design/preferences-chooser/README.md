# Website preferences, personal vocabulary

Reference source ec6beee8. The dialog uses the static documentation shell and Material Web controls. Keep the existing tonal palette, solid surfaces, focus rings and motion preferences. Use the dialog surface for contrast without another raised panel.

## Layout reference

    Website preferences                       [Close]
    Search website preferences
    Plain look
    ...
    Personal vocabulary
    Local validation and profile privacy explanation
    View the file format
    Choose a vocabulary JSON file
    ⓘ  [File                     ] [Choose]
    ⓘ  [Reset vocabulary]
    Local validation and lock status

    Visitor local access
    Profile explanation and existing controls

Use one full external instruction. The short field label names the value, the button opens the existing native file dialog and the reset action retains confirmation. The selected filename stays local. Keep the full action name in a contrasting foreground. Align the visitor heading with the other subsection titles, below the dialog title. Leave space before the new section.

## Narrow reference

    Choose a vocabulary
    JSON file
    ⓘ  [File             ]
       [Choose           ]
    ⓘ  [Reset vocabulary ]
    Local status wraps
    Visitor local access

Wrap long wording and keep help reachable. Preserve keyboard order, visible focus, accessible names, live status and 48 px touch targets. No motion is required. Exercise empty, chosen, invalid, locked, unlocked, reset confirmation and cancellation, school suppression and plain appearance. Compare at 320, 360 and 1440 CSS px, in English, Cantonese and bilingual modes, light and dark, at 100%, 125%, 150% and 200%. This reference describes intended states only. It contains no visitor data or captured pixels.

/* Keep instructions in the dialog, and give the two picker controls their own
   rows when the available column is narrower than both translated labels. */
#preferences-dialog #vocabulary-file:not([hidden]) {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(11rem, 100%), 1fr));
  inline-size: min(100%, 28rem);
  min-inline-size: 0;
  gap: 8px;
  --md-outlined-button-container-height: 48px;
}
#preferences-dialog #vocabulary-reset {
  max-inline-size: 100%;
  min-inline-size: 0;
  min-block-size: 48px;
  --md-filled-tonal-button-container-height: auto;
  --md-filled-tonal-button-container-color: var(--primary-container);
  --md-filled-tonal-button-label-text-color: var(--on-primary-container);
}
#vocabulary-reset > span {
  display: block;
  padding-block: 14px;
  font-size: 14px;
  line-height: 20px;
  color: var(--on-primary-container);
  white-space: normal;
  overflow-wrap: anywhere;
}
#vocabulary-status, #vocabulary-instruction { overflow-wrap: anywhere }
@' | Add-Content docs/site/site.css
@'

## Review

Independent review by gpt-6.2-sol approved the reference. Keep the full external instruction linked to one native picker, preserve reset confirmation and cancellation, support same-file retry after invalid input, and constrain long names to the available field.
