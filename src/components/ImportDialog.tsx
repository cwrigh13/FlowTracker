import { ChangeEvent, FC, useEffect, useRef, useState } from 'react';
import { useLibrary } from '../contexts/LibraryContext';
import { partList } from '../services/items';
import { ImportPlan, decodeSheet, planImport } from '../services/itemSheet';
import { nameOf } from '../services/library';
import { Dialog } from './Dialog';
import { field, fieldLabel, plainButton, primaryButton } from './styles';

const SHOWN = 5;

const count = (number: number, one: string) => `${number} ${number === 1 ? one : `${one}s`}`;

const readFile = (file: File): Promise<ArrayBuffer> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as ArrayBuffer);
    reader.onerror = () => reject(reader.error);
    reader.readAsArrayBuffer(file);
  });

const Preview: FC<{ plan: ImportPlan }> = ({ plan }) => {
  const { added, updated, skipped, newBranches, newCollections, library } = plan;
  const items = [...added, ...updated];
  const summary = useRef<HTMLParagraphElement>(null);

  // The button that led here is gone. Keep the keyboard, and Escape, inside the window.
  useEffect(() => summary.current?.focus(), []);

  return (
    <div className="space-y-4 text-sm text-gray-700">
      <p ref={summary} tabIndex={-1} className="text-base font-medium text-gray-900 focus:outline-none">
        {added.length} new, {updated.length} already on your list and updated.
      </p>
      {newCollections.length > 0 && <p>Collections this adds: {newCollections.join(', ')}.</p>}
      {newBranches.length > 0 && <p>Branches this adds: {newBranches.join(', ')}.</p>}

      {skipped.length > 0 && (
        <div className="rounded-md bg-amber-50 p-3 text-amber-800">
          <p className="font-medium">{count(skipped.length, 'row')} left out</p>
          <ul className="mt-1 space-y-1">
            {skipped.slice(0, SHOWN).map(({ row, reason }) => <li key={row}>Row {row}: {reason}</li>)}
          </ul>
          {skipped.length > SHOWN && <p className="mt-1">And {skipped.length - SHOWN} more.</p>}
        </div>
      )}

      {items.length > 0 && (
        <div>
          <p className="mb-1 font-medium text-gray-900">
            {items.length > SHOWN ? `The first ${SHOWN}, so you can check the columns` : 'What will be on the list'}
          </p>
          <ul className="divide-y divide-gray-200 rounded-md border border-gray-200">
            {items.slice(0, SHOWN).map(item => (
              <li key={item.id} className="break-words p-3">
                <span className="font-medium text-gray-900">{item.name}</span>
                <span className="block text-xs text-gray-500">
                  {[item.barcode, nameOf(library.collections, item.collection_id), nameOf(library.branches, item.branch_id)]
                    .filter(Boolean).join(', ')}
                </span>
                <span className="mt-1 block">{partList(item.parts) || 'No contents listed'}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
};

/** Brings items in from a spreadsheet. Shows what will happen before anything changes. */
export const ImportDialog: FC<{ onClose: () => void; onImported: (total: number) => void }> = ({ onClose, onImported }) => {
  const { library, importLibrary } = useLibrary();
  const [text, setText] = useState('');
  const [plan, setPlan] = useState<ImportPlan | null>(null);
  const [problem, setProblem] = useState('');
  const [isBack, setIsBack] = useState(false);

  const read = (sheet: string) => {
    const next = planImport(sheet, library);
    setProblem(next.problem ?? '');
    setPlan(next.problem ? null : next);
  };

  const handleFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const input = event.target;
    const file = input.files?.[0];
    if (!file) return;
    if (/\.(xlsx?|ods|numbers)$/i.test(file.name)) {
      setProblem('This only reads CSV files. Save the spreadsheet as CSV, or copy its cells and paste them below.');
    } else {
      await readFile(file).then(bytes => read(decodeSheet(bytes)), () => setProblem('That file could not be read.'));
    }
    input.value = ''; // So the same file can be chosen again once it is fixed.
  };

  const goBack = () => {
    setPlan(null);
    setIsBack(true);
  };

  const total = plan ? plan.added.length + plan.updated.length : 0;

  return (
    <Dialog title="Import from a spreadsheet" onClose={onClose}>
      {plan ? (
        <>
          <Preview plan={plan} />
          <div className="mt-5 flex flex-wrap gap-2">
            {total > 0 && (
              <button
                type="button"
                onClick={() => {
                  importLibrary(plan.library);
                  onImported(total);
                }}
                className={primaryButton}
              >
                Import {count(total, 'item')}
              </button>
            )}
            <button type="button" onClick={goBack} className={plainButton}>Go back</button>
          </div>
        </>
      ) : (
        <div className="space-y-4">
          <div className="space-y-2 text-sm text-gray-600">
            <p>
              Give the first row these headings: <strong className="font-medium text-gray-900">Barcode, Name, Collection,
              Branch, Contents</strong>. Only the first two are needed.
            </p>
            <p>
              Under Contents, put a semicolon between parts and an x after a number,
              like <strong className="font-medium text-gray-900">Tower; 20 x Marbles</strong>.
            </p>
            <p>An item already on your list is updated. Nothing is taken off the list.</p>
          </div>

          {problem && <p role="alert" className="rounded-md bg-red-50 p-3 text-sm text-red-700">{problem}</p>}

          <div>
            <label htmlFor="import-file" className={fieldLabel}>Choose a CSV file</label>
            <input
              id="import-file"
              type="file"
              accept=".csv,.tsv,.txt,text/csv,text/plain"
              onChange={handleFile}
              className="w-full min-w-0 text-sm text-gray-600 file:mr-3 file:cursor-pointer file:rounded-lg file:border file:border-solid file:border-gray-300 file:bg-white file:px-3.5 file:py-2 file:text-sm file:font-medium file:text-gray-800"
            />
          </div>
          <div>
            <label htmlFor="import-text" className={fieldLabel}>Or paste cells from a spreadsheet, headings included</label>
            <textarea
              id="import-text"
              autoFocus={isBack}
              rows={5}
              value={text}
              onChange={event => setText(event.target.value)}
              className={`${field} text-sm`}
            />
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" disabled={!text.trim()} onClick={() => read(text)} className={`${primaryButton} disabled:opacity-50`}>
              Check the pasted cells
            </button>
            <button type="button" onClick={onClose} className={plainButton}>Cancel</button>
          </div>
        </div>
      )}
    </Dialog>
  );
};
