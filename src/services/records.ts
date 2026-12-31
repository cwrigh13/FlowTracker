// What a library's records look like when they are saved or backed up, and how to read them safely.
// To change the format: raise FORMAT, add a step to UPGRADES, and leave the older steps in place.
import type { Entry, Item, Library, Part, Records, StatusChange, Ticket } from '../types';
import { columnsFor } from './tickets';

export const FORMAT = 2;

type Data = Record<string, unknown>;

/** Each step turns the format before it into the one it is named for. */
const UPGRADES: Record<number, (data: Data) => Data> = {
  // Before tickets were saved. The earliest setups had no items either.
  2: data => ({ ...data, library: { items: [], ...(data.library as Data) }, tickets: [], unbacked: 1 })
};

export type Reading =
  /** `leftOut` counts items and tickets that make no sense, and so aren't in `records`. */
  | { state: 'ok'; records: Records; leftOut: number; madeAt?: string }
  /** Written by a later release. This one must not touch it. */
  | { state: 'newer' }
  | { state: 'damaged' };

const isData = (value: unknown): value is Data => typeof value === 'object' && value !== null && !Array.isArray(value);
const isText = (value: unknown): value is string => typeof value === 'string';
const isMaybeText = (value: unknown) => value === undefined || isText(value);
const isTime = (value: unknown): value is string => isText(value) && !Number.isNaN(Date.parse(value));
const isCount = (value: unknown): value is number => Number.isInteger(value) && (value as number) >= 0;

const isEntry = (value: unknown): value is Entry =>
  isData(value) && isText(value.id) && isText(value.name);

const isEntryList = (value: unknown): value is Entry[] => Array.isArray(value) && value.every(isEntry);

const isPartList = (value: unknown): value is Part[] =>
  isEntryList(value) && value.every(part => isCount((part as Part).count) && (part as Part).count > 0);

const isItem = (value: unknown): value is Item =>
  isEntry(value) && isData(value) && isText(value.barcode) && isPartList(value.parts)
  && [value.branch_id, value.collection_id].every(isMaybeText);

const isChange = (value: unknown): value is StatusChange =>
  isData(value) && isText(value.status) && isTime(value.at) && isMaybeText(value.by);

const isTicket = (value: unknown): value is Ticket =>
  isData(value)
  && [value.id, value.title, value.description, value.item_id].every(isText)
  && (value.type === 'problem' || value.type === 'suggestion')
  && columnsFor(value.type).includes(value.status as string)
  && ['low', 'medium', 'high', 'urgent'].includes(value.priority as string)
  && [value.branch_id, value.collection_id, value.assigned_to].every(isMaybeText)
  && [value.created_at, value.updated_at].every(isTime)
  && [value.resolved_at, value.due_date].every(time => time === undefined || isTime(time))
  && (value.missing === undefined || isPartList(value.missing))
  && Array.isArray(value.history) && value.history.length > 0 && value.history.every(isChange);

/** Keeps what can be read, once each. */
const sift = <T extends { id: string }>(list: unknown[], isGood: (value: unknown) => value is T): T[] => {
  const seen = new Set<string>();
  return list.filter(isGood).filter(({ id }) => !seen.has(id) && seen.add(id));
};

/** Reads saved records or a backup file, from this release or an earlier one. */
export const readRecords = (text: string): Reading => {
  let data: unknown;
  try {
    data = JSON.parse(text.replace(/^\uFEFF/, ''));
  } catch {
    return { state: 'damaged' };
  }
  if (!isData(data) || !isCount(data.version) || data.version < 1 || !isData(data.library)) return { state: 'damaged' };
  if (data.version > FORMAT) return { state: 'newer' };
  for (let version = data.version + 1; version <= FORMAT; version += 1) data = UPGRADES[version](data as Data);

  const { library, tickets, unbacked, backed_up_at: backedUpAt, made_at: madeAt } = data as Data;
  const { name, branches, collections, staff, items } = library as Data;
  if (!isText(name) || !isEntryList(branches) || !isEntryList(collections) || !isEntryList(staff)
    || !Array.isArray(items) || !Array.isArray(tickets)) return { state: 'damaged' };

  const goodItems = sift(items, isItem);
  const goodTickets = sift(tickets, isTicket);
  return {
    state: 'ok',
    records: {
      library: { ...(library as unknown as Library), items: goodItems },
      tickets: goodTickets,
      unbacked: isCount(unbacked) ? unbacked : 0,
      ...(isTime(backedUpAt) && { backed_up_at: backedUpAt })
    },
    leftOut: items.length - goodItems.length + tickets.length - goodTickets.length,
    ...(isTime(madeAt) && { madeAt })
  };
};

export const writeRecords = (records: Records): string => JSON.stringify({ version: FORMAT, ...records });

/** The backup file: the setup, items, tickets and history, laid out so a person can read it. */
export const writeBackup = ({ library, tickets }: Records, now = new Date()): string =>
  JSON.stringify({
    about: 'A FlowTracker backup. To use it, open FlowTracker and choose Backup, then Restore a backup. '
      + 'It holds everything typed into tickets, so keep it where only library staff can open it.',
    version: FORMAT,
    made_at: now.toISOString(),
    library,
    tickets
  }, null, 2);

const two = (number: number) => String(number).padStart(2, '0');

/** Such as flowtracker-backup-hilltop-libraries-2026-12-31-1405.json, so that files sort by date. */
export const backupName = (library: Library, now = new Date()): string => {
  const name = library.name.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '').slice(0, 40);
  const day = [now.getFullYear(), two(now.getMonth() + 1), two(now.getDate())].join('-');
  return `flowtracker-backup-${name || 'library'}-${day}-${two(now.getHours())}${two(now.getMinutes())}.json`;
};

/** What a restore would take away: things here that the backup lacks, or holds an older copy of. */
export const lostByRestoring = (here: Records, backup: Records) => {
  const inBackup = new Map(backup.tickets.map(ticket => [ticket.id, ticket]));
  const itemsInBackup = new Set(backup.library.items.map(item => item.id));
  return {
    tickets: here.tickets.filter(ticket => !inBackup.has(ticket.id)).length,
    changes: here.tickets.filter(ticket => {
      const older = inBackup.get(ticket.id);
      return older && Date.parse(older.updated_at) < Date.parse(ticket.updated_at);
    }).length,
    items: here.library.items.filter(item => !itemsInBackup.has(item.id)).length
  };
};

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

/** Time for a reminder: something isn't in a backup, and the last one is a week old or never happened. */
export const isBackupDue = ({ library, tickets, unbacked, backed_up_at: last }: Records, now = new Date()): boolean =>
  unbacked > 0 && (last ? now.getTime() - Date.parse(last) >= WEEK_MS : tickets.length + library.items.length > 0);
