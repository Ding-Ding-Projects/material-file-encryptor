// Shared wording helpers for the extension parity features: the three language modes, the two funny-level sliders and
// the dialog emoji switch. Every message in these features is an [English, Cantonese] pair. The funny level changes the
// voice of a message (a short trailing sentence from the shared message styles) and never its facts, its buttons or its
// accessible names.
import {MESSAGE_STYLES} from '../../src/shared/local-ux/message-styles.js';
import {readPreferences, defaults} from '../preferences.js';

/** Message categories the funny levels are wired to. Every parity message names one of them. */
export const MESSAGE_CATEGORIES = Object.freeze(['info', 'success', 'error', 'warning', 'destructive', 'security', 'accessibility', 'reminder', 'progress']);

// One relevant, non-semantic emoji per category for dialogs and message boxes when the emoji switch is on.
const CATEGORY_EMOJI = Object.freeze({info: '💬', success: '✅', error: '🧯', warning: '⚠️', destructive: '🗑️', security: '🧸', accessibility: '🔎', reminder: '🧽', progress: '⏳'});

export const level = value => (Number.isInteger(value) && value >= 1 && value <= 5 ? value : 5);

/** Current wording settings: language, both funny levels and the emoji switch. Falls back to the shipped defaults. */
export function wordingSettings(storage) {
  const prefs = storage ? readPreferences(storage).value : {...defaults};
  return {language: prefs.language, funnyEnglish: level(prefs.funnyEnglish), funnyCantonese: level(prefs.funnyCantonese), emoji: prefs.emoji === true};
}

/** Text for one pair in the current language mode. Bilingual shows English, then Cantonese. */
export function pick(pair, language = 'en') {
  if (!Array.isArray(pair)) return String(pair ?? '');
  if (language === 'yue') return pair[1] ?? pair[0];
  if (language === 'bilingual' && pair[1] && pair[1] !== pair[0]) return `${pair[0]} / ${pair[1]}`;
  return pair[0];
}

/** Applies the funny levels to a message pair. Level 1 and 2 add nothing; higher levels add one playful sentence. */
export function styleMessage(pair, settings = {}, category = 'info') {
  if (!Array.isArray(pair) || pair.length !== 2 || pair.some(value => typeof value !== 'string')) throw new Error('A bounded translated message pair is required.');
  if (!MESSAGE_CATEGORIES.includes(category)) throw new Error('Unknown message category.');
  return [pair[0] + MESSAGE_STYLES.en[level(settings.funnyEnglish)], pair[1] + MESSAGE_STYLES.yue[level(settings.funnyCantonese)]];
}

/** The decorative emoji for a dialog or message box, or '' when the switch is off. Never part of a label or name. */
export function dialogEmoji(settings = {}, category = 'info') { return settings.emoji === true ? CATEGORY_EMOJI[category] || '' : ''; }

/** Styled message text in the current language. */
export function message(pair, settings, category) { return pick(styleMessage(pair, settings, category), settings?.language); }

/** First-run disclosure of the funny levels, shown once in the workspace and always repeated beside the sliders. */
export const FUNNY_DISCLOSURE = Object.freeze(['Messages here can be playful. Two sliders in Personalization set how playful, from 1 (plain) to 5 (most playful) for English and Cantonese separately; both start at 5. Only the tone changes: facts, buttons and names stay the same.', '呢度嘅訊息可以好玩啲。個人化入面有兩條滑桿分別設定英文同廣東話有幾好玩，由 1（平實）到 5（最好玩），兩條都由 5 開始。只會改語氣，事實、按鈕同名稱都唔會變。']);
export const funnyDisclosureKey = 'mfe-extension-funny-disclosed-v1';
export function needsFunnyDisclosure(storage) { try { return storage?.getItem(funnyDisclosureKey) !== '1'; } catch { return false; } }
export function markFunnyDisclosed(storage) { try { storage?.setItem(funnyDisclosureKey, '1'); } catch {} }
