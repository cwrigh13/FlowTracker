// Rules for the item list, and for what a returns check does to tickets.
import type { Item, Library, Part, Ticket } from '../types';
import { clean, nameOf, sameName } from './library';
import { PROBLEM_COLUMNS, createTicket, isResolvedStatus, moveTicket } from './tickets';

export type ItemErrors = Partial<Record<'barcode' | 'name', string>>;

/** Finds an item by its barcode. Capitals and stray spaces don't matter. */
export const findItem = (items: Item[], barcode: string): Item | undefined =>
  clean(barcode) ? items.find(item => sameName(item.barcode, barcode)) : undefined;

export const checkItem = (draft: Item, items: Item[]): ItemErrors => {
  const errors: ItemErrors = {};
  const other = findItem(items.filter(item => item.id !== draft.id), draft.barcode);
  if (!clean(draft.barcode)) errors.barcode = 'Scan or type the barcode.';
  else if (other) errors.barcode = `${other.name} already has this barcode.`;
  if (!clean(draft.name)) errors.name = 'Enter the item’s name.';
  return errors;
};

const byName = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });

/** Items that match every word typed, by name, barcode, collection or branch. */
export const searchItems = (library: Library, query: string): Item[] => {
  const words = clean(query).toLowerCase().split(' ');
  return library.items
    .filter(item => {
      const text = [
        item.name, item.barcode, nameOf(library.collections, item.collection_id), nameOf(library.branches, item.branch_id)
      ].join(' ').toLowerCase();
      return words.every(word => text.includes(word));
    })
    .sort((a, b) => byName.compare(a.name, b.name));
};

export const countParts = (parts: Part[]): number => parts.reduce((total, part) => total + part.count, 0);

export const partLabel = (part: Pick<Part, 'name' | 'count'>): string =>
  part.count > 1 ? `${part.count} x ${part.name}` : part.name;

export const partList = (parts: Part[]): string => parts.map(partLabel).join(', ');

const missingTitle = (itemName: string, missing: Part[]): string =>
  `${itemName}: ${missing.length === 1 ? partLabel(missing[0]) : `${countParts(missing)} parts`} missing`;

export const openTicketsFor = (tickets: Ticket[], item: Item): Ticket[] =>
  tickets.filter(ticket =>
    ticket.type === 'problem' && sameName(ticket.item_id, item.barcode) && !isResolvedStatus(ticket.status));

/** The open ticket that already lists this item's missing parts. An item has one at a time. */
export const missingTicketFor = (tickets: Ticket[], item: Item): Ticket | undefined =>
  openTicketsFor(tickets, item).find(ticket => ticket.missing?.length);

export interface CheckResult {
  outcome: 'complete' | 'created' | 'updated' | 'unchanged' | 'resolved';
  tickets: Ticket[];
  /** The ticket that lists the missing parts, or listed them until now. */
  ticket?: Ticket;
}

const sameParts = (a: Part[], b: Part[]): boolean =>
  a.length === b.length && a.every(part => b.some(other => other.id === part.id && other.count === part.count));

/**
 * Records a returns check. `missing` is everything missing from the box now, old and new.
 * The item's open ticket is brought up to date, so one missing part never has two tickets.
 */
export const recordCheck = (
  tickets: Ticket[], item: Item, missing: Part[], by?: string, now = new Date()
): CheckResult => {
  const open = missingTicketFor(tickets, item);
  if (!open?.missing) {
    if (missing.length === 0) return { outcome: 'complete', tickets };
    const ticket: Ticket = {
      ...createTicket({
        title: missingTitle(item.name, missing),
        description: '',
        item_id: item.barcode,
        priority: 'medium',
        type: 'problem',
        branch_id: item.branch_id,
        collection_id: item.collection_id
      }, by, now),
      missing
    };
    return { outcome: 'created', tickets: [ticket, ...tickets], ticket };
  }

  if (sameParts(open.missing, missing)) return { outcome: 'unchanged', tickets, ticket: open };

  const isComplete = missing.length === 0;
  const ticket = isComplete
    // The list stays on the ticket as a record of what had been missing.
    ? moveTicket(open, PROBLEM_COLUMNS[PROBLEM_COLUMNS.length - 1], by, now)
    : { ...open, missing, title: retitle(open, item.name, item.name, missing), updated_at: now.toISOString() };
  return {
    outcome: isComplete ? 'resolved' : 'updated',
    tickets: tickets.map(other => (other.id === open.id ? ticket : other)),
    ticket
  };
};

/** Rewrites a title the app wrote. A title somebody typed is left alone. */
const retitle = (ticket: Ticket, nameBefore: string, nameNow: string, missing: Part[]): string =>
  ticket.missing && ticket.title === missingTitle(nameBefore, ticket.missing) ? missingTitle(nameNow, missing) : ticket.title;

/** Carries an item's new barcode, name and part names over to its tickets. */
export const carryEdit = (tickets: Ticket[], before: Item, after: Item): Ticket[] =>
  tickets.map(ticket => {
    if (!sameName(ticket.item_id, before.barcode)) return ticket;
    const missing = ticket.missing?.map(part => ({
      ...part, name: after.parts.find(other => other.id === part.id)?.name ?? part.name
    }));
    return {
      ...ticket,
      item_id: after.barcode,
      ...(missing && { missing, title: retitle(ticket, before.name, after.name, missing) })
    };
  });
