import { ChangeEvent, FC, ReactNode, useEffect, useRef, useState } from 'react';
import { useLibrary } from '../contexts/LibraryContext';
import { download, readFile } from '../services/files';
import { Reading, backupName, lostByRestoring, readRecords, writeBackup } from '../services/records';
import { count, dateAndTime, list } from '../services/words';
import type { Records } from '../types';
import { DemoWarning } from './DemoWarning';
import { fieldLabel, plainButton, primaryButton, quietButton } from './styles';

type Found = Extract<Reading, { state: 'ok' }>;

const contents = ({ library, tickets }: Records): string =>
  `${count(library.items.length, 'item')} and ${count(tickets.length, 'ticket')}`;

const Section: FC<{ title: string; children: ReactNode }> = ({ title, children }) => (
  <section className="space-y-3 border-t border-gray-200 pt-6 text-sm text-gray-600">
    <h2 className="text-base font-semibold text-gray-900">{title}</h2>
    {children}
  </section>
);

const NOT_COVERED = [
  'Other computers can’t see these records. The same backup restored on two computers makes two separate copies.',
  'Anyone who uses this browser can read and change everything. There is no password, so don’t use a public computer.',
  'A private or incognito window forgets everything when you close it.',
  'Safari can clear the records if nobody opens FlowTracker during a week of using Safari. Chrome, Edge and Firefox don’t do this.'
];

/** Shown in place of the board when the saved records can't be opened. */
const LockedNotice: FC = () => {
  const { locked, store } = useLibrary();
  const [failed, setFailed] = useState(false);

  const rescue = async () => {
    const text = await store.raw().catch(() => null);
    setFailed(!text);
    if (text) download('flowtracker-damaged-records.json', 'application/json', text);
  };

  return (
    <div role="alert" className="space-y-3 rounded-md bg-amber-50 p-4 text-sm text-amber-800">
      {locked === 'newer' ? (
        <>
          <p>
            <strong className="font-semibold">Your library’s records were saved by a newer version of FlowTracker.</strong>{' '}
            Reload the page to get that version. Your records haven’t been touched.
          </p>
          <button type="button" onClick={() => window.location.reload()} className={plainButton}>Reload the page</button>
        </>
      ) : (
        <>
          <p>
            <strong className="font-semibold">FlowTracker can’t read some or all of the records saved in this browser.</strong>{' '}
            They haven’t been touched. Download a copy of them first. Then restore your latest backup, or try restoring that
            copy, which brings back whatever can still be read.
          </p>
          <button type="button" onClick={rescue} className={plainButton}>Download the damaged records</button>
          {failed && <p>There was nothing to download.</p>}
        </>
      )}
    </div>
  );
};

const RestorePreview: FC<{ found: Found; onRestore: () => void; onCancel: () => void }> = ({ found, onRestore, onCancel }) => {
  const { own } = useLibrary();
  const { records, leftOut, madeAt } = found;
  const heading = useRef<HTMLParagraphElement>(null);
  useEffect(() => heading.current?.focus(), []);

  const lost = own && lostByRestoring(own, records);
  const notInBackup = lost ? [
    lost.tickets > 0 && count(lost.tickets, 'ticket'),
    lost.items > 0 && count(lost.items, 'item'),
    lost.changes > 0 && `newer changes to ${count(lost.changes, 'ticket')}`
  ].filter((words): words is string => !!words) : [];

  return (
    <div className="space-y-3 rounded-lg border border-gray-200 bg-white p-4">
      <p ref={heading} tabIndex={-1} className="break-words text-base font-medium text-gray-900 focus:outline-none">
        {records.library.name}: {contents(records)}
      </p>
      {madeAt && <p>Backed up {dateAndTime(madeAt)}.</p>}
      {leftOut > 0 && (
        <p className="rounded-md bg-amber-50 p-3 text-amber-800">
          {leftOut === 1 ? '1 item or ticket' : `${leftOut} items or tickets`} in the file can’t be read, and will be left out.
        </p>
      )}
      {own && (
        <div className="rounded-md bg-amber-50 p-3 text-amber-800">
          <p>
            This replaces what is here now: {own.library.name}, with {contents(own)}.
          </p>
          {notInBackup.length > 0 && (
            <p className="mt-1 font-medium">Here but not in the backup: {list(notInBackup)}.</p>
          )}
        </div>
      )}
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={onRestore} className={primaryButton}>
          {own ? 'Replace what is here' : 'Restore this backup'}
        </button>
        <button type="button" onClick={onCancel} className={plainButton}>Cancel</button>
      </div>
    </div>
  );
};

