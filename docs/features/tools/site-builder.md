# Website builder

The website builder makes websites from elements, sections and your own data, keeps a version history, and deploys them to this PC or to Docker with a health check and one-step rollback. Open it from Local tools or the Tools menu.

## Projects

- **Blank website** starts an empty project. The **Landing page**, **Menu with data** and **Portfolio** starters start from a finished layout.
- Each project card shows a live preview of its home page, its page count, its latest version and where it is live.
- **Open a project file** imports a website project file (`<name>.website.json`). **Save project file** writes one, so a project moves between PCs.
- **Import an HTML page** turns an existing page into elements. Anything that cannot become an element (scripts, inline event handlers, unknown tags) is listed in the result rather than dropped silently.
- Deleting a project asks for confirmation. Its versions and local deployments are deleted with it.

## Editor

- **Palette:** 23 element types: section, container, columns, navigation, header, footer, heading, text, link, button, image, video, list, divider, spacer, form, input, text area, select, checkbox, embed, icon and repeater.
- **Sections:** ready-made hero, features, questions, contact, footer, gallery and map sections.
- **Layers:** the element tree. Drag to move, `Delete` to remove, `Alt+Up` and `Alt+Down` to reorder, and a context menu on every row.
- **Canvas:** the real page, drawn with the same CSS the published site uses. Click to select, and drop palette items onto it. The width switch previews the desktop, tablet (900 px) and phone (600 px) layouts.
- **Inspector tabs:**
  - Content
  - Style: set for each breakpoint and for hover, focus and active
  - Data
  - Actions: go to a page, open a link in a new tab, scroll to an element, show or hide an element, or copy an element's text. Forms submit to the address you give them.
  - Accessibility: label, role and alternative text
  - Attributes
- Style values are checked against an allow list. A value that cannot be built is refused with a message and is never dropped.
- `Ctrl+Z` undo, `Ctrl+Y` redo, `Ctrl+S` save a version, `Ctrl+D` duplicate.

## Pages, theme and data

- **Pages:** each page has its own route. The home page `/` is required.
- **Theme:** colours, fonts and spacing are theme tokens that elements use as CSS variables.
- **Data:** data sources are JSON lists you edit in the app. A repeater draws one copy of its children for each row, and text can read fields such as `{{row.name}}`. An unbound field is outlined in the canvas.

## Versions

Every save is a numbered version. Saving with nothing changed says so and does not make a new version. **Compare** shows two versions side by side, and **Restore** makes an old version current as a new version after confirmation.

## Deploy

| Target | What happens |
| --- | --- |
| This PC | Serves the generated site at `http://127.0.0.1:<port>`. The site must answer a health check before it is reported live. If the check fails, the previous version keeps running. |
| Docker | Builds an nginx image with a content security policy. A candidate container is checked on a temporary port before it replaces the running one. Available only when Docker is running. |
| Other targets | Super local, AWS and AWS super are listed with the reason they are not available yet. |

**Roll back** returns a target to its previous version. **Stop** stops the local site. **Save generated site** writes the static files, the `Dockerfile`, `nginx.conf`, `compose.yaml` and a `README.md` into an empty folder you choose.

## In the browser

The documentation site's workspace has a **Website builder** tab with the same editor. It needs no pairing with the desktop app.

- Websites and their versions are saved in this browser profile only (IndexedDB). Clearing site data removes them.
- **Deploy** offers **Download as a ZIP file**: the static site, a `Dockerfile`, `nginx.conf`, `compose.yaml` and a `README.md`. Each download is listed under the deploy target.
- Deploying to this PC or Docker is listed but runs from the desktop app. **Save project file** here and open the file in the app to deploy it there.
- **Import an HTML page** and **Open a project file** use the browser's file picker, up to 5 MB.

## Not built yet

- Super local, AWS and AWS super deployment.
- The built Windows app, a real Docker deployment and the browser edition on the live site have not been verified yet.
