import { describe, expect, it } from 'vitest';
import { applySetup, checkSetup, choices, labelOf, ticketsUsing } from '../../services/library';
import { createTicket, moveTicket } from '../../services/tickets';
import type { Library, TicketDetails } from '../../types';

const library: Library = {
  name: 'Hilltop',
  branches: [{ id: 'b1', name: 'Central' }, { id: 'b2', name: 'North' }],
  collections: [{ id: 'c1', name: 'Toys' }],
  staff: [{ id: 's1', name: 'Ada' }, { id: 's2', name: 'Bo' }],
  items: []
};
const details: TicketDetails = {
  title: 'Drum', description: '', item_id: '', priority: 'low', type: 'problem',
  branch_id: 'b2', collection_id: 'c1', assigned_to: 's1'
};
const tickets = [moveTicket(createTicket(details, 's1'), 'In Repair', 's2')];

describe('checkSetup', () => {
  it('asks for a name, a branch and a collection, but not staff', () => {
    const errors = checkSetup({ name: ' ', branches: [{ id: '1', name: '' }], collections: [], staff: [{ id: '2', name: '' }] });
    expect(Object.keys(errors)).toEqual(['name', 'branches', 'collections']);
  });

  it('spots the same name twice, whatever the capitals and spaces', () => {
    const errors = checkSetup({ ...library, branches: [{ id: '1', name: 'North  Side' }, { id: '2', name: ' north side' }] });
    expect(errors).toEqual({ branches: '“north side” is on the list twice.' });
  });
});

describe('applySetup', () => {
  it('tidies names and skips blank rows', () => {
    const saved = applySetup(
      { name: ' My  Library ', branches: [{ id: '1', name: ' Main ' }, { id: '2', name: '  ' }], collections: [{ id: '3', name: 'Toys' }], staff: [] },
      null, []
    );
    expect(saved.name).toBe('My Library');
    expect(saved.branches).toEqual([{ id: '1', name: 'Main' }]);
  });

  it('keeps the id through a rename, so tickets follow the new name', () => {
    const saved = applySetup({ ...library, branches: [library.branches[0], { id: 'b2', name: 'Northside' }] }, library, tickets);
    expect(saved.branches[1]).toEqual({ id: 'b2', name: 'Northside' });
  });

  it('keeps a removed name for the tickets that use it, but stops it being picked', () => {
    const saved = applySetup({ ...library, branches: [library.branches[0]] }, library, tickets);
    expect(saved.branches[1]).toEqual({ id: 'b2', name: 'North', removed: true });
    expect(labelOf(saved.branches[1])).toBe('North (removed)');
    expect(choices(saved.branches).map(b => b.id)).toEqual(['b1']);
    expect(choices(saved.branches, 'b2').map(b => b.id)).toEqual(['b1', 'b2']);
  });

  it('drops a removed name that no ticket uses', () => {
    expect(applySetup({ ...library, branches: [library.branches[1]] }, library, tickets).branches).toEqual([library.branches[1]]);
  });

  it('keeps staff who only appear in the history', () => {
    expect(ticketsUsing(tickets, 'staff', 's2')).toHaveLength(1);
    const saved = applySetup({ ...library, staff: [] }, library, tickets);
    expect(saved.staff.map(person => [person.id, person.removed])).toEqual([['s1', true], ['s2', true]]);
  });

  it('brings a removed name back, with its tickets, when it is typed again', () => {
    const without = applySetup({ ...library, branches: [library.branches[0]] }, library, tickets);
    const again = applySetup({ ...library, branches: [library.branches[0], { id: 'new', name: 'north' }] }, without, tickets);
    expect(again.branches).toEqual([library.branches[0], { id: 'b2', name: 'north' }]);
  });
});

describe('applySetup with two tabs open', () => {
  const added = { id: 'b3', name: 'South' };
  const now = { ...library, branches: [...library.branches, added] };

  it('keeps a branch that another tab added while the form was open', () => {
    const saved = applySetup({ ...library, name: 'Hillside' }, now, tickets, library);
    expect(saved).toMatchObject({ name: 'Hillside', branches: [...library.branches, added] });
  });

  it('makes one branch of a name that both tabs added', () => {
    const saved = applySetup({ ...library, branches: [...library.branches, { id: 'b4', name: 'South' }] }, now, tickets, library);
    expect(saved.branches).toEqual(now.branches);
  });
});

describe('applySetup with items', () => {
  const withItem: Library = {
    ...library,
    items: [{ id: 'i1', barcode: 'LOT-1', name: 'Drum kit', branch_id: 'b1', collection_id: 'c1', parts: [] }]
  };

  it('keeps the items, and the name of a removed branch that one still uses', () => {
    const saved = applySetup({ ...withItem, branches: [{ id: 'b2', name: 'North' }] }, withItem, []);
    expect(saved.items).toEqual(withItem.items);
    expect(saved.branches).toEqual([{ id: 'b2', name: 'North' }, { id: 'b1', name: 'Central', removed: true }]);
  });
});
