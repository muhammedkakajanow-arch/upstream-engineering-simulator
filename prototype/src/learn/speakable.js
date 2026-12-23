// Texts of tasks and questions are also read aloud. Digits, the number sign, letters of the other
// language and abbreviations in capitals are read badly by a speech synthesizer.
import { getLang } from '../i18n/i18n.js';

const UNSPEAKABLE = { en: /\d|[А-Яа-яЁё№]|[A-Z]{2,}/, ru: /\d|[A-Za-z№]|[А-ЯЁ]{2,}/ };

export const unspeakable = (text, lang = getLang()) => UNSPEAKABLE[lang].test(text);
