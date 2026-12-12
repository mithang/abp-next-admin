import { fontFamilyForWeight, fonts, resolveFontStyle } from '../fonts';

describe('fontFamilyForWeight (B20 typography)', () => {
  it('auto: weight >= 800 là display Baloo 2 800', () => {
    expect(fontFamilyForWeight('800')).toBe(fonts.display);
    expect(fontFamilyForWeight('900')).toBe(fonts.display);
  });

  it('auto: body/UI dùng Be Vietnam Pro theo weight', () => {
    expect(fontFamilyForWeight(undefined)).toBe(fonts.body);
    expect(fontFamilyForWeight('normal')).toBe(fonts.body);
    expect(fontFamilyForWeight('500')).toBe(fonts.bodyMedium);
    expect(fontFamilyForWeight('600')).toBe(fonts.bodySemiBold);
    expect(fontFamilyForWeight('700')).toBe(fonts.bodyBold);
    expect(fontFamilyForWeight('bold')).toBe(fonts.bodyBold);
  });

  it('variant display/body ép họ font', () => {
    expect(fontFamilyForWeight('700', 'display')).toBe(fonts.displayBold);
    expect(fontFamilyForWeight('400', 'display')).toBe(fonts.displayBold);
    expect(fontFamilyForWeight('900', 'body')).toBe(fonts.bodyBold);
  });
});

describe('resolveFontStyle', () => {
  it('gắn fontFamily và bỏ fontWeight để tránh đậm tổng hợp', () => {
    expect(resolveFontStyle({ fontSize: 16, fontWeight: '900' })).toEqual({
      fontSize: 16,
      fontFamily: fonts.display,
      fontWeight: 'normal',
    });
    expect(resolveFontStyle([{ color: '#fff' }, { fontWeight: '600' }])).toEqual({
      color: '#fff',
      fontFamily: fonts.bodySemiBold,
      fontWeight: 'normal',
    });
    expect(resolveFontStyle(undefined)).toEqual({
      fontFamily: fonts.body,
      fontWeight: 'normal',
    });
  });

  it('giữ fontFamily tường minh, chỉ bỏ weight với font của app', () => {
    expect(
      resolveFontStyle({ fontFamily: fonts.displayBold, fontWeight: '700' }),
    ).toEqual({ fontFamily: fonts.displayBold, fontWeight: 'normal' });
    expect(resolveFontStyle({ fontFamily: 'Custom', fontWeight: '700' })).toEqual({
      fontFamily: 'Custom',
      fontWeight: '700',
    });
  });
});
