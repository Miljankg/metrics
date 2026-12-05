import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { PanelReveal } from './PanelReveal.tsx';

describe('PanelReveal', () => {
  it('opens after mounting, so the reveal transition runs', () => {
    render(
      <PanelReveal>
        <p>History</p>
      </PanelReveal>,
    );
    const panel = screen.getByText('History').parentElement;
    expect(panel).toHaveClass('t-panel-slide');
    expect(panel).toHaveAttribute('data-open', 'true');
  });
});
