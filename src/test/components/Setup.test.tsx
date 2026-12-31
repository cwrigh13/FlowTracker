import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from '../../App';
import { LibraryProvider } from '../../contexts/LibraryContext';
import type { Records } from '../../types';
import { blockedStorage, fakeStorage } from '../fakeStorage';

let storage: ReturnType<typeof fakeStorage>;
const saved = (): Records | null => JSON.parse(storage.getItem('flowtracker_records') ?? 'null');

const open = async () => {
  window.location.hash = '';
  render(<LibraryProvider><App /></LibraryProvider>);
  await screen.findByRole('button', { name: 'New ticket' });
};
const press = (name: string | RegExp) => userEvent.click(screen.getByRole('button', { name }));
const row = (list: string, number: number) => screen.getByLabelText(`${list}, row ${number}`);

/** Uses the keyboard only, as someone without a mouse would. */
const setUpByKeyboard = async () => {
  screen.getByRole('button', { name: 'Set up your library' }).focus();
  await userEvent.keyboard('{Enter}');
  await userEvent.tab();
  expect(screen.getByLabelText('Library name')).toHaveFocus();
  await userEvent.keyboard('Hilltop Libraries');
  await userEvent.tab();
  await userEvent.keyboard('Central{Enter}North');
  row('Collections', 1).focus();
  await userEvent.keyboard('Toys{Enter}Tools');
  row('Staff', 1).focus();
  await userEvent.keyboard('Ada{Enter}Bo');
  screen.getByRole('button', { name: 'Save and open my board' }).focus();
  await userEvent.keyboard('{Enter}');
};

const addTicket = async () => {
  await press('New ticket');
  await userEvent.type(screen.getByLabelText('Item and what’s wrong'), 'Drill: chuck is stuck');
  await userEvent.type(screen.getByLabelText('Barcode (optional)'), 'HT-1');
  await userEvent.selectOptions(screen.getByLabelText('Collection'), 'Tools');
  await userEvent.selectOptions(screen.getByLabelText('Branch'), 'North');
  await userEvent.selectOptions(screen.getByLabelText('Assigned to'), 'Bo');
  await press('Create ticket');
};

const card = () => screen.getByRole('heading', { level: 3, name: 'Drill: chuck is stuck' }).parentElement!;

