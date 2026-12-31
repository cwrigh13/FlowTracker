import { describe, expect, it } from 'vitest';
import { SAMPLE_LIBRARY, createSampleTickets } from '../../data/sampleData';
import {
  FORMAT, backupName, isBackupDue, lostByRestoring, readRecords, writeBackup, writeRecords
} from '../../services/records';
import type { Records, Ticket } from '../../types';

const now = new Date('2026-12-31T02:00:00Z');
const records: Records = {
  library: SAMPLE_LIBRARY, tickets: createSampleTickets(now), unbacked: 4, backed_up_at: '2026-12-30T00:00:00.000Z'
};
const plain = <T,>(value: T): T => JSON.parse(JSON.stringify(value));
const backup = (changes: object) => JSON.stringify({ ...JSON.parse(writeBackup(records, now)), ...changes });

describe('readRecords', () => {
  it('reads back everything that was saved', () => {
    expect(readRecords(writeRecords(records))).toEqual({ state: 'ok', records: plain(records), leftOut: 0 });
  });

  it('reads the setup, items, tickets and history from a backup, with when it was made', () => {
    expect(readRecords(writeBackup(records, now))).toEqual({
      state: 'ok', records: plain({ library: records.library, tickets: records.tickets, unbacked: 0 }),
      leftOut: 0, madeAt: now.toISOString()
    });
  });

  it('reads a backup that Windows Notepad has saved again', () => {
    expect(readRecords(`\uFEFF${writeBackup(records)}`)).toMatchObject({ state: 'ok', leftOut: 0 });
  });

  it('opens setups from before tickets, and before items, were saved', () => {
    const { items, ...setup } = SAMPLE_LIBRARY;
    const old = readRecords(JSON.stringify({ version: 1, library: { ...setup, items } }));
    expect(old).toMatchObject({ state: 'ok', leftOut: 0, records: { library: SAMPLE_LIBRARY, tickets: [] } });
    expect(readRecords(JSON.stringify({ version: 1, library: setup }))).toMatchObject({
      state: 'ok', records: { library: { name: 'Sample Library', items: [] }, tickets: [] }
    });
  });

  it('leaves a later release’s records alone', () => {
    expect(readRecords(backup({ version: FORMAT + 1 }))).toEqual({ state: 'newer' });
  });

  it.each([
    ['nothing', ''], ['a cut-off file', writeBackup(records).slice(0, -200)], ['a spreadsheet', 'Barcode,Name\nA,B'],
    ['another program’s file', '{"name":"x"}'], ['a list', '[]'], ['null', 'null'], ['no version', backup({ version: null })],
    ['no tickets', backup({ tickets: undefined })], ['broken branches', backup({ library: { ...SAMPLE_LIBRARY, branches: [1] } })]
  ])('says it is damaged when given %s', (_, text) => {
    expect(readRecords(text)).toEqual({ state: 'damaged' });
  });

  it.each<[string, object]>([
    ['a column that does not exist', { status: 'Lost' }], ['no history', { history: [] }], ['no date', { created_at: 'soon' }],
    ['a strange priority', { priority: 'huge' }], ['a name that is not text', { assigned_to: { a: 1 } }],
    ['a part with no count', { missing: [{ id: 'p', name: 'Lid', count: 0 }] }]
  ])('counts a ticket with %s, and keeps the rest', (_, fault) => {
    const [first, ...rest] = records.tickets;
    const reading = readRecords(backup({ tickets: [{ ...first, ...fault }, ...rest] }));
    expect(reading).toMatchObject({ state: 'ok', leftOut: 1 });
    expect(reading.state === 'ok' && reading.records.tickets).toHaveLength(rest.length);
  });

  it('takes the same ticket once', () => {
    expect(readRecords(backup({ tickets: [records.tickets[0], records.tickets[0]] }))).toMatchObject({ leftOut: 1 });
  });
});

describe('backups', () => {
  it('are named after the library and the time, in any language', () => {
    const at = new Date(2026, 11, 31, 9, 5);
    expect(backupName({ ...SAMPLE_LIBRARY, name: 'Hill/top & Café Libraries' }, at))
      .toBe('flowtracker-backup-hill-top-café-libraries-2026-12-31-0905.json');
    expect(backupName({ ...SAMPLE_LIBRARY, name: '???' }, at)).toBe('flowtracker-backup-library-2026-12-31-0905.json');
  });

  it('are due after a week with changes, or straight away if there has never been one', () => {
    const last = '2026-12-24T02:00:00.000Z';
    expect(isBackupDue({ ...records, backed_up_at: last }, now)).toBe(true);
    expect(isBackupDue({ ...records, backed_up_at: last, unbacked: 0 }, now)).toBe(false);
    expect(isBackupDue(records, now)).toBe(false);
    expect(isBackupDue({ ...records, backed_up_at: undefined }, now)).toBe(true);
    const empty = { library: { ...SAMPLE_LIBRARY, items: [] }, tickets: [], unbacked: 1 };
    expect(isBackupDue(empty, now)).toBe(false);
  });

  it('are compared with what is here before a restore', () => {
    const [first, second, ...rest] = records.tickets;
    const later: Ticket = { ...second, updated_at: '2027-01-01T00:00:00.000Z' };
    const old = { ...records, library: { ...SAMPLE_LIBRARY, items: SAMPLE_LIBRARY.items.slice(3) }, tickets: [second, ...rest] };
    expect(lostByRestoring({ ...records, tickets: [first, later, ...rest] }, old)).toEqual({ tickets: 1, changes: 1, items: 3 });
  });
});
