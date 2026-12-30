import { FC, ReactNode, createContext, useContext, useEffect, useMemo, useState } from 'react';
import { SAMPLE_LIBRARY, createSampleTickets } from '../data/sampleData';
import { SetupDraft, applySetup, choices } from '../services/library';
import { SetupStore, browserSetupStore } from '../services/setupStore';
import * as rules from '../services/tickets';
import type { Library, Ticket, TicketDetails } from '../types';

type BoardName = 'sample' | 'own';

interface LibraryContextValue {
  /** The board on screen: the invented sample, or the library's own. */
  board: BoardName;
  library: Library;
  tickets: Ticket[];
  /** The library's own setup, or null until someone fills in the form. */
  ownLibrary: Library | null;
  ownTickets: Ticket[];
  /** False if the browser refused to keep the setup. */
  setupKept: boolean;
  showBoard: (board: BoardName) => void;
  saveSetup: (draft: SetupDraft) => Promise<void>;
  /** The staff member recorded against new tickets and moves. There is no sign-in to say who it is. */
  workingAs: string;
  setWorkingAs: (staffId: string) => void;
  createTicket: (details: TicketDetails) => void;
  editTicket: (id: string, details: TicketDetails) => void;
  moveTicket: (id: string, status: string) => void;
}

const LibraryContext = createContext<LibraryContextValue | null>(null);

export const LibraryProvider: FC<{ children: ReactNode; store?: SetupStore }> = ({
  children,
  store = browserSetupStore
}) => {
  const [isReady, setIsReady] = useState(false);
  const [board, setBoard] = useState<BoardName>('sample');
  const [ownLibrary, setOwnLibrary] = useState<Library | null>(null);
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
  }, [store]);

  // Closing the tab would lose the library's own tickets, so have the browser ask first.
  const wouldLoseTickets = tickets.own.length > 0;
  useEffect(() => {
    if (!wouldLoseTickets) return;
    const ask = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', ask);
    return () => window.removeEventListener('beforeunload', ask);
  }, [wouldLoseTickets]);

  const value = useMemo((): LibraryContextValue => {
    const library = board === 'own' && ownLibrary ? ownLibrary : SAMPLE_LIBRARY;
    const workingAs = choices(library.staff).some(person => person.id === chosen[board]) ? chosen[board] : '';
    const by = workingAs || undefined;

    const change = (id: string, act: (ticket: Ticket) => Ticket) =>
      setTickets(all => ({ ...all, [board]: all[board].map(ticket => (ticket.id === id ? act(ticket) : ticket)) }));

    return {
      board,
      library,
      tickets: tickets[board],
      ownLibrary,
      ownTickets: tickets.own,
      setupKept,
      showBoard: setBoard,
      saveSetup: async draft => {
        const saved = applySetup(draft, ownLibrary, tickets.own);
        const kept = await store.save(saved).then(() => true, () => false);
        setSetupKept(kept);
        setOwnLibrary(saved);
        setBoard('own');
      },
      workingAs,
      setWorkingAs: staffId => setChosen(all => ({ ...all, [board]: staffId })),
      createTicket: details => {
        const ticket = rules.createTicket(details, by);
        setTickets(all => ({ ...all, [board]: [ticket, ...all[board]] }));
      },
      editTicket: (id, details) => change(id, ticket => rules.editTicket(ticket, details)),
      moveTicket: (id, status) => change(id, ticket => rules.moveTicket(ticket, status, by))
    };
  }, [board, ownLibrary, tickets, setupKept, chosen, store]);

  if (!isReady) return null;
  return <LibraryContext.Provider value={value}>{children}</LibraryContext.Provider>;
};

export const useLibrary = (): LibraryContextValue => {
  const value = useContext(LibraryContext);
  if (!value) throw new Error('useLibrary must be used inside LibraryProvider');
  return value;
};
