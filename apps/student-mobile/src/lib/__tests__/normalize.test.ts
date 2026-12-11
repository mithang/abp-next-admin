import { asArray, formatMoney, pickNum, pickStr, titleOf } from '../normalize';
import { config, ecPath } from '../config';
import vi from '../../i18n/vi.json';
import en from '../../i18n/en.json';

describe('normalize', () => {
  it('asArray đọc items ABP và mảng thô', () => {
    expect(asArray({ totalCount: 1, items: [{ id: '1' }] })).toHaveLength(1);
    expect(asArray([{ id: '2' }])).toHaveLength(1);
    expect(asArray(null)).toEqual([]);
  });
  it('pick field nhiều biến thể', () => {
    expect(pickStr({ displayName: 'A' }, ['title', 'displayName'])).toBe('A');
    expect(pickNum({ stars: '5' }, ['stars'])).toBe(5);
    expect(titleOf({ questionText: 'Q?' })).toBe('Q?');
  });
  it('formatMoney VND', () => {
    expect(formatMoney(1000000, 'vi')).toContain('1.000.000');
  });
});

describe('config CONTRACT', () => {
  it('client/scheme/API base đúng contract', () => {
    expect(config.clientId).toBe('english-center-student-mobile');
    expect(config.redirectScheme).toBe('englishcenter');
    expect(ecPath('dashboard/student')).toBe('/api/english-center/dashboard/student');
    expect(ecPath('/games/word-match/start')).toBe('/api/english-center/games/word-match/start');
  });
});

function keys(obj: Record<string, unknown>, prefix = ''): string[] {
  return Object.entries(obj).flatMap(([k, v]) =>
    v && typeof v === 'object'
      ? keys(v as Record<string, unknown>, `${prefix}${k}.`)
      : [`${prefix}${k}`],
  );
}

describe('i18n vi/en parity', () => {
  it('mọi key vi đều có en và ngược lại', () => {
    expect(keys(vi as Record<string, unknown>).sort()).toEqual(
      keys(en as Record<string, unknown>).sort(),
    );
  });
});
