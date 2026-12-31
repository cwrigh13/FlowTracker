import { FC, ReactNode, createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { SAMPLE_LIBRARY, createSampleTickets } from '../data/sampleData';
import { CheckResult, carryEdit, recordCheck } from '../services/items';
import { planImport } from '../services/itemSheet';
import { SetupDraft, applySetup, changesFrom, choices } from '../services/library';
import { Edit, RecordStore, SaveError, browserStore } from '../services/recordStore';
import * as rules from '../services/tickets';
import type { Item, Library, Part, Records, Ticket, TicketDetails } from '../types';

type BoardName = 'sample' | 'own';

/** Why saved records can't be opened: a later release saved them, or they are damaged. */
export type Locked = 'newer' | 'damaged';

/** Why the last change wasn't made. */
export type Problem = SaveError['reason'];

/**
 * A change shows on screen only once it is saved. If it can't be, the function answers false, nothing
 * changes, and `problem` says why.
 */
type Saving = Promise<boolean>;

interface LibraryContextValue {
  /** The board on screen: the invented sample, or the library's own. */
  board: BoardName;
  library: Library;
  tickets: Ticket[];
  /** The library's own records, or null until someone fills in the setup form or restores a backup. */
  own: Records | null;
  /** True if this browser won't save anything, so the library's records last only until the page closes. */
  inMemory: boolean;
  locked: Locked | null;
  problem: Problem | null;
  clearProblem: () => void;
  showBoard: (board: BoardName) => void;
  /** `opened` is the library as it was when the form opened. */
  saveSetup: (draft: SetupDraft, opened: Library | null) => Saving;
  /** The staff member recorded against new tickets and moves. There is no sign-in to say who it is. */
  workingAs: string;
  setWorkingAs: (staffId: string) => void;
  createTicket: (details: TicketDetails) => Saving;
  editTicket: (id: string, changes: Partial<TicketDetails>) => Saving;
  moveTicket: (id: string, status: string) => Saving;
  /** Adds an item, or changes one that was edited. `opened` is the item before the edit. */
  saveItem: (item: Item, opened?: Item) => Saving;
  removeItem: (id: string) => Saving;
  /** Imports a spreadsheet that planImport has already checked. */
  importItems: (sheet: string) => Saving;
  /** Records everything missing from an item's box after a returns check. Answers null if it wasn't saved. */
  checkReturn: (item: Item, missing: Part[]) => Promise<CheckResult | null>;
  /** Notes that a backup was taken, and answers with exactly the records to put in it. */
  takeBackup: () => Promise<Records | null>;
  restore: (records: Records) => Saving;
  store: RecordStore;
}

const LibraryContext = createContext<LibraryContextValue | null>(null);

const nothingYet: Records = {
  library: { name: '', branches: [], collections: [], staff: [], items: [] }, tickets: [], unbacked: 0
};

export const LibraryProvider: FC<{ children: ReactNode; store?: RecordStore }> = ({ children, store = browserStore }) => {
  const [isReady, setIsReady] = useState(false);
  const [board, setBoard] = useState<BoardName>('sample');
  const [own, setOwn] = useState<Records | null>(null);
  const [locked, setLocked] = useState<Locked | null>(null);
  const [inMemory, setInMemory] = useState(false);
  const [problem, setProblem] = useState<Problem | null>(null);
  // The sample can be changed to try things out. It is never saved, and never mixed with the library's own.
  const [sample, setSample] = useState<Records>(() => ({
    library: SAMPLE_LIBRARY, tickets: createSampleTickets(), unbacked: 0
  }));
  const [chosen, setChosen] = useState({ sample: SAMPLE_LIBRARY.staff[0].id, own: '' });
  // The newest of each, for a change that starts before the last one has reached the screen.
  const latest = useRef({ own, sample, inMemory });

  const showOwn = useCallback((records: Records) => {
    latest.current.own = records;
    setOwn(records);
    setLocked(null);
  }, []);

  useEffect(() => {
    let isCurrent = true;
    store.load().catch(() => ({ state: 'empty' as const })).then(found => {
      if (!isCurrent) return;
      if (found.state === 'ok') showOwn(found.records);
      else if (found.state !== 'empty') setLocked(found.state);
      if (found.state !== 'empty') setBoard('own');
      setIsReady(true);
    });
    // Keep up with other tabs. If one of them cleared everything, this tab still has a copy worth keeping.
    const stop = store.watch?.(() => {
      store.load().then(found => {
        if (isCurrent && found.state === 'ok' && !latest.current.inMemory) showOwn(found.records);
      }, () => undefined);
    });
    return () => {
      isCurrent = false;
      stop?.();
    };
  }, [store, showOwn]);

  // With nothing saved, closing the tab would lose the library's work, so have the browser ask first.
  const wouldLoseWork = inMemory && !!own && own.unbacked > 0;
  useEffect(() => {
    if (!wouldLoseWork) return;
    const ask = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', ask);
    return () => window.removeEventListener('beforeunload', ask);
  }, [wouldLoseWork]);

  const value = useMemo((): LibraryContextValue => {
    const { library, tickets } = board === 'own' && own ? own : sample;
    const workingAs = choices(library.staff).some(person => person.id === chosen[board]) ? chosen[board] : '';
    const by = workingAs || undefined;

    /** Saves the library's own records, or keeps them in memory if this browser has never saved any. */
    const keep = async (save: () => Promise<Records>, unsaved: () => Records): Saving => {
      setProblem(null);
      if (!latest.current.inMemory) {
        try {
          showOwn(await save());
          return true;
        } catch (error) {
          const reason = error instanceof SaveError ? error.reason : 'refused';
          // Once records are saved here, a change is saved with them or not made at all.
          if (latest.current.own || reason !== 'refused') {
            setProblem(reason);
            return false;
          }
          latest.current.inMemory = true;
          setInMemory(true);
        }
      }
      showOwn(unsaved());
      return true;
    };

    const changeOwn = (edit: Edit) =>
      keep(() => store.change(edit, latest.current.own), () => edit(latest.current.own));

    /** Makes a change to the board on screen. */
    const change = async (edit: (records: Records) => Records): Saving => {
      if (board === 'sample') {
        latest.current.sample = edit(latest.current.sample);
        setSample(latest.current.sample);
        return true;
      }
      return changeOwn(records => {
        const before = records ?? nothingYet;
        const after = edit(before);
        const isSame = after.library === before.library && after.tickets === before.tickets;
        return isSame ? before : { ...after, unbacked: before.unbacked + 1 };
      });
    };

    const changeTickets = (edit: (tickets: Ticket[]) => Ticket[]) =>
      change(records => ({ ...records, tickets: edit(records.tickets) }));

    const changeOne = (id: string, edit: (ticket: Ticket) => Ticket) =>
      changeTickets(all => {
        const next = all.map(ticket => (ticket.id === id ? edit(ticket) : ticket));
        return next.some((ticket, index) => ticket !== all[index]) ? next : all;
      });

    return {
      board,
      library,
      tickets,
      own,
      inMemory,
      locked,
      problem,
      clearProblem: () => setProblem(null),
      showBoard: next => {
        setProblem(null);
        setBoard(next);
      },
      saveSetup: async (draft, opened) => {
        const isFirst = !latest.current.own;
        const saved = await changeOwn(records => ({
          ...(records ?? nothingYet),
          library: applySetup(draft, records?.library ?? null, records?.tickets ?? [], opened),
          unbacked: (records?.unbacked ?? 0) + 1
        }));
        if (saved) setBoard('own');
        if (saved && isFirst) store.protect?.();
        return saved;
      },
      workingAs,
      setWorkingAs: staffId => setChosen(all => ({ ...all, [board]: staffId })),
      createTicket: details => {
        const ticket = rules.createTicket(details, by);
        return changeTickets(all => [ticket, ...all]);
      },
      editTicket: (id, changes) =>
        changeOne(id, ticket => (Object.keys(changes).length > 0 ? rules.editTicket(ticket, changes) : ticket)),
      moveTicket: (id, status) => changeOne(id, ticket => rules.moveTicket(ticket, status, by)),
      saveItem: (item, opened) =>
        change(records => {
          const { items } = records.library;
          const before = items.find(other => other.id === item.id);
          if (!before) return { ...records, library: { ...records.library, items: [...items, item] } };
          const after = { ...before, ...changesFrom(opened ?? before, item) };
          return {
            ...records,
            library: { ...records.library, items: items.map(other => (other === before ? after : other)) },
            tickets: carryEdit(records.tickets, before, after)
          };
        }),
      removeItem: id =>
        change(records => ({
          ...records,
          library: { ...records.library, items: records.library.items.filter(item => item.id !== id) }
        })),
      importItems: sheet => change(records => ({ ...records, library: planImport(sheet, records.library).library })),
      checkReturn: async (item, missing) => {
        const now = new Date();
        let result: CheckResult | null = null;
        const saved = await changeTickets(all => {
          result = recordCheck(all, item, missing, by, now);
          return result.tickets;
        });
        return saved ? result : null;
      },
      takeBackup: async () => {
        // If the note can't be saved, the backup matters all the more, so hand over the records anyway.
        let taken = latest.current.own;
        const isNoted = await changeOwn(records => {
          taken = records ?? nothingYet;
          return { ...taken, backed_up_at: new Date().toISOString(), unbacked: 0 };
        });
        if (!isNoted) setProblem(null);
        return taken;
      },
      restore: async records => {
        const restored = await keep(() => store.replace(records), () => records);
        if (restored) {
          setBoard('own');
          store.protect?.();
        }
        return restored;
      },
      store
    };
  }, [board, own, sample, inMemory, locked, problem, chosen, store, showOwn]);

  if (!isReady) return null;
  return <LibraryContext.Provider value={value}>{children}</LibraryContext.Provider>;
};

export const useLibrary = (): LibraryContextValue => {
  const value = useContext(LibraryContext);
  if (!value) throw new Error('useLibrary must be used inside LibraryProvider');
  return value;
};
