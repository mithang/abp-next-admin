import { Pressable, StyleSheet, View } from 'react-native';
import { AppText as Text } from './AppText';
import { useTranslation } from 'react-i18next';
import { colors, radius } from './theme';
import { GradientFill } from './ui';
import { haptics } from './haptics';
import { setAppLanguage, type AppLanguage } from '../../i18n';
import { queryClient } from '../../lib/query-client';

/** Chuyển ngôn ngữ VI/EN (mặc định VI), lưu lựa chọn + làm mới dữ liệu. */
export function LanguageToggle() {
  const { t, i18n } = useTranslation();
  const current: AppLanguage = i18n.language.startsWith('en') ? 'en' : 'vi';
  const choose = (lang: AppLanguage) => {
    if (lang === current) return;
    haptics.select();
    void setAppLanguage(lang).then(() => queryClient.invalidateQueries());
  };
  return (
    <View style={styles.wrap} accessibilityLabel={t('common.language')}>
      {(['vi', 'en'] as AppLanguage[]).map((lang) => {
        const active = current === lang;
        return (
          <Pressable
            key={lang}
            onPress={() => choose(lang)}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
            accessibilityLabel={lang === 'vi' ? t('common.vietnamese') : t('common.english')}
            testID={`language-${lang}`}
            style={[styles.option, active && styles.optionActive]}
          >
            {active ? <GradientFill name="primary" radius={radius.pill} vertical={false} /> : null}
            <Text style={[styles.text, active && { color: '#FFFFFF' }]}>
              {lang === 'vi' ? 'VI' : 'EN'}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    backgroundColor: 'rgba(18,27,56,0.85)',
    borderWidth: 1,
    borderColor: colors.borderSoft,
    borderRadius: radius.pill,
    padding: 3,
    gap: 3,
  },
  option: {
    minWidth: 46,
    minHeight: 38,
    borderRadius: radius.pill,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
  },
  optionActive: {},
  text: { color: colors.muted, fontWeight: '900', fontSize: 13.5 },
});
