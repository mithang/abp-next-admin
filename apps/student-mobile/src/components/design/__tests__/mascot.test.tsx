import { render } from '@testing-library/react-native';
import { Mascot } from '../Mascot';

// Khăn quàng (2 path dùng chung với web mascot.tsx) + palette mặc định Kiko
// cam ấm/khăn sky theo spec UIUX §4.1 (B21 đồng bộ mobile theo web B20).
const SCARF_BAND = 'M28 92q32 12 64 0l0 8q-32 12-64 0Z';
const SCARF_TAIL = 'M78 98l10 0-2 16-10-2Z';

async function renderedJson(element: React.ReactElement): Promise<string> {
  return JSON.stringify((await render(element)).toJSON());
}

/** react-native-svg mã hoá màu thành số nguyên ARGB (gradient dạng signed). */
function expectColor(json: string, hex: string) {
  const argb = parseInt(`FF${hex.slice(1)}`, 16);
  const signed = argb > 0x7fffffff ? argb - 0x100000000 : argb;
  expect(json.includes(String(argb)) || json.includes(String(signed))).toBe(true);
}

describe('Mascot Kiko (B21)', () => {
  it('mặc định là cáo cam (coral) + khăn sky', async () => {
    const json = await renderedJson(<Mascot />);
    expectColor(json, '#FB923C'); // thân sáng cam
    expectColor(json, '#EA580C'); // thân đậm cam
    expectColor(json, '#38BDF8'); // khăn sky sáng
    expectColor(json, '#0284C7'); // khăn sky đậm
    expect(json).toContain(SCARF_BAND);
    expect(json).toContain(SCARF_TAIL);
  });

  it('variant tường minh vẫn dùng được, vẫn có khăn', async () => {
    const teal = await renderedJson(<Mascot variant="teal" />);
    expectColor(teal, '#14B8A6');
    expectColor(teal, '#38BDF8'); // khăn sky
    expect(teal).toContain(SCARF_BAND);

    // Thân xanh (web: aqua) thì khăn cam cho tương phản, như web.
    const blue = await renderedJson(<Mascot variant="blue" />);
    expectColor(blue, '#2563EB');
    expectColor(blue, '#FB923C'); // khăn cam sáng
    expect(blue).toContain(SCARF_TAIL);
  });
});
