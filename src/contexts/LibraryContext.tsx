import { FC, ReactNode, createContext, useContext, useEffect, useMemo, useState } from 'react';
import { SAMPLE_LIBRARY, createSampleTickets } from '../data/sampleData';
import { CheckResult, carryEdit, recordCheck } from '../services/items';
import { SetupDraft, applySetup, choices } from '../services/library';
import { SetupStore, browserSetupStore } from '../services/setupStore';
import * as rules from '../services/tickets';
import type { Item, Library, Part, Ticket, TicketDetails } from '../types';

type BoardName = 'sample' | 'own';

interface LibraryContextValue {
  /** The board on screen: the invented sample, or the library's own. */
  board: BoardName;
  library: Library;
  tickets: Ticket[];
  /** The library's own setup, or null until someone fills in the form. */
  ownLibrary: Library | null;
  ownTickets: Ticket[];
  /** False if the browser refused to keep the setup or the item list. */
  setupKept: boolean;
  showBoard: (board: BoardName) => void;
  saveSetup: (draft: SetupDraft) => Promise<void>;
  /** The staff member recorded against new tickets and moves. There is no sign-in to say who it is. */
  workingAs: string;
  setWorkingAs: (staffId: string) => void;
  createTicket: (details: TicketDetails) => void;
  editTicket: (id: string, details: TicketDetails) => void;
  moveTicket: (id: string, status: string) => void;
  /** Adds an item, or replaces the one with the same id. */
  saveItem: (item: Item) => void;
  removeItem: (id: string) => void;
  /** Swaps in the library that an import worked out. */
  importLibrary: (library: Library) => void;
  /** Records everything missing from an item's box after a returns check. */
  checkReturn: (item: Item, missing: Part[]) => CheckResult;
}

const LibraryContext = createContext<LibraryContextValue | null>(null);

export const LibraryProvider: FC<{ children: ReactNode; store?: SetupStore }> = ({
  children,
  store = browserSetupStore
}) => {
  const [isReady, setIsReady] = useState(false);
  const [board, setBoard] = useState<BoardName>('sample');
  const [ownLibrary, setOwnLibrary] = useState<Library | null>(null);
  // The sample's items can be changed to try things out. The change lasts until the page reloads.
  const [sampleLibrary, setSampleLibrary] = useState(SAMPLE_LIBRARY);
  const [setupKept, setSetupKept] = useState(true);
  // Tickets live in memory only. Saving them waits on the shared folder test.
  const [tickets, setTickets] = useState(() => ({ sample: createSampleTickets(), own: [] as Ticket[] }));
  const [chosen, setChosen] = useState({ sample: SAMPLE_LIBRARY.staff[0].id, own: '' });

  useEffect(() => {
    store.load().catch(() => null).then(saved => {
      if (saved) {
        setOwnLibrary(saved);
        setBoard('own');
      }
      setIsReady(true);
    });
    // Keep up with other tabs, so that saving here can't undo what was saved there.
    return store.watch?.(() => {
      store.load().then(saved => saved && setOwnLibrary(saved), () => undefined);
    });
  }, [store]);

  // Closing the tab would lose the library's own work, so have the browser ask first.
  const wouldLoseWork = tickets.own.length > 0 || !setupKept;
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
    const library = board === 'own' && ownLibrary ? ownLibrary : sampleLibrary;
    const workingAs = choices(library.staff).some(person => person.id === chosen[board]) ? chosen[board] : '';
    const by = workingAs || undefined;

    const change = (id: string, act: (ticket: Ticket) => Ticket) =>
      setTickets(all => ({ ...all, [board]: all[board].map(ticket => (ticket.id === id ? act(ticket) : ticket)) }));

    const keepOwn = async (next: Library) => {
      setOwnLibrary(next);
      setSetupKept(await store.save(next).then(() => true, () => false));
    };

    const changeLibrary = (next: Library) => {
      if (board === 'own') void keepOwn(next);
      else setSampleLibrary(next);
    };

    return {
      board,
      library,
      tickets: tickets[board],
      ownLibrary,
      ownTickets: tickets.own,
      setupKept,
      showBoard: setBoard,
      saveSetup: async draft => {
        await keepOwn(applySetup(draft, ownLibrary, tickets.own));
        setBoard('own');
      },
      workingAs,
      setWorkingAs: staffId => setChosen(all => ({ ...all, [board]: staffId })),
      createTicket: details => {
        const ticket = rules.createTicket(details, by);
        setTickets(all => ({ ...all, [board]: [ticket, ...all[board]] }));
      },
      editTicket: (id, details) => change(id, ticket => rules.editTicket(ticket, details)),
      moveTicket: (id, status) => change(id, ticket => rules.moveTicket(ticket, status, by)),
      saveItem: item => {
        const before = library.items.find(other => other.id === item.id);
        changeLibrary({
          ...library,
          items: before ? library.items.map(other => (other === before ? item : other)) : [...library.items, item]
        });
        if (before) setTickets(all => ({ ...all, [board]: carryEdit(all[board], before, item) }));
      },
      removeItem: id => changeLibrary({ ...library, items: library.items.filter(item => item.id !== id) }),
      importLibrary: changeLibrary,
      checkReturn: (item, missing) => {
        const result = recordCheck(tickets[board], item, missing, by);
        setTickets(all => ({ ...all, [board]: result.tickets }));
        return result;
      }
    };
  }, [board, ownLibrary, sampleLibrary, tickets, setupKept, chosen, store]);

  if (!isReady) return null;
  return <LibraryContext.Provider value={value}>{children}</LibraryContext.Provider>;
};

export const useLibrary = (): LibraryContextValue => {
  const value = useContext(LibraryContext);
  if (!value) throw new Error('useLibrary must be used inside LibraryProvider');
  return value;
};
