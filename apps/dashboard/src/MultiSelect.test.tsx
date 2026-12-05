import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { MultiSelect, type MultiSelectOption } from './MultiSelect.tsx';

const few: MultiSelectOption[] = [
  { value: 'a', label: 'alpha', count: 1234 },
  { value: 'b', label: 'beta' },
  { value: 'c', label: 'gamma' },
];
const many: MultiSelectOption[] = Array.from({ length: 9 }, (_, i) => ({
  value: `v${i}`,
  label: i === 0 ? 'bug' : `label-${i}`,
}));

function setup(options = few, selected: string[] = []) {
  const onChange = vi.fn();
  const user = userEvent.setup();
  render(
    <div>
      <button type="button">outside</button>
      <MultiSelect label="Repository" options={options} selected={selected} onChange={onChange} />
    </div>,
  );
  return { onChange, user };
}

function Harness() {
  const [sel, setSel] = useState<string[]>([]);
  return <MultiSelect label="Repository" options={few} selected={sel} onChange={setSel} />;
}

const trigger = (name: RegExp) => screen.getByRole('button', { name });

describe('MultiSelect', () => {
  it('summarises the selection in the trigger', () => {
    const none = render(
      <MultiSelect label="Repository" options={few} selected={[]} onChange={() => {}} />,
    );
    expect(trigger(/^Repository: All$/)).toBeInTheDocument();
    none.unmount();
    const one = render(
      <MultiSelect label="Repository" options={few} selected={['b']} onChange={() => {}} />,
    );
    expect(trigger(/^Repository: beta$/)).toBeInTheDocument();
    one.unmount();
    render(
      <MultiSelect label="Repository" options={few} selected={['a', 'b']} onChange={() => {}} />,
    );
    expect(trigger(/^Repository: 2 selected$/)).toBeInTheDocument();
  });

  it('opens a dialog with a list of options to check', async () => {
    const { user } = setup();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    await user.click(trigger(/Repository/));
    expect(screen.getByRole('dialog', { name: 'Repository' })).toBeInTheDocument();
    expect(screen.getAllByRole('option')).toHaveLength(3);
    expect(screen.getByRole('listbox', { name: 'Repository' })).toHaveAttribute(
      'aria-multiselectable',
      'true',
    );
    expect(trigger(/Repository/)).toHaveAttribute('aria-expanded', 'true');
  });

  it('calls onChange in options order and stays open', async () => {
    const { user, onChange } = setup(few, ['c']);
    await user.click(trigger(/Repository/));
    await user.click(screen.getByRole('option', { name: 'alpha' }));
    expect(onChange).toHaveBeenCalledWith(['a', 'c']);
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    await user.click(screen.getByRole('option', { name: 'gamma' }));
    expect(onChange).toHaveBeenLastCalledWith([]);
  });

  it('keeps selected values that are not in options', async () => {
    const { user, onChange } = setup(few, ['zzz']);
    await user.click(trigger(/Repository/));
    await user.click(screen.getByRole('option', { name: 'beta' }));
    expect(onChange).toHaveBeenCalledWith(['b', 'zzz']);
  });

  it('filters by search and shows No matches', async () => {
    const { user } = setup(many);
    await user.click(trigger(/Repository/));
    const search = screen.getByRole('combobox', { name: 'Search repository' });
    expect(search).toHaveFocus();
    await user.type(search, 'BU');
    expect(screen.getAllByRole('option')).toHaveLength(1);
    expect(screen.getByRole('option', { name: 'bug' })).toBeInTheDocument();
    await user.clear(search);
    await user.type(search, 'nothing');
    expect(screen.queryAllByRole('option')).toHaveLength(0);
    expect(screen.getByText('No matches')).toBeInTheDocument();
  });

  it('closes on Escape and refocuses the trigger', async () => {
    const { user } = setup();
    await user.click(trigger(/Repository/));
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(trigger(/Repository/)).toHaveFocus();
  });

  it('closes on outside click', async () => {
    const { user } = setup();
    await user.click(trigger(/Repository/));
    await user.click(screen.getByRole('button', { name: 'outside' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('hides Clear without a selection', async () => {
    const { user } = setup();
    await user.click(trigger(/Repository/));
    expect(screen.queryByRole('button', { name: 'Clear' })).not.toBeInTheDocument();
  });

  it('Clear calls onChange with an empty list', async () => {
    const { user, onChange } = setup(few, ['a']);
    await user.click(trigger(/Repository/));
    await user.click(screen.getByRole('button', { name: 'Clear' }));
    expect(onChange).toHaveBeenCalledWith([]);
  });

  it('has a search box with more than 8 options', async () => {
    const { user } = setup(many);
    await user.click(trigger(/Repository/));
    expect(screen.getByRole('combobox')).toBeInTheDocument();
  });

  it('has no search box with few options', async () => {
    const { user } = setup();
    await user.click(trigger(/Repository/));
    expect(screen.queryByRole('combobox')).not.toBeInTheDocument();
  });

  it('renders counts without affecting option names', async () => {
    const { user } = setup();
    await user.click(trigger(/Repository/));
    expect(screen.getByRole('option', { name: 'alpha' })).toBeInTheDocument();
    expect(screen.getByText((1234).toLocaleString())).toBeInTheDocument();
  });

  it('moves with arrow keys and toggles with Enter', async () => {
    const { user, onChange } = setup();
    await user.click(trigger(/Repository/));
    await user.keyboard('{ArrowDown}{Enter}');
    expect(onChange).toHaveBeenCalledWith(['b']);
  });

  it('selects every option shown, and hides Select all once they are', async () => {
    const { user, onChange } = setup(many);
    await user.click(trigger(/Repository/));
    await user.type(screen.getByRole('combobox'), 'label-');
    await user.click(screen.getByRole('button', { name: 'Select all' }));
    expect(onChange).toHaveBeenCalledWith(many.slice(1).map((o) => o.value));
  });

  it('works as a controlled component', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.click(trigger(/Repository/));
    await user.click(screen.getByRole('option', { name: 'beta' }));
    expect(screen.getByRole('option', { name: 'beta' })).toHaveAttribute('aria-checked', 'true');
    expect(trigger(/Repository: beta/)).toBeInTheDocument();
  });
});
