import { FC, useEffect, useState } from 'react';
import { Board } from './components/Board';
import { HelpDialog } from './components/HelpDialog';
import { Reports } from './components/Reports';
import { SetupForm } from './components/SetupForm';
import { linkButton, quietButton } from './components/styles';
import { useLibrary } from './contexts/LibraryContext';
import { choices, labelOf } from './services/library';

type Screen = 'board' | 'setup' | 'reports';

const screenInAddress = (): Screen => {
  const name = window.location.hash.slice(1);
  return name === 'setup' || name === 'reports' ? name : 'board';
};

/** Keeps the screen in the address (#setup, #reports) so the browser's Back button works. */
const useScreen = (): [Screen, (screen: Screen) => void] => {
  const [screen, setScreen] = useState(screenInAddress);
  useEffect(() => {
    const update = () => setScreen(screenInAddress());
    window.addEventListener('hashchange', update);
    return () => window.removeEventListener('hashchange', update);
  }, []);
  return [screen, next => {
    window.location.hash = next === 'board' ? '' : next;
    setScreen(next);
    window.scrollTo?.(0, 0);
  }];
};

/** Says which board this is and what will be lost, on every visit. */
const Notice: FC<{ onSetup: () => void }> = ({ onSetup }) => {
  const { board, ownLibrary, setupKept, showBoard } = useLibrary();
  return (
    <div className="border-b border-amber-200 bg-amber-50 px-4 py-2.5 text-center text-sm text-amber-800">
      {board === 'sample' ? (
        <>
          This is a sample board with made-up tickets. Nothing you change is saved.{' '}
          {ownLibrary
            ? <button type="button" onClick={() => showBoard('own')} className={linkButton}>Open {ownLibrary.name}</button>
            : <button type="button" onClick={onSetup} className={linkButton}>Set up your library</button>}
        </>
      ) : (
        <>
          <strong className="font-semibold">
            {setupKept ? 'Tickets aren’t saved yet.' : 'This browser won’t keep your setup or your tickets.'}
          </strong>{' '}
          They disappear when you reload or close this page.{' '}
          <button type="button" onClick={() => showBoard('sample')} className={linkButton}>See the sample board</button>
        </>
      )}
    </div>
  );
};

const App: FC = () => {
  const { board, library, workingAs, setWorkingAs } = useLibrary();
  const [screen, goTo] = useScreen();
  const [isHelpOpen, setIsHelpOpen] = useState(false);
  const staff = choices(library.staff);

  if (screen === 'setup') return <SetupForm onDone={() => goTo('board')} />;
  if (screen === 'reports') return <Reports onBack={() => goTo('board')} />;

  return (
    <div className="flex min-h-screen flex-col">
      <Notice onSetup={() => goTo('setup')} />
      <div className="flex-1 p-4 sm:p-6 lg:px-8">
        <header className="mb-6 flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <span aria-hidden="true" className="flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-lg bg-accent-600 shadow-sm">
              <svg viewBox="0 0 16 16" className="h-4 w-4 text-white" fill="currentColor">
                <rect x="2" y="2.5" width="3" height="11" rx="1" />
                <rect x="6.5" y="2.5" width="3" height="7" rx="1" />
                <rect x="11" y="2.5" width="3" height="9" rx="1" />
              </svg>
            </span>
            <h1 className="min-w-0 break-words text-lg font-semibold leading-tight tracking-tight text-gray-900">
              {library.name}
              <span className="block text-xs font-normal text-gray-500">FlowTracker</span>
            </h1>
          </div>
          <div className="flex flex-wrap items-center gap-1 text-sm">
            {staff.length > 0 && (
              <label className="mr-1 flex items-center gap-2 text-gray-600">
                Working as
                <select
                  value={workingAs}
                  onChange={event => setWorkingAs(event.target.value)}
                  className="max-w-[11rem] rounded-md border border-gray-300 bg-white px-2 py-1.5 text-sm text-gray-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                >
                  <option value="">Nobody chosen</option>
                  {staff.map(person => <option key={person.id} value={person.id}>{labelOf(person)}</option>)}
                </select>
              </label>
            )}
            <button type="button" onClick={() => goTo('reports')} className={quietButton}>Reports</button>
            {board === 'own' && <button type="button" onClick={() => goTo('setup')} className={quietButton}>Setup</button>}
            <button type="button" onClick={() => setIsHelpOpen(true)} className={quietButton}>Help</button>
          </div>
        </header>
        <Board key={board} />
      </div>
      <footer className="border-t border-gray-200 px-6 py-3 text-xs text-gray-500">
        FlowTracker is a free, open source prototype. Don’t rely on it for real library records yet.
      </footer>
      {isHelpOpen && <HelpDialog onClose={() => setIsHelpOpen(false)} />}
    </div>
  );
};

export default App;
