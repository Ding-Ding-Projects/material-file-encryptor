# Change activity chart in the browser extension

Personalization shows a chart of how many setting changes were recorded on each of the last 14 days. It is drawn from the local change history this extension already keeps, the same entries listed under **Recent changes**. Nothing is invented: a day without a recorded change is a real zero, and with no history at all the chart is replaced by a plain message saying there is nothing to chart yet.

## What it shows

- A smooth line with a soft fill, a quiet dotted grid and a value on the right for the newest day.
- A pulsing dot on the newest day. The chart redraws when the history changes while it is visible, easing to the new values.
- Days are local calendar days, oldest on the left, today on the right. Entries older than 14 days are not counted.
- The time under the chart is the last redraw, on a 24-hour clock.

## Reading it without a mouse or sight

- Focus the chart and use the Left and Right arrow keys, Home and End to move along the days. Escape clears the selection. Pointer movement does the same, and a line under the chart reads out the day and its count.
- The chart has a text summary as its accessible name: the total, the busiest day and the newest day.
- **Show the numbers as a table** opens a table of every day and its count. The table is always present in the page, so it is the accessible alternative to the drawing.

## Motion

With reduced motion requested by the system, the chart snaps to its values instead of easing and the dot stops pulsing. Every value stays readable in both cases.

## Failure modes

- No history: the empty message is shown and no chart is drawn.
- History that cannot be read or is malformed is dropped by the history reader, so the chart only ever draws valid entries.
- English, Cantonese and bilingual labels follow the extension language.

## Privacy

The chart reads only the local history (setting name, old and new value and time) and sends nothing anywhere.

## Verification

`test/browser-extension-activity-chart.test.js` checks the daily buckets, the window edges, the axis, the path, the empty state, the table, keyboard and pointer scrubbing, reduced motion and redraw after the history changes. A headless browser pass at 360 pixels wide drew the chart from seeded history, stepped through it with the keyboard and found no sideways overflow. A timed recording of the easing and a real installed extension are not verified.
