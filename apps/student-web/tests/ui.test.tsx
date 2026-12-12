import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/primitives';

describe('UI primitives', () => {
  it('Button render text và variant', () => {
    render(<Button variant="star">Điểm danh</Button>);
    expect(screen.getByRole('button', { name: 'Điểm danh' })).toBeTruthy();
  });

  it('Progress có aria-valuenow đúng', () => {
    render(<Progress value={40} label="Tiến độ" />);
    const bar = screen.getByRole('progressbar', { name: 'Tiến độ' });
    expect(bar.getAttribute('aria-valuenow')).toBe('40');
  });
});

import { Mascot } from '@/components/gamification/mascot';
import { StarsRow, XpRing } from '@/components/gamification/widgets';

describe('Gamification widgets', () => {
  it('Mascot render SVG có nhãn', () => {
    const { container } = render(<Mascot mood="cheer" title="Kiko" />);
    const svg = container.querySelector('svg[aria-label="Kiko"]');
    expect(svg).toBeTruthy();
    // Path data dùng chung với mobile Mascot.tsx: cùng viewBox 0 0 120 120.
    expect(svg?.getAttribute('viewBox')).toBe('0 0 120 120');
  });

  it('XpRing và StarsRow có aria đúng', () => {
    render(
      <>
        <XpRing percent={67} label="Mục tiêu hôm nay">
          67%
        </XpRing>
        <StarsRow value={2} label="2 Sao" />
      </>,
    );
    expect(screen.getByRole('progressbar', { name: 'Mục tiêu hôm nay' }).getAttribute('aria-valuenow')).toBe('67');
    expect(screen.getByRole('img', { name: '2 Sao' })).toBeTruthy();
  });
});
