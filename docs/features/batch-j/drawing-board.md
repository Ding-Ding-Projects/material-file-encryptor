# Sketch board

## What it does

The sketch board is a quick drawing surface for notes, diagrams and markups. Draw, add shapes and text, then export the result or save it straight into the unlocked drive.

## Tools

- **Pen** and **marker** for freehand strokes, and an **eraser** that removes whole strokes.
- **Line, rectangle, ellipse and arrow**, with Shift constraining to straight angles and even proportions.
- **Text** placed where you click.
- Colour and width controls, **undo and redo** with a bounded history, and a **Clear** action that asks before it removes the drawing.

## Saving and export

Export to PNG or SVG. When a drive is unlocked, **Save to drive** writes the image into it, so the drawing is encrypted like any other file. Nothing is uploaded.

## Current state

Built: everything above.

In progress: seven distinct pens with their own width behaviour, an eraser that removes only the part of a stroke it touches, a toolbar that changes with the selected tool, a choice of export scale, and drawing on top of screenshots, previews and images rather than only on a blank board.

## Verification

`test/toolbox-chart-drawing.test.js` covers the drawing history (record, undo, redo, restore), SVG output, point constraints and shape normalising. It does not drive the built page.

## Suggested articles

- [Base64 toolkit](base64-tools.md)
- [Image placement](../appearance/image-placement.md)
- [Local tools and workspaces](../interface/local-tools-workspaces.md)
