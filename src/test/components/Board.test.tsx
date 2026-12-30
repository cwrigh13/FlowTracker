import { beforeEach, describe, expect, it } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from '../../App';
import { LibraryProvider } from '../../contexts/LibraryContext';

const cardTitles = () => screen.queryAllByRole('heading', { level: 3 }).map(h => h.textContent);
const filter = (group: RegExp, name: string) =>
  userEvent.click(within(screen.getByRole('group', { name: group })).getByRole('button', { name }));

describe('Sample board', () => {
  beforeEach(async () => {
    window.location.hash = '';
    render(<LibraryProvider><App /></LibraryProvider>);
    await screen.findByText('Wooden train set: wheel snapped off');
  });

  it('opens straight away, with no sign-in, and says it is a sample', () => {
    expect(cardTitles()).toHaveLength(15);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByText(/sample board with made-up tickets/)).toBeInTheDocument();
  });

  it('filters by collection and by branch', async () => {
    await filter(/collection/i, 'Robotics & Coding');
    expect(cardTitles()).toEqual(['Coding robot: will not hold a charge', 'Coding robot: left wheel jammed']);
    await filter(/collection/i, 'All collections');
    await filter(/branch/i, 'Westgate Plaza');
    expect(cardTitles()).toEqual([
      'Marble run: 12 pieces short of the contents list',
      'Thermal camera: carry case latch broken'
    ]);
    await filter(/priority/i, 'Urgent');
    await userEvent.click(screen.getByRole('button', { name: 'Clear the filters' }));
    expect(cardTitles()).toHaveLength(15);
  });

  it('shows suggestions without an empty barcode line', async () => {
    await userEvent.click(screen.getByRole('button', { name: 'Suggestions' }));
    expect(cardTitles()).toContain('Buy a second karaoke machine');
    expect(screen.queryByText(/Barcode:/)).not.toBeInTheDocument();
  });

  it('puts the chosen name in the item history when a card moves', async () => {
    await userEvent.selectOptions(screen.getByLabelText('Working as'), 'Emily Davis');
    await userEvent.selectOptions(screen.getByLabelText('Move Wooden train set: wheel snapped off to'), 'In Repair');
    await userEvent.click(screen.getByRole('button', { name: 'Edit ticket: Wooden train set: wheel snapped off' }));
    await userEvent.click(screen.getByRole('button', { name: 'Item history' }));
    const [, move] = within(screen.getByRole('dialog')).getAllByRole('listitem');
    expect(move).toHaveTextContent(/In Repair.*by Emily Davis/);
  });

  it('closes a window with Escape and gives the focus back', async () => {
    const help = screen.getByRole('button', { name: 'Help' });
    await userEvent.click(help);
    expect(screen.getByRole('dialog', { name: 'How FlowTracker works' })).toHaveFocus();
    await userEvent.tab();
    await userEvent.tab();
    expect(screen.getByRole('button', { name: 'Close' })).toHaveFocus();
    await userEvent.keyboard('{Escape}');
    expect(help).toHaveFocus();
  });

  it('fills every report from the sample tickets', async () => {
    await userEvent.click(screen.getByRole('button', { name: 'Reports' }));
    expect(screen.getByText('of 21 altogether')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Team' }));
    expect(screen.getByRole('rowheader', { name: 'Sarah Johnson' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: '90 days' }));
    await userEvent.click(screen.getByRole('button', { name: 'Day by day' }));
    expect(screen.getAllByRole('row').length).toBeGreaterThan(85);
  });
});
