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
