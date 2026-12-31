import { FC, FormEvent, KeyboardEvent, useEffect, useRef, useState } from 'react';
import { useLibrary } from '../contexts/LibraryContext';
import { DraftEntry, SetupErrors, checkSetup, clean, itemsUsing, newId, ticketsUsing } from '../services/library';
import type { Entry, EntryList, Item, Ticket } from '../types';
import { DemoWarning } from './DemoWarning';
import { field, fieldLabel, linkButton, plainButton, primaryButton, quietButton } from './styles';

const COMMON_COLLECTIONS = [
  'Toys', 'Puzzles & Games', 'Audio & Music', 'Cameras & Projectors', 'Robotics & Coding', 'Home Tech'
];

const LISTS: { list: EntryList; heading: string; one: string; hint: string }[] = [
  { list: 'branches', heading: 'Branches', one: 'branch', hint: 'Where your items live. One is fine.' },
  { list: 'collections', heading: 'Collections', one: 'collection', hint: 'The kinds of things you lend.' },
  {
    list: 'staff',
    heading: 'Staff (optional)',
    one: 'staff member',
    hint: 'Who tickets can be assigned to. First names or initials are enough. No account is made and nobody is emailed.'
  }
];

const blankRow = (name = ''): DraftEntry => ({ id: newId(), name });

const toRows = (entries: Entry[] = []): DraftEntry[] => {
  const rows = entries.filter(entry => !entry.removed).map(({ id, name }) => ({ id, name }));
  return rows.length > 0 ? rows : [blankRow()];
};

const count = (things: unknown[], one: string) => `${things.length} ${things.length === 1 ? one : `${one}s`}`;

/** Says what still uses an entry, such as "1 ticket and 3 items", or nothing if it is unused. */
const usedBy = (tickets: Ticket[], items: Item[], list: EntryList, id: string): string =>
  [[ticketsUsing(tickets, list, id), 'ticket'] as const, [itemsUsing(items, list, id), 'item'] as const]
    .filter(([things]) => things.length > 0)
    .map(([things, one]) => count(things, one))
    .join(' and ');

interface EntryRowsProps {
  list: EntryList;
  heading: string;
  one: string;
  hint: string;
  error?: string;
  rows: DraftEntry[];
  saved: Entry[];
  tickets: Ticket[];
  items: Item[];
  onChange: (rows: DraftEntry[]) => void;
}

const EntryRows: FC<EntryRowsProps> = ({ list, heading, one, hint, error, rows, saved, tickets, items, onChange }) => {
  const box = useRef<HTMLFieldSetElement>(null);
  // Where the keyboard focus should land after a row is added or taken out.
  const [focusRow, setFocusRow] = useState<number | null>(null);

  useEffect(() => {
    if (focusRow === null) return;
    const inputs = box.current?.querySelectorAll('input');
    inputs?.[Math.min(focusRow, inputs.length - 1)]?.focus();
    setFocusRow(null);
  }, [focusRow]);

  const add = (name = '') => {
    onChange([...rows, blankRow(name)]);
    setFocusRow(rows.length);
  };

  const remove = (index: number) => {
    const left = rows.filter((_, i) => i !== index);
    onChange(left.length > 0 ? left : [blankRow()]);
    setFocusRow(index);
  };

  const handleEnter = (event: KeyboardEvent, index: number) => {
    if (event.key !== 'Enter') return;
    event.preventDefault(); // Enter goes to the next row. Only the Save button saves.
    if (index < rows.length - 1) setFocusRow(index + 1);
    else if (clean(rows[index].name)) add();
  };

  const takenOut = saved
    .filter(entry => !rows.some(row => row.id === entry.id))
    .map(entry => ({ entry, used: usedBy(tickets, items, list, entry.id) }))
    .filter(({ used }) => used);

  const canSuggest = list === 'collections' && rows.every(row => !row.name);

  return (
    <fieldset ref={box} className="min-w-0 border-t border-gray-200 pt-6">
      <legend className="float-left mb-1 w-full text-base font-semibold text-gray-900">{heading}</legend>
      <p id={`${list}-hint`} className="clear-both mb-3 text-sm text-gray-600">{hint}</p>

      <ul className="space-y-2">
        {rows.map((row, index) => {
          const used = usedBy(tickets, items, list, row.id);
          const name = clean(row.name) || `${one} ${index + 1}`;
          return (
            <li key={row.id}>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={row.name}
                  maxLength={60}
                  autoComplete="off"
                  aria-label={`${heading.replace(' (optional)', '')}, row ${index + 1}`}
                  aria-describedby={error ? `${list}-error` : `${list}-hint`}
                  aria-invalid={!!error}
                  onChange={event =>
                    onChange(rows.map((other, i) => (i === index ? { ...other, name: event.target.value } : other)))}
                  onKeyDown={event => handleEnter(event, index)}
                  className={field}
                />
                <button
                  type="button"
                  onClick={() => remove(index)}
                  aria-label={`Remove ${name}`}
                  className={quietButton}
                >
                  Remove
                </button>
              </div>
              {used && <p className="mt-1 text-xs text-gray-500">On {used}</p>}
            </li>
          );
        })}
      </ul>

      {error && <p id={`${list}-error`} role="alert" className="mt-2 text-sm text-red-700">{error}</p>}

      {takenOut.map(({ entry, used }) => (
        <p key={entry.id} role="status" className="mt-2 rounded-md bg-amber-50 p-2.5 text-sm text-amber-800">
          {entry.name} is off the list, but {used} will still show the name.{' '}
          <button
            type="button"
            onClick={() => {
              const others = rows.filter(row => row.name);
              onChange([...others, { id: entry.id, name: entry.name }]);
              setFocusRow(others.length);
            }}
            className={linkButton}
          >
            Put {entry.name} back
          </button>
        </p>
      ))}

      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" onClick={() => add()} className={plainButton}>Add a {one}</button>
        {canSuggest && (
          <button type="button" onClick={() => onChange(COMMON_COLLECTIONS.map(name => blankRow(name)))} className={plainButton}>
            Fill in six common ones
          </button>
        )}
      </div>
    </fieldset>
  );
};