/** Downloads and restores backups, and says plainly what saving in one browser doesn't cover. */
export const Backup: FC<{ onBack: () => void }> = ({ onBack }) => {
  const { own, locked, inMemory, takeBackup, restore, store } = useLibrary();
  const [message, setMessage] = useState('');
  const [problem, setProblem] = useState('');
  const [found, setFound] = useState<Found | null>(null);
  const [setAside, setSetAside] = useState<Records | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const isLocked = !!locked && !own;

  useEffect(() => heading.current?.focus(), []);

  useEffect(() => {
    let isCurrent = true;
    store.setAside().then(records => isCurrent && setSetAside(records), () => undefined);
    return () => { isCurrent = false; };
  }, [store, own]);

  const say = (text: string) => {
    setMessage(text);
    setProblem('');
    setFound(null);
    setIsDeleting(false);
  };

  const backUp = async () => {
    const records = await takeBackup();
    if (!records) return;
    const name = backupName(records.library);
    download(name, 'application/json', writeBackup(records));
    say(`Look for ${name} in your downloads. Then copy it somewhere off this computer, such as a staff network drive.`);
  };

  const handleFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const input = event.target;
    const file = input.files?.[0];
    if (!file) return;
    say('');
    const text = await readFile(file).then(bytes => new TextDecoder().decode(bytes), () => '');
    const reading = readRecords(text);
    if (reading.state === 'ok') setFound(reading);
    else {
      setProblem(reading.state === 'newer'
        ? 'That backup came from a newer version of FlowTracker. Reload this page to get it, then try again. Nothing here has changed.'
        : 'That file isn’t a FlowTracker backup, or it is damaged. Nothing here has changed.');
    }
    input.value = ''; // So the same file can be chosen again.
  };

  const putIn = async (records: Records) => {
    const isRestored = await restore(records);
    if (isRestored) say(`Restored ${records.library.name}, with ${contents(records)}.`);
    heading.current?.focus();
  };

  return (
    <main className="mx-auto w-full max-w-xl flex-1 space-y-6 p-4 sm:p-6 lg:py-8">
      <button type="button" onClick={onBack} className={plainButton}>
        {isLocked ? 'See the sample board' : 'Back to the board'}
      </button>
      <div>
        <h1 ref={heading} tabIndex={-1} className="text-xl font-semibold tracking-tight text-gray-900 focus:outline-none">Backup</h1>
        {own && (
          <p className="mt-1 text-sm text-gray-600">
            {inMemory
              ? 'This browser isn’t saving anything. Download a backup before you reload or close the page, or your library’s records are gone.'
              : 'Your library’s records are saved in this browser, on this computer only. If the browser’s data is cleared or the computer fails, a backup is the only way to get them back.'}
          </p>
        )}
      </div>

      <DemoWarning />
      {isLocked && <LockedNotice />}

      <div role="status">
        {message && <p className="break-words rounded-md bg-green-50 p-3 text-sm text-green-800">{message}</p>}
      </div>

      {own && (
        <Section title="Download a backup">
          <p>
            {contents(own)} here.{' '}
            {own.backed_up_at ? `Last backup: ${dateAndTime(own.backed_up_at)}.` : 'No backup yet.'}
            {own.backed_up_at && own.unbacked > 0 && ` ${count(own.unbacked, 'change')} since then.`}
          </p>
          <p>
            One file holds the setup, items, tickets and their history. It includes anything typed about borrowers, so keep it
            where only library staff can open it.
          </p>
          <button type="button" onClick={backUp} className={primaryButton}>Download a backup</button>
        </Section>
      )}

      {locked !== 'newer' && (
        <Section title="Restore a backup">
          {found ? <RestorePreview found={found} onRestore={() => putIn({ ...found.records, backed_up_at: found.madeAt })} onCancel={() => { say(''); heading.current?.focus(); }} /> : (
            <>
              <p>
                {own
                  ? 'A backup replaces everything here. It doesn’t add to it. You see what is in the file before anything changes.'
                  : 'You see what is in the file before anything changes.'}
              </p>
              {problem && <p role="alert" className="rounded-md bg-red-50 p-3 text-red-700">{problem}</p>}
              <div>
                <label htmlFor="backup-file" className={fieldLabel}>Choose a backup file</label>
                <input
                  id="backup-file"
                  type="file"
                  accept=".json,application/json"
                  onChange={handleFile}
                  className="w-full min-w-0 text-sm text-gray-600 file:mr-3 file:cursor-pointer file:rounded-lg file:border file:border-solid file:border-gray-300 file:bg-white file:px-3.5 file:py-2 file:text-sm file:font-medium file:text-gray-800"
                />
              </div>
            </>
          )}
          {setAside && !found && (
            <div className="rounded-md bg-gray-100 p-3 text-gray-700">
              <p className="break-words">
                The last restore replaced {setAside.library.name}, with {contents(setAside)}. This browser still has a copy.
              </p>
              <div className="mt-2 flex flex-wrap items-center gap-1">
                {isDeleting ? (
                  <>
                    <button
                      type="button"
                      onClick={async () => {
                        await store.forgetSetAside();
                        setSetAside(null);
                        say('The copy is deleted.');
                        heading.current?.focus();
                      }}
                      className={plainButton}
                    >
                      Delete it for good
                    </button>
                    <button
                      type="button"
                      autoFocus
                      onClick={() => { setIsDeleting(false); heading.current?.focus(); }}
                      className={quietButton}
                    >
                      Keep it
                    </button>
                  </>
                ) : (
                  <>
                    <button type="button" onClick={() => putIn(setAside)} className={plainButton}>Swap it back in</button>
                    <button type="button" onClick={() => setIsDeleting(true)} className={quietButton}>Delete the copy</button>
                  </>
                )}
              </div>
            </div>
          )}
        </Section>
      )}

      <Section title="What saving in one browser doesn’t cover">
        <ul className="list-disc space-y-2 pl-5">
          {NOT_COVERED.map(point => <li key={point}>{point}</li>)}
        </ul>
      </Section>
    </main>
  );
};
