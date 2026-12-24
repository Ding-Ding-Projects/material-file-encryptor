// Pure planning for the phone-size PDF edition of the documentation website. Nothing here touches a browser or the
// file system, so the ordering, table of contents and link rules can be unit tested on any platform.

/** One entry per staged article, in the catalogue order the website uses, each with a stable in-document key. */
export function planDocuments(articles, categoryOf) {
  return articles.map((article, index) => ({
    key: `document-${index}`,
    url: article.url,
    title: article.title,
    category: article.moved ? 'moved articles' : categoryOf(article.source),
  }));
}

/** The heading shown for a group in the table of contents. */
export function categoryLabel(category) {
  return category === 'wiki' ? 'Wiki' : String(category).replaceAll('-', ' ');
}

/**
 * Groups the planned documents for the table of contents. Groups appear in the order their first document appears,
 * and each group keeps the documents' own order, so the contents read in the same order as the pages.
 */
export function contentsGroups(plan) {
  const groups = new Map();
  for (const entry of plan) {
    if (!groups.has(entry.category)) groups.set(entry.category, { category: entry.category, label: categoryLabel(entry.category), entries: [] });
    groups.get(entry.category).entries.push({ href: `#${entry.key}`, title: entry.title });
  }
  return [...groups.values()];
}

/** Maps each article's path on the print origin to its key, so links between articles can become in-document links. */
export function destinationIndex(plan, origin) {
  return new Map(plan.map(entry => [new URL(entry.url, origin).pathname, { key: entry.key, anchors: new Map() }]));
}

/**
 * Decides where one link inside an article points in the PDF. A link to another staged article, or to a heading in
 * one, becomes an in-document link; any other link on the website becomes an absolute link to the hosted website; a
 * link to another site is left unchanged (null).
 */
export function resolveArticleLink(href, baseUrl, destinations, siteUrl) {
  let target;
  try { target = new URL(href, baseUrl); } catch { return null; }
  const base = new URL(baseUrl);
  if (target.origin !== base.origin) return null;
  const destination = destinations.get(target.pathname);
  let fragment = '';
  if (target.hash) {
    try { fragment = decodeURIComponent(target.hash.slice(1)); } catch { fragment = target.hash.slice(1); }
  }
  const anchor = fragment ? destination?.anchors.get(fragment) : destination?.key;
  if (anchor) return { internal: true, href: `#${anchor}` };
  return { internal: false, href: new URL(target.pathname.slice(1) + target.hash, siteUrl).href };
}

/** Phone-size page: about 105.8 by 188 millimetres, in points and in inches for printing APIs that want either. */
export const PHONE_PAGE = Object.freeze({ widthPt: 300, heightPt: 533, widthIn: 300 / 72, heightIn: 533 / 72 });