describe('Library setup', () => {
  afterEach(() => { vi.unstubAllGlobals(); });

  beforeEach(async () => {
    storage = fakeStorage();
    await open();
  });

  it('can be filled in by keyboard, and opens an empty board', async () => {
    await setUpByKeyboard();
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Hilltop Libraries');
    expect(screen.getByText(/No problem items yet/)).toBeInTheDocument();
    expect(screen.getByText('Saved in this browser only.', { exact: false })).toBeInTheDocument();
    expect(saved()?.library).toMatchObject({
      name: 'Hilltop Libraries',
      branches: [{ name: 'Central' }, { name: 'North' }],
      collections: [{ name: 'Toys' }, { name: 'Tools' }],
      staff: [{ name: 'Ada' }, { name: 'Bo' }]
    });
    await press('Reports');
    expect(screen.getByText(/Nothing to report yet/)).toBeInTheDocument();
  });

  it('says what is missing and goes to the first gap', async () => {
    await press('Set up your library');
    await press('Save and open my board');
    expect(screen.getAllByRole('alert').map(alert => alert.textContent)).toEqual([
      'Enter your library’s name.', 'Add at least one branch.', 'Add at least one collection.'
    ]);
    expect(screen.getByLabelText('Library name')).toHaveFocus();
    expect(saved()).toBeNull();
  });

  it('opens on the library’s own board next time, with its tickets and their history', async () => {
    await setUpByKeyboard();
    await userEvent.selectOptions(screen.getByLabelText('Working as'), 'Ada');
    await addTicket();
    await userEvent.selectOptions(screen.getByLabelText('Move Drill: chuck is stuck to'), 'In Repair');
    cleanup();
    await open();
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Hilltop Libraries');
    expect(card()).toHaveTextContent('North');
    await press('Edit ticket: Drill: chuck is stuck');
    await press('Item history');
    expect(within(screen.getByRole('dialog')).getAllByRole('listitem').map(step => step.textContent)).toEqual([
      expect.stringMatching(/^Newly Reported.*by Ada$/), expect.stringMatching(/^In Repair.*by Ada$/)
    ]);
  });

  it('lets the page close without asking, because everything is saved', async () => {
    await setUpByKeyboard();
    await addTicket();
    const leaving = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(leaving);
    expect(leaving.defaultPrevented).toBe(false);
  });

  it('shows a new name on tickets that already exist', async () => {
    await setUpByKeyboard();
    await addTicket();
    await press('Setup');
    await userEvent.clear(row('Branches', 2));
    await userEvent.type(row('Branches', 2), 'Northside');
    await userEvent.type(row('Staff', 2), ' Lee');
    await press('Save changes');
    expect(card()).toHaveTextContent('Northside');
    expect(card()).toHaveTextContent('Bo Lee');
  });

  it('keeps removed names on their tickets, and out of new ones', async () => {
    await setUpByKeyboard();
    await addTicket();
    await press('Setup');
    await press('Remove North');
    expect(screen.getByText(/North is off the list, but 1 ticket will still show the name/)).toBeInTheDocument();
    await press('Remove Bo');
    await press('Remove Toys');
    expect(screen.queryByText(/Toys is off the list/)).not.toBeInTheDocument();
    await press('Save changes');

    expect(card()).toHaveTextContent('North (removed)');
    expect(within(screen.getByLabelText('Working as')).queryByText('Bo')).not.toBeInTheDocument();
    await press('New ticket');
    expect(within(screen.getByLabelText('Branch')).queryByText(/North/)).not.toBeInTheDocument();
    await press('Cancel');

    // Saving an edit must not quietly drop the removed branch or person.
    await press('Edit ticket: Drill: chuck is stuck');
    expect(screen.getByLabelText('Branch')).toHaveDisplayValue('North (removed)');
    await press('Save changes');
    expect(card()).toHaveTextContent('North (removed)');
    expect(card()).toHaveTextContent('Bo (removed)');
  });

  it('can put a removed name back before saving', async () => {
    await setUpByKeyboard();
    await addTicket();
    await press('Setup');
    await press('Remove North');
    await press('Put North back');
    expect(row('Branches', 2)).toHaveFocus();
    await press('Save changes');
    expect(card()).not.toHaveTextContent('(removed)');
  });

  it('leaves the lists alone when cancelled', async () => {
    await setUpByKeyboard();
    const before = saved();
    await press('Setup');
    await press('Remove North');
    await press('Cancel');
    expect(saved()).toEqual(before);
    await press('Setup');
    expect(row('Branches', 2)).toHaveValue('North');
  });

  it('keeps the sample and the library’s own tickets apart', async () => {
    await setUpByKeyboard();
    await addTicket();
    await press(/see the sample board/i);
    expect(screen.queryByText('Drill: chuck is stuck')).not.toBeInTheDocument();
    await press('Open Hilltop Libraries');
    expect(card()).toBeInTheDocument();
  });

  it('never saves what someone does on the sample board', async () => {
    await press('New ticket');
    await userEvent.type(screen.getByLabelText('Item and what’s wrong'), 'Only playing');
    await press('Create ticket');
    expect(screen.getByRole('heading', { name: 'Only playing' })).toBeInTheDocument();
    expect(storage.kept.size).toBe(0);
    await setUpByKeyboard();
    expect(saved()?.tickets).toEqual([]);
    await press(/see the sample board/i);
    await userEvent.selectOptions(screen.getByLabelText('Move Only playing to'), 'In Repair');
    expect(saved()?.tickets).toEqual([]);
  });

  it('still works in a browser that saves nothing, says so, and asks before the page closes', async () => {
    blockedStorage();
    await setUpByKeyboard();
    await addTicket();
    expect(card()).toBeInTheDocument();
    expect(screen.getByText('This browser isn’t saving anything.')).toBeInTheDocument();
    const leaving = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(leaving);
    expect(leaving.defaultPrevented).toBe(true);
  });

  it('offers a quick start for collections', async () => {
    await press('Set up your library');
    await press('Fill in six common ones');
    expect(row('Collections', 6)).toHaveValue('Home Tech');
  });
});