/** Where a library enters its own name, branches, collections and staff. */
export const SetupForm: FC<{ onDone: () => void }> = ({ onDone }) => {
  const { own, saveSetup } = useLibrary();
  const ownLibrary = own?.library ?? null;
  // Another tab may change the lists while this form is open.
  const [opened] = useState(ownLibrary);
  const [name, setName] = useState(ownLibrary?.name ?? '');
  const [rows, setRows] = useState<Record<EntryList, DraftEntry[]>>(() => ({
    branches: toRows(ownLibrary?.branches),
    collections: toRows(ownLibrary?.collections),
    staff: toRows(ownLibrary?.staff)
  }));
  const [errors, setErrors] = useState<SetupErrors>({});
  const form = useRef<HTMLFormElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);

  useEffect(() => heading.current?.focus(), []);

  // Take the keyboard to the first thing that needs fixing.
  useEffect(() => {
    form.current?.querySelector<HTMLInputElement>('[aria-invalid="true"]')?.focus();
  }, [errors]);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const draft = { name, ...rows };
    const found = checkSetup(draft);
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    if (await saveSetup(draft, opened)) onDone();
  };

  return (
    <main className="mx-auto w-full max-w-xl flex-1 p-4 sm:p-6 lg:py-8">
      <h1 ref={heading} tabIndex={-1} className="text-xl font-semibold tracking-tight text-gray-900 focus:outline-none">
        {ownLibrary ? 'Library setup' : 'Set up your library'}
      </h1>
      <p className="mb-6 mt-1 text-sm text-gray-600">
        {ownLibrary
          ? 'A new name shows on every ticket and item straight away.'
          : 'You start with an empty board of your own. You can change all of this later.'}
      </p>

      <div className="mb-6 empty:hidden"><DemoWarning /></div>

      <form ref={form} onSubmit={handleSubmit} noValidate className="space-y-6">
        <div>
          <label htmlFor="library-name" className={fieldLabel}>Library name</label>
          <input
            id="library-name"
            type="text"
            value={name}
            maxLength={80}
            autoComplete="off"
            aria-invalid={!!errors.name}
            aria-describedby={errors.name ? 'library-name-error' : undefined}
            onChange={event => setName(event.target.value)}
            onKeyDown={event => event.key === 'Enter' && event.preventDefault()}
            className={field}
          />
          {errors.name && <p id="library-name-error" role="alert" className="mt-2 text-sm text-red-700">{errors.name}</p>}
        </div>

        {LISTS.map(details => (
          <EntryRows
            key={details.list}
            {...details}
            error={errors[details.list]}
            rows={rows[details.list]}
            saved={ownLibrary?.[details.list] ?? []}
            tickets={own?.tickets ?? []}
            items={ownLibrary?.items ?? []}
            onChange={changed => setRows(all => ({ ...all, [details.list]: changed }))}
          />
        ))}

        <div className="border-t border-gray-200 pt-6">
          <p className="mb-4 text-sm text-gray-600">
            Your setup, items and tickets are saved in this browser, on this computer only. Other computers can’t see them, and
            anyone who uses this browser can, so use a staff computer and not a public one.
          </p>
          <div className="flex flex-wrap gap-2">
            <button type="submit" className={primaryButton}>{ownLibrary ? 'Save changes' : 'Save and open my board'}</button>
            <button type="button" onClick={onDone} className={plainButton}>Cancel</button>
          </div>
        </div>
      </form>
    </main>
  );
};
