# Live charts in the documentation workspace

## What it shows

The Live charts tab of the documentation website's workspace (`workspace.html`) draws three charts from real measurements taken in that browser tab:

- **Frame rate of this page**, counted from the browser's own animation frames each second.
- **Main-thread delay**, how late a one-second timer fires, which rises when the page is busy.
- **Browser storage used by this site**, read from the browser's storage estimate every ten seconds. A browser that gives no estimate is told so; the chart is never filled with a guess.

Measuring starts only while the tab is open and the browser tab is visible, and stops when you switch away. Nothing leaves the browser.

## Reading it

The charts use the same live chart surface as the desktop application: a smooth line with a gradient fill, a pulsing dot on the newest value, and a crosshair. Drag across a chart, or focus it and use the left and right arrow keys, to read earlier values. Every chart also has a table view. With reduced motion, or the reduced or off motion settings, the line jumps to new values and the dot does not pulse.

**Pause charts** keeps the last values on screen and stops measuring. **Export measurements as CSV** downloads every kept measurement with its time.

## Verification

`test/workspace-browser-tools.test.js` covers the frame-rate and delay arithmetic, the sampler starting and stopping, the missing storage estimate, CSV export and the workspace wiring. A built page in a real browser and a recording are not verified.
