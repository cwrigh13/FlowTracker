import { FC, useEffect, useState } from 'react';
import { Backup } from './components/Backup';
import { Board } from './components/Board';
import { isDemo } from './components/DemoWarning';
import { HelpDialog } from './components/HelpDialog';
import { Items } from './components/Items';
import { Reports } from './components/Reports';
import { SaveProblem } from './components/SaveProblem';
import { SetupForm } from './components/SetupForm';
import { WorkingAs } from './components/WorkingAs';
import { linkButton, quietButton } from './components/styles';
import { useLibrary } from './contexts/LibraryContext';
import { isBackupDue } from './services/records';
import { daysSince } from './services/words';

const SCREENS = ['items', 'setup', 'reports', 'backup'] as const;
type Screen = 'board' | (typeof SCREENS)[number];

const screenInAddress = (): Screen => {
  const name = window.location.hash.slice(1);
  return SCREENS.find(screen => screen === name) ?? 'board';
};

/** Keeps the screen in the address (#items, #reports) so the browser's Back button works. */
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

/** Says which board this is, whether it is saved, and when it needs a backup. */
const Notice: FC<{ goTo: (screen: Screen) => void }> = ({ goTo }) => {
  const { board, own, inMemory, locked, showBoard } = useLibrary();
  const link = (label: string, onClick: () => void) =>
    <button type="button" onClick={onClick} className={linkButton}>{label}</button>;

  const isDue = inMemory || (!!own && isBackupDue(own));
  const isUrgent = board === 'sample' || isDemo() || isDue;
  return (
    <div className={`border-b px-4 py-2.5 text-center text-sm ${
      isUrgent ? 'border-amber-200 bg-amber-50 text-amber-800' : 'border-gray-200 bg-white text-gray-600'
    }`}>
      {board === 'sample' ? (
        <>
          This is a sample board with made-up tickets. Nothing you change is saved.{' '}
          {own ? link(`Open ${own.library.name}`, () => showBoard('own'))
            : locked ? link('Go to your library’s records', () => showBoard('own'))
            : <>{link('Set up your library', () => goTo('setup'))} or {link('restore a backup', () => goTo('backup'))}.</>}
        </>
      ) : own && (
        <>
          {isDemo() && <><strong className="font-semibold">Demo only: don’t keep real records here.</strong>{' '}</>}
          {inMemory ? (
            <>
              <strong className="font-semibold">This browser isn’t saving anything.</strong>{' '}
              Your setup, items and tickets disappear when you reload or close this page.
            </>
          ) : (
            <>
              Saved in this browser only.{' '}
              <span className={isDue ? 'font-semibold' : ''}>
                {own.backed_up_at ? `Last backup: ${daysSince(own.backed_up_at)}.` : 'No backup yet.'}
              </span>
            </>
          )}{' '}
          {isDue && <>{link('Back up now', () => goTo('backup'))} or </>}
          {link(isDue ? 'see the sample board' : 'See the sample board', () => showBoard('sample'))}
        </>
      )}
    </div>
  );
};

const Screens: FC = () => {
  const { board, own, locked, library, showBoard } = useLibrary();
  const [screen, goTo] = useScreen();
  const [isHelpOpen, setIsHelpOpen] = useState(false);

  // Records that can't be opened must not be hidden behind the sample, or set up over the top of.
  const isStuck = !!locked && !own && (board === 'own' || screen === 'setup');
  const leave = () => {
    if (isStuck) showBoard('sample');
    goTo('board');
  };

  if (isStuck || screen === 'backup') return <Backup onBack={leave} />;
  if (screen === 'setup') return <SetupForm onDone={() => goTo('board')} />;
  if (screen === 'items') return <Items key={board} onBack={() => goTo('board')} />;
  if (screen === 'reports') return <Reports onBack={() => goTo('board')} />;

  return (
    <div className="flex min-h-screen flex-col">
      <Notice goTo={goTo} />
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
            <WorkingAs />
            <button type="button" onClick={() => goTo('items')} className={quietButton}>Items</button>
            <button type="button" onClick={() => goTo('reports')} className={quietButton}>Reports</button>
            {board === 'own' && (
              <>
                <button type="button" onClick={() => goTo('backup')} className={quietButton}>Backup</button>
                <button type="button" onClick={() => goTo('setup')} className={quietButton}>Setup</button>
              </>
            )}
            <button type="button" onClick={() => setIsHelpOpen(true)} className={quietButton}>Help</button>
          </div>
        </header>
        <Board key={board} onCheckReturn={() => goTo('items')} />
      </div>
      <footer className="border-t border-gray-200 px-6 py-3 text-xs text-gray-500">
        FlowTracker is free, open source and still new. It saves in one browser only, so keep your own backups.
      </footer>
      {isHelpOpen && <HelpDialog onClose={() => setIsHelpOpen(false)} />}
    </div>
  );
};

const App: FC = () => (
  <>
    <Screens />
    <SaveProblem />
  </>
);

export default App;
