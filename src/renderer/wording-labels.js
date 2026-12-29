import { replaceVocabulary } from '../shared/personal-vocabulary.js';

// Project only at the display boundary. Localized strings, notifications and
// settings can then be reused without feeding a replacement into another pass.
export function createLabelProjection({ getVocabulary, dictionary = {} }) {
  const cache = new WeakMap();
  return function projectLabel(source) {
    const vocabulary = getVocabulary();
    if (!vocabulary?.replacements?.length) return source;
    let projection = cache.get(vocabulary);
    if (!projection) {
      const entries = new Map(vocabulary.replacements.map(({ from, to }) => [from, to]));
      const add = (from, to) => {
        if (from && !entries.has(from)) entries.set(from, to);
      };
      for (const { from, to } of vocabulary.replacements) {
        add(from.toLowerCase(), to);
        add(from.toUpperCase(), to);
        add(from.replace(/(^|\s)\p{L}/gu, letter => letter.toUpperCase()), to);
      }
      const matcher = { replacements: Array.from(entries, ([from, to]) => ({ from, to })) };
      const localized = new Map();
      for (const [english, translated] of Object.entries(dictionary)) {
        if (typeof translated !== 'string' || translated === english) continue;
        const mapped = replaceVocabulary(english, matcher);
        if (mapped === english) continue;
        if (localized.has(translated) && localized.get(translated) !== mapped) {
          localized.set(translated, null);
        } else {
          localized.set(translated, mapped);
        }
        if (entries.has(english)) localized.set(english + ' · ' + translated, mapped);
      }
      // The FAQ uses its own copy table. Only this heading uses the English
      // question mapping for the Cantonese noun, which elsewhere can mean an issue.
      const faq = 'Frequently asked questions';
      const cantonese = '常見問題';
      if (entries.has('question') && !entries.has('問題')) {
        const heading = '常見' + entries.get('question');
        localized.set(cantonese, heading);
        localized.set(faq + ' · ' + cantonese, replaceVocabulary(faq, matcher) + ' · ' + heading);
      }
      projection = { matcher, localized, entries };
      cache.set(vocabulary, projection);
    }
    if (projection.entries.has(source)) {
      return replaceVocabulary(source, projection.matcher);
    }
    return projection.localized.get(source) ?? replaceVocabulary(source, projection.matcher);
  };
}
