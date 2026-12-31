// Rules for a library's own lists: what may be picked, and what a rename or removal does to tickets.
import type { Entry, EntryList, Item, Library, Ticket } from '../types';

export interface DraftEntry {
  id: string;
  name: string;
}

export interface SetupDraft {
  name: string;
  branches: DraftEntry[];
  collections: DraftEntry[];
  staff: DraftEntry[];
}

export type SetupErrors = Partial<Record<'name' | EntryList, string>>;

export const newId = (): string =>
  Array.from(crypto.getRandomValues(new Uint8Array(6)), byte => byte.toString(16).padStart(2, '0')).join('');

/** What someone changed, so that saving it can't undo what another tab did to the rest. */
export const changesFrom = <T extends object>(before: T, after: T): Partial<T> =>
  Object.fromEntries(Object.entries(after).filter(([key, value]) =>
    JSON.stringify(value) !== JSON.stringify(before[key as keyof T]))) as Partial<T>;

export const clean = (name: string): string => name.trim().replace(/\s+/g, ' ');

export const sameName = (a: string, b: string): boolean => clean(a).toLowerCase() === clean(b).toLowerCase();

export const labelOf = (entry: Entry): string => (entry.removed ? `${entry.name} (removed)` : entry.name);

export const nameOf = (entries: Entry[], id?: string): string | undefined =>
  entries.find(entry => entry.id === id)?.name;

/** The entries a person may pick, plus the one already chosen even if it has since been removed. */
export const choices = (entries: Entry[], chosen?: string): Entry[] =>
  entries.filter(entry => !entry.removed || entry.id === chosen);

/** The ids that a ticket uses from one of the lists. For staff that includes who reported and moved it. */
export const idsUsedBy = (ticket: Ticket, list: EntryList): string[] => {
  const ids =
    list === 'branches' ? [ticket.branch_id]
    : list === 'collections' ? [ticket.collection_id]
    : [ticket.assigned_to, ...ticket.history.map(change => change.by)];
  return ids.filter((id): id is string => !!id);
};

export const ticketsUsing = (tickets: Ticket[], list: EntryList, id: string): Ticket[] =>
  tickets.filter(ticket => idsUsedBy(ticket, list).includes(id));

export const itemsUsing = (items: Item[], list: EntryList, id: string): Item[] =>
  list === 'staff' ? [] : items.filter(item => (list === 'branches' ? item.branch_id : item.collection_id) === id);

/** The only entry there is to pick, so nobody has to choose from a list of one. */
export const onlyChoice = (entries: Entry[]): string | undefined => {
  const active = choices(entries);
  return active.length === 1 ? active[0].id : undefined;
};

const NEEDED: Partial<Record<EntryList, string>> = {
  branches: 'Add at least one branch.',
  collections: 'Add at least one collection.'
};

export const checkSetup = (draft: SetupDraft): SetupErrors => {
  const errors: SetupErrors = {};
  if (!clean(draft.name)) errors.name = 'Enter your library’s name.';
  (['branches', 'collections', 'staff'] as const).forEach(list => {
    const names = draft[list].map(entry => clean(entry.name)).filter(Boolean);
    const repeated = names.find((name, index) => names.findIndex(other => sameName(name, other)) !== index);
    if (repeated) errors[list] = `“${repeated}” is on the list twice.`;
    else if (names.length === 0 && NEEDED[list]) errors[list] = NEEDED[list];
  });
  return errors;
};

const saveEntries = (before: Entry[], opened: Entry[], rows: DraftEntry[], inUse: (id: string) => boolean): Entry[] => {
  const typed = rows.map(row => ({ id: row.id, name: clean(row.name) })).filter(row => row.name);
  const known = new Set(before.map(entry => entry.id));
  const kept = new Set(typed.map(row => row.id));
  const others = before.filter(entry => !kept.has(entry.id));

  const active = typed.map(({ id, name }): Entry => {
    // Typing a removed name again brings the old entry back, tickets and all.
    const returning = known.has(id) ? undefined : others.find(entry => sameName(entry.name, name));
    if (returning) others.splice(others.indexOf(returning), 1);
    return { id: returning?.id ?? id, name };
  });

  // Something added in another tab was never on this form, so its absence doesn't mean remove it.
  const isNews = (entry: Entry) => !entry.removed && !opened.some(other => other.id === entry.id);
  return [
    ...active,
    ...others.filter(isNews),
    ...others.filter(entry => !isNews(entry) && inUse(entry.id)).map(entry => ({ ...entry, removed: true }))
  ];
};

/** Turns a checked draft into the library to save. `opened` is what the form started from. */
export const applySetup = (
  draft: SetupDraft, before: Library | null, tickets: Ticket[], opened: Library | null = before
): Library => {
  const items = before?.items ?? [];
  const lists = (list: EntryList) =>
    saveEntries(before?.[list] ?? [], opened?.[list] ?? [], draft[list], id =>
      ticketsUsing(tickets, list, id).length > 0 || itemsUsing(items, list, id).length > 0);
  return {
    name: clean(draft.name),
    branches: lists('branches'),
    collections: lists('collections'),
    staff: lists('staff'),
    items
  };
};
