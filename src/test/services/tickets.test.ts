import { describe, expect, it } from 'vitest';
import { SAMPLE_LIBRARY, createSampleTickets } from '../../data/sampleData';
import { createTicket, editTicket, itemHistory, moveTicket } from '../../services/tickets';
import type { TicketDetails } from '../../types';

const details: TicketDetails = {
  title: 'Bubble machine leaks', description: '', item_id: 'LOT-9', priority: 'medium', type: 'problem',
  branch_id: 'westgate', collection_id: 'toys', assigned_to: '2'
};

describe('sample tickets', () => {
  const tickets = createSampleTickets();

  it('gives every ticket a known branch, collection and staff', () => {
    tickets.forEach(ticket => {
      expect(SAMPLE_LIBRARY.branches.some(b => b.id === ticket.branch_id), ticket.title).toBe(true);
      expect(SAMPLE_LIBRARY.collections.some(c => c.id === ticket.collection_id), ticket.title).toBe(true);
      ticket.history.forEach(change =>
        expect(SAMPLE_LIBRARY.staff.some(s => s.id === change.by), ticket.title).toBe(true));
    });
  });

  it('uses every collection', () => {
    SAMPLE_LIBRARY.collections.forEach(collection =>
      expect(tickets.some(ticket => ticket.collection_id === collection.id), collection.name).toBe(true));
  });

  it('moves every ticket forward in time', () => {
    tickets.forEach(ticket => {
      const dates = ticket.history.map(change => change.at);
      expect([...dates].sort(), ticket.title).toEqual(dates);
      expect(dates[dates.length - 1] <= new Date().toISOString()).toBe(true);
    });
  });

  it('finds every ticket for a barcode, newest first', () => {
    expect(itemHistory(tickets, 'LOT-0305').map(ticket => ticket.title)).toEqual([
      'Coding robot: will not hold a charge',
      'Coding robot: left wheel jammed'
    ]);
    expect(itemHistory(tickets, '')).toEqual([]);
  });
});

describe('ticket changes', () => {
  it('starts in the first column and records who made it', () => {
    const ticket = createTicket(details, '1');
    expect(ticket).toMatchObject({ ...details, status: 'Newly Reported' });
    expect(ticket.history).toEqual([{ status: 'Newly Reported', at: ticket.created_at, by: '1' }]);
    expect(createTicket({ ...details, type: 'suggestion' }).status).toBe('Received');
  });

  it('records a move, and clears the resolved date if the ticket is reopened', () => {
    const resolved = moveTicket(createTicket(details), 'Resolved/Ready for Circulation', '2');
    expect(resolved.resolved_at).toBeTruthy();
    const reopened = moveTicket(resolved, 'In Repair', '3');
    expect(reopened.resolved_at).toBeUndefined();
    expect(reopened.history.map(change => change.by)).toEqual([undefined, '2', '3']);
  });

  it('records nothing when a card is dropped where it was', () => {
    const ticket = createTicket(details);
    expect(moveTicket(ticket, ticket.status)).toBe(ticket);
  });

  it('can clear a branch when editing', () => {
    expect(editTicket(createTicket(details), { ...details, branch_id: undefined }).branch_id).toBeUndefined();
  });
});
