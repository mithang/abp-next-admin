import { useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';
import { AppText as Text } from './AppText';
import { colors, radius } from './theme';
import { fonts } from './fonts';
import { Icon, type IconName } from './Icon';

/** Ô nhập tối bo góc lớn, viền sáng khi focus, nhãn rõ, chạm dễ. */
export function Field({
  label,
  value,
  onChangeText,
  placeholder,
  icon,
  multiline,
  autoCapitalize,
  keyboardType,
  testID,
  accessibilityLabel,
}: {
  label?: string;
  value: string;
  onChangeText: (text: string) => void;
  placeholder?: string;
  icon?: IconName;
  multiline?: boolean;
  autoCapitalize?: 'none' | 'sentences' | 'words' | 'characters';
  keyboardType?: 'default' | 'email-address' | 'phone-pad' | 'numeric';
  testID?: string;
  accessibilityLabel?: string;
}) {
  const [focused, setFocused] = useState(false);
  return (
    <View style={{ gap: 7 }}>
      {label ? <Text style={styles.label}>{label}</Text> : null}
      <View style={[styles.wrap, focused && styles.wrapFocused, multiline && styles.wrapMultiline]}>
        {icon ? <Icon name={icon} size={19} color={focused ? colors.primary : colors.faint} /> : null}
        <TextInput
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={colors.faint}
          multiline={multiline}
          autoCapitalize={autoCapitalize}
          keyboardType={keyboardType}
          testID={testID}
          accessibilityLabel={accessibilityLabel ?? label ?? placeholder}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          style={[styles.input, multiline && styles.inputMultiline]}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  label: { color: colors.muted, fontSize: 13, fontWeight: '800' },
  wrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 54,
    backgroundColor: 'rgba(6,10,24,0.55)',
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: radius.lg,
    paddingHorizontal: 14,
  },
  wrapFocused: { borderColor: colors.primary },
  wrapMultiline: { alignItems: 'flex-start', paddingVertical: 6 },
  input: { flex: 1, color: colors.text, fontSize: 15.5, fontFamily: fonts.bodyMedium, paddingVertical: 13 },
  inputMultiline: { minHeight: 96, textAlignVertical: 'top' },
});
