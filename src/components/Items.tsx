import { FC, FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import { useLibrary } from '../contexts/LibraryContext';
import { CheckResult, countParts, findItem, openTicketsFor, partList, searchItems } from '../services/items';
import { writeSheet } from '../services/itemSheet';
import { clean, labelOf } from '../services/library';
import type { Entry, Item } from '../types';
import { CheckDialog } from './CheckDialog';
import { ImportDialog } from './ImportDialog';
import { ItemDialog } from './ItemDialog';
import { WorkingAs } from './WorkingAs';
import { field, fieldLabel, linkButton, plainButton, primaryButton, quietButton } from './styles';

/** Enough to browse. A library with hundreds of items finds one by scanning or searching. */
const PAGE = 50;

type OpenWindow = { name: 'check' | 'edit'; id: string } | { name: 'add'; barcode?: string } | { name: 'import' };

const describe = (item: Item, { outcome, ticket }: CheckResult): string => {
  const missing = partList(ticket?.missing ?? []);
  switch (outcome) {
    case 'complete': return `${item.name}: all here.`;
    case 'created': return `${item.name}: a new ticket lists what is missing: ${missing}.`;
    case 'updated': return `${item.name}: its ticket now lists as missing: ${missing}.`;
    case 'unchanged': return `${item.name}: nothing new is missing. Its ticket still lists: ${missing}.`;
    case 'resolved': return `${item.name}: all here again. Its ticket has moved to Resolved.`;
  }
};

const labelFor = (entries: Entry[], id?: string) => {
  const entry = entries.find(other => other.id === id);
  return entry && labelOf(entry);
};

/** The library's items: find one, check it when it comes back, and keep its contents list. */
export const Items: FC<{ onBack: () => void }> = ({ onBack }) => {
  const { board, library, tickets, setupKept, saveItem } = useLibrary();
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState<OpenWindow | null>(null);
  const [message, setMessage] = useState<{ text: string; removed?: Item } | null>(null);
  const [notFound, setNotFound] = useState('');
  const [limit, setLimit] = useState(PAGE);
  const search = useRef<HTMLInputElement>(null);

  // Ready for the next scan on arrival, and again each time a window closes.
  useEffect(() => {
    if (!open) search.current?.focus();
  }, [open]);

  const found = useMemo(() => searchItems(library, query), [library, query]);
  const item = open && 'id' in open ? library.items.find(other => other.id === open.id) : undefined;
  const isEmpty = library.items.length === 0;

  const changeQuery = (text: string) => {
    setQuery(text);
    setNotFound('');
    setLimit(PAGE);
  };

  const openWindow = (next: OpenWindow) => {
    setMessage(null);
    setNotFound('');
    setOpen(next);
  };

  /** Closes the window, says what happened and clears the box for the next scan. */
  const finish = (text: string, removed?: Item) => {
    setOpen(null);
    changeQuery('');
    setMessage({ text, removed });
    search.current?.focus();
  };

  const putBack = (removed: Item) => {
    saveItem(removed);
    finish(`${removed.name} is back on the list.`);
  };

  const handleSearch = (event: FormEvent) => {
    event.preventDefault();
    if (!clean(query)) return;
    const match = findItem(library.items, query) ?? (found.length === 1 ? found[0] : undefined);
    if (match) openWindow({ name: 'check', id: match.id });
    else if (found.length === 0) {
      setMessage(null);
      setNotFound(clean(query));
      search.current?.select(); // The next scan replaces this one.
    }
  };

  const download = () => {
    // The mark at the start tells Excel the file is UTF-8.
    const url = URL.createObjectURL(new Blob(['\uFEFF', writeSheet(library)], { type: 'text/csv' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'flowtracker-items.csv';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <main className="mx-auto w-full max-w-3xl flex-1 p-4 sm:p-6 lg:py-8">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <button type="button" onClick={onBack} className={plainButton}>Back to the board</button>
        <WorkingAs />
      </div>
      <h1 className="text-xl font-semibold tracking-tight text-gray-900">Items and returns</h1>
      <p className="mb-5 mt-1 text-sm text-gray-600">
        {board === 'sample'
          ? `${library.name}, using made-up items. Nothing you change here is saved.`
          : setupKept
          ? 'Your item list is saved in this browser, on this computer only. Tickets for missing parts aren’t saved yet, so they disappear when you reload or close the page.'
          : 'This browser won’t keep your item list or your tickets. They disappear when you reload or close the page.'}
      </p>

      {!isEmpty && (
        <form onSubmit={handleSearch} role="search" className="mb-4">
          <label htmlFor="item-search" className={fieldLabel}>Scan or type a barcode, or search by name</label>
          <div className="flex gap-2">
            <input
              ref={search}
              id="item-search"
              type="text"
              value={query}
              autoComplete="off"
              enterKeyHint="go"
              onChange={event => changeQuery(event.target.value)}
              className={field}
            />
            <button type="submit" className={primaryButton}>Check</button>
          </div>
        </form>
      )}

      <div role="status">
        {message && (
          <p className="mb-4 break-words rounded-md bg-green-50 p-3 text-sm text-green-800">
            {message.text}
            {message.removed && (
              <>
                {' '}
                <button type="button" onClick={() => putBack(message.removed!)} className={linkButton}>Put it back</button>
              </>
            )}
          </p>
        )}
        {notFound && (
          <p className="mb-4 break-words rounded-md bg-amber-50 p-3 text-sm text-amber-800">
            Nothing on the list matches {notFound}.{' '}
            <button type="button" onClick={() => openWindow({ name: 'add', barcode: notFound })} className={linkButton}>
              Add it as a new item
            </button>
          </p>
        )}
      </div>

      {isEmpty && (
        <p className="mb-4 rounded-lg border border-gray-200 bg-white p-5 text-sm text-gray-600">
          No items yet. Add them one at a time, or bring in a whole list from a spreadsheet.
        </p>
      )}

      <div className="mb-5 flex flex-wrap gap-2">
        <button type="button" onClick={() => openWindow({ name: 'add' })} className={plainButton}>Add an item</button>
        <button type="button" onClick={() => openWindow({ name: 'import' })} className={plainButton}>Import a spreadsheet</button>
        {!isEmpty && <button type="button" onClick={download} className={quietButton}>Download the list</button>}
      </div>

      {!isEmpty && (
        <>
          <h2 className="mb-2 text-sm font-medium text-gray-700">
            {query ? `${found.length} of ${library.items.length} items match` : `${library.items.length} on the list`}
          </h2>
          {found.length > 0 && (
            <ul className="divide-y divide-gray-200 rounded-lg border border-gray-200 bg-white">
              {found.slice(0, limit).map(entry => {
                const openCount = openTicketsFor(tickets, entry).length;
                return (
                  <li key={entry.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 p-3.5">
                    <div className="min-w-0 flex-1 basis-52">
                      <h3 className="break-words font-medium text-gray-900">{entry.name}</h3>
                      <p className="break-words text-xs text-gray-500">
                        {[entry.barcode, labelFor(library.collections, entry.collection_id), labelFor(library.branches, entry.branch_id)]
                          .filter(Boolean).join(', ')}
                      </p>
                      <p className="mt-0.5 text-xs text-gray-600">
                        {entry.parts.length === 0
                          ? 'No contents listed'
                          : countParts(entry.parts) === 1 ? '1 part' : `${countParts(entry.parts)} parts`}
                        {openCount > 0 && ' '}
                        {openCount > 0 && (
                          <span className="ml-1 rounded-full bg-amber-100 px-2 py-0.5 text-amber-800">
                            {openCount === 1 ? '1 open ticket' : `${openCount} open tickets`}
                          </span>
                        )}
                      </p>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        aria-label={`Check ${entry.name}`}
                        onClick={() => openWindow({ name: 'check', id: entry.id })}
                        className={plainButton}
                      >
                        Check
                      </button>
                      <button
                        type="button"
                        aria-label={`Edit ${entry.name}`}
                        onClick={() => openWindow({ name: 'edit', id: entry.id })}
                        className={quietButton}
                      >
                        Edit
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
          {found.length > limit && (
            <button type="button" onClick={() => setLimit(found.length)} className={`${plainButton} mt-3`}>
              Show all {found.length}
            </button>
          )}
        </>
      )}

      {open?.name === 'check' && item && (
        <CheckDialog
          item={item}
          onClose={() => setOpen(null)}
          onDone={result => finish(describe(item, result))}
          onEdit={() => openWindow({ name: 'edit', id: item.id })}
        />
      )}
      {(open?.name === 'add' || (open?.name === 'edit' && item)) && (
        <ItemDialog
          item={item}
          barcode={open.name === 'add' ? open.barcode : undefined}
          onClose={() => setOpen(null)}
          onSaved={saved => finish(`${saved.name} is ${item ? 'updated' : 'on the list'}.`)}
          onRemoved={removed => finish(`${removed.name} is off the list. Any tickets for it stay on the board.`, removed)}
        />
      )}
      {open?.name === 'import' && (
        <ImportDialog
          onClose={() => setOpen(null)}
          onImported={total => finish(total === 1 ? '1 item imported.' : `${total} items imported.`)}
        />
      )}
    </main>
  );
};
