// Surface and product-kind scope for feature entries that apply to only some surfaces of this product. Every entry
// returned here is an exclusion with a stated scope; an entry that applies falls through to the default product scope
// in feature-delivery.mjs. Missing implementation never grants an exemption: only the catalogue scope does.

const excluded = declaredScope => Object.freeze({ kind: 'not-applicable', applies: false, directSurface: false, declaredScope });

// Applications only: the desktop application and the browser extension, never the documentation website.
const APPLICATIONS_ONLY = new Set(['action-sound-effects']);
// The desktop application alone. The website and the extension host no editor, server manager or desktop bridge.
const DESKTOP_ONLY = new Set(['extension-support', 'minecraft-world-generator', 'drawesome-drawing', 'confusion-tab', 'private-problem-log', 'actions-disabled-notice', 'data-folder-choice', 'path-drop-helper', 'minecraft-whitelist-approval', 'install-on-path']);
// The desktop application and its documentation article, never the browser extension.
const DESKTOP_AND_SITE_ONLY = new Set(['base64-tools', 'quicktype-studio', 'virtual-disk-manager', 'animation-editor', 'important-button-shine', 'container-site-builder', 'queue-instead-of-wait', 'plain-mode', 'frequently-asked-questions', 'dockview-workspace', 'remote-quick-pack', 'test-vm-manager', 'installer-builder', 'api-running-machine', 'interactive-setup']);
// Delivery forms that need a product able to run inside a Linux container. This product is a Windows drive built on
// WinFsp with a native .NET engine and a desktop shell, so none of them can apply to any surface.
const CONTAINER_FORM_ONLY = new Set(['paired-hosted-forms', 'three-delivery-forms']);
// Account rules for products that register accounts. This product has no account registration.
const ACCOUNT_PRODUCTS_ONLY = new Set(['first-account-owner']);
// The phone edition of the documentation is a website deliverable only.
const WEBSITE_ONLY = new Set(['docs-pdf-edition']);
// Wording for job-related workflows only.
const JOB_RELATED_ONLY = new Set(['job-experience-document-label']);

/** Returns an exclusion for the entry on the surface, or null when the default product scope applies. */
export function additionalFeatureScope(id, surface) {
  if (CONTAINER_FORM_ONLY.has(id)) return excluded('Products able to run in a Linux container only');
  if (JOB_RELATED_ONLY.has(id)) return excluded('Job-related products only');
  if (ACCOUNT_PRODUCTS_ONLY.has(id)) return excluded('Products with account registration only');
  if (WEBSITE_ONLY.has(id) && surface !== 'site') return excluded('Documentation website only');
  if (APPLICATIONS_ONLY.has(id) && surface === 'site') return excluded('Applications only');
  if (DESKTOP_ONLY.has(id) && surface !== 'desktop') return excluded('Desktop application only');
  if (DESKTOP_AND_SITE_ONLY.has(id) && surface === 'extension') return excluded('Desktop application and documentation website only');
  return null;
}
