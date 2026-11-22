
import en from './en';
import ur from './ur';

export const translations = {
  en,
  ur,
};

export type Language = keyof typeof translations;

export type TranslationDictionary = {
  [K in keyof typeof en]: {
    [P in keyof typeof en[K]]: string;
  };
};

export { en, ur };
