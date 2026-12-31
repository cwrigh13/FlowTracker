import { describe, expect, it } from 'vitest';
import { SAMPLE_LIBRARY, createSampleTickets } from '../../data/sampleData';
import { carryEdit, checkItem, countParts, findItem, missingTicketFor, recordCheck, searchItems } from '../../services/items';
import { createTicket, moveTicket } from '../../services/tickets';
import type { Item, Part } from '../../types';

const marbles: Part = { id: 'p1', name: 'Marbles', count: 20 };
const tower: Part = { id: 'p2', name: 'Tower', count: 1 };
const run: Item = {
  id: 'i1', barcode: 'LOT-1', name: 'Marble run', branch_id: 'b1', collection_id: 'c1', parts: [marbles, tower]
};
const lost = (count: number): Part => ({ ...marbles, count });

describe('findItem and searchItems', () => {
  it('finds a barcode whatever the capitals and spaces', () => {
    expect(findItem([run], ' lot-1 ')).toBe(run);
    expect(findItem([run], '')).toBeUndefined();
    expect(findItem([run], 'LOT-10')).toBeUndefined();
  });

  it('matches every word against the name, barcode, collection and branch', () => {
    const names = (query: string) => searchItems(SAMPLE_LIBRARY, query).map(item => item.name);
    expect(names('camera')).toEqual(['Binoculars', 'Digital camera', 'Mini projector', 'Thermal camera']);
    expect(names('camera riverside')).toEqual(['Digital camera']);
    expect(names('0127')).toEqual(['Marble run']);
    expect(names('')).toHaveLength(SAMPLE_LIBRARY.items.length);
  });
});

describe('checkItem', () => {
  it('needs a name and a barcode nothing else has', () => {
    const draft = { ...run, id: 'i2', name: ' ', barcode: 'lot-1' };
    expect(checkItem(draft, [run])).toEqual({
      barcode: 'Marble run already has this barcode.', name: 'Enter the item’s name.'
    });
    expect(checkItem(run, [run])).toEqual({});
  });
});

describe('recordCheck', () => {
  it('changes nothing when everything is there', () => {
    expect(recordCheck([], run, [])).toEqual({ outcome: 'complete', tickets: [] });
  });

  it('puts missing parts on one ticket that knows the item', () => {
    const { outcome, tickets } = recordCheck([], run, [lost(3)], 's1');
    expect(outcome).toBe('created');
    expect(tickets).toHaveLength(1);
    expect(tickets[0]).toMatchObject({
      title: 'Marble run: 3 x Marbles missing', item_id: 'LOT-1', branch_id: 'b1', collection_id: 'c1',
      status: 'Newly Reported', missing: [{ name: 'Marbles', count: 3 }], history: [{ by: 's1' }]
    });
  });

  it('keeps to the same ticket when more goes missing, and does nothing when nothing changed', () => {
    const first = recordCheck([], run, [lost(3)]);
    const same = recordCheck(first.tickets, run, [lost(3)]);
    expect(same.outcome).toBe('unchanged');
    expect(same.tickets).toBe(first.tickets);
    const more = recordCheck(first.tickets, run, [lost(5), tower]);
    expect(more.outcome).toBe('updated');
    expect(more.tickets).toHaveLength(1);
    expect(more.tickets[0].title).toBe('Marble run: 6 parts missing');
  });

  it('leaves a title that somebody rewrote', () => {
    const [ticket] = recordCheck([], run, [lost(3)]).tickets;
    const { tickets } = recordCheck([{ ...ticket, title: 'Ask the school about the marbles' }], run, [lost(1)]);
    expect(tickets[0]).toMatchObject({ title: 'Ask the school about the marbles', missing: [{ count: 1 }] });
  });

  it('resolves the ticket when everything turns up, and starts a new one next time', () => {
    const first = recordCheck([], run, [lost(3)]);
    const found = recordCheck(first.tickets, run, [], 's2');
    expect(found.outcome).toBe('resolved');
    expect(found.tickets[0]).toMatchObject({ status: 'Resolved/Ready for Circulation', missing: [{ count: 3 }] });
    expect(found.tickets[0].history[1].by).toBe('s2');
    const again = recordCheck(found.tickets, run, [tower]);
    expect(again.outcome).toBe('created');
    expect(again.tickets.map(ticket => ticket.title)).toEqual(['Marble run: Tower missing', 'Marble run: 3 x Marbles missing']);
  });

  it('never touches a ticket about something else', () => {
    const damage = createTicket({ title: 'Tower is cracked', description: '', item_id: 'LOT-1', priority: 'low', type: 'problem' });
    const { outcome, tickets } = recordCheck([damage], run, [tower]);
    expect(outcome).toBe('created');
    expect(tickets).toContain(damage);
  });
});

describe('carryEdit', () => {
  it('takes a new barcode, name and part name to the item’s tickets only', () => {
    const other = createTicket({ title: 'Drum', description: '', item_id: 'LOT-2', priority: 'low', type: 'problem' });
    const { tickets } = recordCheck([other], run, [lost(3)]);
    const after = { ...run, barcode: 'LOT-9', name: 'Marble tower', parts: [{ ...marbles, name: 'Glass marbles' }, tower] };
    const [ticket, untouched] = carryEdit(tickets, run, after);
    expect(ticket).toMatchObject({ item_id: 'LOT-9', title: 'Marble tower: 3 x Glass marbles missing' });
    expect(missingTicketFor([ticket], after)).toBe(ticket);
    expect(untouched).toBe(other);
  });
});

describe('Sample items', () => {
  const tickets = createSampleTickets();

  it('cover every barcode on the sample tickets', () => {
    const barcodes = tickets.map(ticket => ticket.item_id).filter(Boolean);
    expect(barcodes.filter(barcode => !findItem(SAMPLE_LIBRARY.items, barcode))).toEqual([]);
  });

  it('agree with their tickets on the branch, the collection and the missing parts', () => {
    tickets.filter(ticket => ticket.item_id).forEach(ticket => {
      const item = findItem(SAMPLE_LIBRARY.items, ticket.item_id)!;
      expect([ticket.item_id, ticket.branch_id, ticket.collection_id]).toEqual([item.barcode, item.branch_id, item.collection_id]);
      ticket.missing?.forEach(gone => {
        expect(item.parts.find(part => part.id === gone.id)?.count).toBeGreaterThanOrEqual(gone.count);
      });
    });
  });

  it('have a marble run that is 12 short of 60', () => {
    const item = findItem(SAMPLE_LIBRARY.items, 'LOT-0127')!;
    expect(countParts(item.parts)).toBe(60);
    expect(countParts(missingTicketFor(tickets, item)!.missing!)).toBe(12);
  });

  it('move to Resolved like any other ticket', () => {
    const item = findItem(SAMPLE_LIBRARY.items, 'LOT-0127')!;
    const resolved = tickets.map(ticket => moveTicket(ticket, 'Resolved/Ready for Circulation'));
    expect(missingTicketFor(resolved, item)).toBeUndefined();
  });
});
