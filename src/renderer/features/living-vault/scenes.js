/** Drawn scenes for empty places. Decoration only: the words beside them say what is going on. */
const NS = 'http://www.w3.org/2000/svg';
const SCENES = {
  files: [['soft', 'M18 92h124'], ['line', 'M34 44h28l8 10h56v38H34z'], ['line', 'M34 62h92'], ['float', 'M74 18h22l8 8v22H74z'], ['float', 'M96 18v8h8'], ['spark', 'M122 24v10M117 29h10'], ['spark', 'M46 22v8M42 26h8']],
  history: [['soft', 'M18 92h124'], ['draw', 'M26 78C50 78 46 40 76 40s30 30 60-6'], ['dot', 'M26 78h.01'], ['dot', 'M76 40h.01'], ['dot', 'M136 34h.01'], ['float', 'M92 62a16 16 0 1 1-4-11'], ['float', 'M92 46v8h-8']],
  recycle: [['soft', 'M18 92h124'], ['line', 'M56 40l6 52h36l6-52z'], ['line', 'M50 40h60'], ['line', 'M70 40v-8h20v8'], ['float', 'M74 12h14l6 6v10H74z'], ['spark', 'M120 52v10M115 57h10']],
  offline: [['soft', 'M18 92h124'], ['line', 'M44 70a16 16 0 0 1 4-31 24 24 0 0 1 46-4 18 18 0 0 1 20 35z'], ['draw', 'M80 52v28m-10-10 10 10 10-10'], ['spark', 'M34 30v8M30 34h8']],
  drives: [['soft', 'M18 92h124'], ['line', 'M40 50h80v42H40z'], ['line', 'M40 74h80M106 83h.01'], ['float', 'M66 50V38a14 14 0 0 1 28 0v12'], ['spark', 'M126 30v10M121 35h10'], ['spark', 'M30 34v8M26 38h8']],
  calm: [['soft', 'M18 92h124'], ['draw', 'M52 58l18 18 38-44'], ['spark', 'M124 60v10M119 65h10'], ['spark', 'M36 30v8M32 34h8']]
};
export const SCENE_KINDS = Object.freeze(Object.keys(SCENES));

export function emptyScene(doc, kind) {
  const svg = doc.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 160 104'); svg.setAttribute('class', 'empty-scene'); svg.setAttribute('aria-hidden', 'true');
  (SCENES[kind] || SCENES.calm).forEach(([role, d]) => {
    const path = doc.createElementNS(NS, 'path');
    path.setAttribute('d', d); path.setAttribute('class', `scene-${role}`);
    if (role === 'draw' || role === 'line') path.setAttribute('pathLength', '1');
    svg.append(path);
  });
  return svg;
}
