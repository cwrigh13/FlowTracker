// What happens to a ticket when someone creates, edits or moves it.
import type { Ticket, TicketDetails, TicketType } from '../types';
import { newId, sameName } from './library';

export const PROBLEM_COLUMNS = [
  'Newly Reported',
  'Under Assessment',
  'Awaiting Parts',
  'In Repair',
  'Resolved/Ready for Circulation'
];

export const SUGGESTION_COLUMNS = ['Received', 'In Progress', 'Complete'];

export const columnsFor = (type: TicketType): string[] =>
  type === 'problem' ? PROBLEM_COLUMNS : SUGGESTION_COLUMNS;

/** The last column of each board is where a ticket ends. */
export const isResolvedStatus = (status: string): boolean =>
  [PROBLEM_COLUMNS, SUGGESTION_COLUMNS].some(columns => columns[columns.length - 1] === status);

export const createTicket = (details: TicketDetails, by?: string, now = new Date()): Ticket => {
  const at = now.toISOString();
  const status = columnsFor(details.type)[0];
  return { ...details, id: newId(), status, created_at: at, updated_at: at, history: [{ status, at, by }] };
};

export const editTicket = (ticket: Ticket, details: Partial<TicketDetails>, now = new Date()): Ticket => ({
  ...ticket,
  ...details,
  updated_at: now.toISOString()
});

export const moveTicket = (ticket: Ticket, status: string, by?: string, now = new Date()): Ticket => {
  if (status === ticket.status) return ticket;
  const at = now.toISOString();
  return {
    ...ticket,
    status,
    updated_at: at,
    resolved_at: isResolvedStatus(status) ? at : undefined,
    history: [...ticket.history, { status, at, by }]
  };
};

/** Every ticket for the same item, newest first. */
export const itemHistory = (tickets: Ticket[], barcode: string): Ticket[] =>
  tickets
    .filter(ticket => barcode && sameName(ticket.item_id, barcode))
    .sort((a, b) => b.created_at.localeCompare(a.created_at));
