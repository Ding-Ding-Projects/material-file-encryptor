# Rehearsal

- **Starting example:** none was copied. These boards are real app screens built from the app's own anatomy, not
  marketing demos.
- **What was rendered:** nothing. In this session's environment, launching a local browser to render frames was
  refused, so there is no contact sheet, no loop film and no `--gate` result.
- **What was checked:** source only. Tags balance. Every `data-props` value parses as JSON. Every `{{hole}}` is a
  dotted lookup that `renderVals()` returns. Each logic class runs in Node with default props and with changed
  props, and every handler that takes no argument was called once.
- **What was not checked:**
  - how the boards look at 1:1 or at narrow widths
  - the loop seams
  - the motion Tweak's still frames
  - contrast measured from pixels
- **Next step:** render each board with the motion Tweak on and off, review the frames, then save the frames
  under `frames/`.
