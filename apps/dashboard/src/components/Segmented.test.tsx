import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { Segmented } from './Segmented.tsx';

const options = [
  { value: '7', text: '7 d', label: 'Last 7 days' },
  { value: '30', text: '30 d', label: 'Last 30 days' },
] as const;

function setup(value: '7' | '30' = '7') {
  const onChange = vi.fn();
  render(<Segmented label="Period" options={options} value={value} onChange={onChange} />);
  return { onChange };
}

describe('Segmented', () => {
  it('is a named radio group with the current value checked', () => {
    setup('30');
    expect(screen.getByRole('radiogroup', { name: 'Period' })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'Last 30 days' })).toHaveAttribute(
      'aria-checked',
      'true',
    );
    expect(screen.getByRole('radio', { name: 'Last 7 days' })).toHaveTextContent('7 d');
  });

  it('reports another segment, and ignores choosing the selected one again', async () => {
    const { onChange } = setup('7');
    await userEvent.click(screen.getByRole('radio', { name: 'Last 7 days' }));
    expect(onChange).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole('radio', { name: 'Last 30 days' }));
    expect(onChange).toHaveBeenCalledWith('30');
  });

  it('draws the selection as one hidden pill, not as another option', () => {
    setup('7');
    const group = screen.getByRole('radiogroup', { name: 'Period' });
    expect(within(group).getAllByRole('radio')).toHaveLength(2);
    expect(group.querySelector('.t-tabs-pill')).toHaveAttribute('aria-hidden', 'true');
  });

  it('moves between segments with the arrow keys and chooses with Space', async () => {
    const { onChange } = setup('7');
    await userEvent.tab();
    expect(screen.getByRole('radio', { name: 'Last 7 days' })).toHaveFocus();
    await userEvent.keyboard('{ArrowRight}');
    expect(screen.getByRole('radio', { name: 'Last 30 days' })).toHaveFocus();
    await userEvent.keyboard(' ');
    expect(onChange).toHaveBeenCalledWith('30');
  });
});
