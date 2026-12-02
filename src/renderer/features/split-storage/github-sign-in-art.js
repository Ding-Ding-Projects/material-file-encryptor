/**
 * Drawn parts of the GitHub sign-in card: one scene per state (this computer, a link, the cloud) and the one-time
 * code drawn as separate tiles. Everything here is fixed markup with no data in it, so it is safe to set as markup.
 * The account name and the code characters are always set as text by the caller.
 */
const COMPUTER = '<g class="gh-pc"><rect x="14" y="40" width="92" height="62" rx="12" class="gh-pc-body"/><rect x="24" y="50" width="72" height="38" rx="6" class="gh-pc-screen"/><path d="M44 112h32M60 102v10" class="gh-pc-foot"/><path d="M33 62l8 7-8 7M47 77h14" class="gh-pc-prompt"/></g>';
const CLOUD = '<g class="gh-cloud"><path d="M250 100a26 26 0 0 1-3-52 36 36 0 0 1 68-6 28 28 0 0 1 3 58z" class="gh-cloud-body"/><rect x="262" y="58" width="44" height="30" rx="7" class="gh-cloud-card"/><path d="M270 68h28M270 78h18" class="gh-cloud-lines"/></g>';
const RAYS = [0, 1, 2, 3, 4, 5, 6, 7].map(index => {
  const angle = index * Math.PI / 4, x = value => (170 + value * Math.cos(angle)).toFixed(1), y = value => (70 + value * Math.sin(angle)).toFixed(1);
  return `<path class="gh-ray" d="M${x(30)} ${y(30)}L${x(42)} ${y(42)}"/>`;
}).join('');

const MIDDLE = {
  missing: '<path d="M118 70h104" class="gh-link gh-link-dots"/><g class="gh-float"><circle cx="170" cy="70" r="20" class="gh-warn-disc"/><path d="M170 60v12M170 79h.01" class="gh-warn-mark"/></g>',
  out: '<path d="M118 70h104" class="gh-link gh-link-dots"/>',
  waiting: '<path d="M118 70h104" class="gh-link gh-link-flow"/><g class="gh-pulse"><circle cx="170" cy="70" r="15" class="gh-clock-disc"/><path d="M163 70a7 7 0 1 1 7 7M170 77v-5h5" class="gh-clock-hands"/></g>',
  in: '<path d="M118 70h104" class="gh-link gh-link-solid"/><g class="gh-pop"><circle cx="170" cy="70" r="22" class="gh-ok-disc"/><path d="M160 70l7 8 14-15" class="gh-ok-mark"/></g>' + RAYS,
  failed: '<path d="M118 70h36M186 70h36" class="gh-link gh-link-broken"/><path d="M160 58l20 24M180 58l-20 24" class="gh-cross"/>'
};

/** The scene for a state: 'missing', 'out', 'waiting', 'in' or 'failed'. Anything else draws the quiet signed-out scene. */
export function signInSceneMarkup(kind) {
  const middle = MIDDLE[kind] ?? MIDDLE.out;
  return `<svg class="gh-scene-art" viewBox="0 0 340 130" aria-hidden="true" focusable="false">${COMPUTER}${middle}${CLOUD}</svg>`;
}

/** Which scene a sign-in view shows. */
export function signInSceneKind({ ready, state, reason, canUpload }) {
  if (!ready || reason === 'tool-missing') return 'missing';
  if (state === 'waiting' || state === 'starting' || state === 'checking') return 'waiting';
  if (state === 'signed-in') return canUpload === false ? 'failed' : 'in';
  if (state === 'failed' || state === 'unavailable' || reason) return 'failed';
  return 'out';
}

/** The code as drawn tiles: eight characters and a dash. Returns plain descriptions the caller turns into nodes. */
export function codeTileParts(code) {
  if (!/^[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(code ?? '')) return [];
  return [...code].map((char, index) => (char === '-' ? { dash: true, index } : { char, index }));
}
