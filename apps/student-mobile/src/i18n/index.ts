import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import vi from './vi.json';
import en from './en.json';

export type AppLanguage = 'vi' | 'en';
const LANG_KEY = 'englishcenter.language';

// eslint-disable-next-line import/no-named-as-default-member
void i18n.use(initReactI18next).init({
  resources: { vi: { translation: vi }, en: { translation: en } },
  lng: 'vi',
  fallbackLng: 'vi',
  interpolation: { escapeValue: false },
});

export async function loadSavedLanguage(): Promise<AppLanguage> {
  try {
    const saved =
      Platform.OS === 'web'
        ? globalThis.localStorage?.getItem(LANG_KEY)
        : await SecureStore.getItemAsync(LANG_KEY);
    if (saved === 'en' || saved === 'vi') {
      // eslint-disable-next-line import/no-named-as-default-member
      await i18n.changeLanguage(saved);
      return saved;
    }
  } catch {
    // giữ mặc định vi
  }
  return 'vi';
}

export async function setAppLanguage(lang: AppLanguage): Promise<void> {
  // eslint-disable-next-line import/no-named-as-default-member
  await i18n.changeLanguage(lang);
  try {
    if (Platform.OS === 'web') globalThis.localStorage?.setItem(LANG_KEY, lang);
    else await SecureStore.setItemAsync(LANG_KEY, lang);
  } catch {
    // không chặn UI nếu lưu thất bại
  }
}

export default i18n;
