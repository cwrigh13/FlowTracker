import { FC, FormEvent, KeyboardEvent, useEffect, useRef, useState } from 'react';
import { useLibrary } from '../contexts/LibraryContext';
import { ItemErrors, checkItem } from '../services/items';
import { clean, newId, onlyChoice } from '../services/library';
import type { Item } from '../types';
import { Dialog } from './Dialog';
import { Picker } from './Picker';
import { field, fieldLabel, plainButton, primaryButton, quietButton } from './styles';

interface PartRow {
  id: string;
  name: string;
  /** Kept as typed, so the box can be empty while someone is changing it. */
  count: string;
}

const blankRow = (): PartRow => ({ id: newId(), name: '', count: '1' });

interface ItemDialogProps {
  /** The item to edit. Leave out to add one. */
  item?: Item;
  /** A barcode already scanned for a new item. */
  barcode?: string;
  onClose: () => void;
  onSaved: (item: Item) => void;
  onRemoved: (item: Item) => void;
}

/** Adds or edits an item and the list of what should be in its box. */
export const ItemDialog: FC<ItemDialogProps> = ({ item, barcode = '', onClose, onSaved, onRemoved }) => {
  const { library, saveItem, removeItem } = useLibrary();
  const [details, setDetails] = useState<Omit<Item, 'parts'>>(() => item ?? {
    id: newId(),
    barcode,
    name: '',
    branch_id: onlyChoice(library.branches),
    collection_id: onlyChoice(library.collections)
  });
  const [rows, setRows] = useState<PartRow[]>(() =>
    item?.parts.length ? item.parts.map(part => ({ ...part, count: String(part.count) })) : [blankRow()]);
  // What the item was when this window opened, so that only what someone changes here gets saved.
  const [opened] = useState(item);
  const [errors, setErrors] = useState<ItemErrors>({});
  const [focusRow, setFocusRow] = useState<number | null>(null);
  const form = useRef<HTMLFormElement>(null);

  // Take the keyboard to the first thing that needs fixing.
  useEffect(() => {
    form.current?.querySelector<HTMLInputElement>('[aria-invalid="true"]')?.focus();
  }, [errors]);

  // Where the keyboard should land after a row is added or taken out.
  useEffect(() => {
    if (focusRow === null) return;
    const names = form.current?.querySelectorAll<HTMLInputElement>('[data-part]');
    names?.[Math.min(focusRow, names.length - 1)]?.focus();
    setFocusRow(null);
  }, [focusRow]);

  const set = (changes: Partial<Item>) => setDetails(current => ({ ...current, ...changes }));
  const setRow = (id: string, changes: Partial<PartRow>) =>
    setRows(all => all.map(row => (row.id === id ? { ...row, ...changes } : row)));

  const addRow = () => {
    setRows([...rows, blankRow()]);
    setFocusRow(rows.length);
  };

  const removeRow = (index: number) => {
    const left = rows.filter((_, i) => i !== index);
    setRows(left.length > 0 ? left : [blankRow()]);
    setFocusRow(index);
  };

  // Many scanners press Enter after the barcode, so Enter moves on and only the button saves.
  const handleEnter = (event: KeyboardEvent, next: () => void) => {
    if (event.key !== 'Enter') return;
    event.preventDefault();
    next();
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const tidy: Item = {
      ...details,
      barcode: clean(details.barcode),
      name: clean(details.name),
      parts: rows
        .map(({ id, name, count }) => ({ id, name: clean(name), count: Math.max(1, Math.floor(Number(count)) || 1) }))
        .filter(part => part.name)
    };
    const found = checkItem(tidy, library.items);
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    if (await saveItem(tidy, opened)) onSaved(tidy);
  };

  const textField = (name: 'barcode' | 'name', label: string, next: () => void) => (
    <div>
      <label htmlFor={`item-${name}`} className={fieldLabel}>{label}</label>
      <input
        id={`item-${name}`}
        type="text"
        value={details[name]}
        maxLength={120}
        autoComplete="off"
        aria-invalid={!!errors[name]}
        aria-describedby={errors[name] ? `item-${name}-error` : undefined}
        onChange={event => set({ [name]: event.target.value })}
        onKeyDown={event => handleEnter(event, next)}
        className={field}
      />
      {errors[name] && <p id={`item-${name}-error`} role="alert" className="mt-1.5 text-sm text-red-700">{errors[name]}</p>}
    </div>
  );

  return (
    <Dialog title={item ? 'Edit item' : 'Add an item'} onClose={onClose}>
      <form ref={form} onSubmit={handleSubmit} noValidate className="space-y-4">
        {textField('barcode', 'Barcode', () => document.getElementById('item-name')?.focus())}
        {textField('name', 'Name', () => setFocusRow(0))}

        <div className="grid gap-4 sm:grid-cols-2">
          <Picker
            id="item-collection" label="Collection" none="Not chosen"
            entries={library.collections} value={details.collection_id} onChange={id => set({ collection_id: id })}
          />
          <Picker
            id="item-branch" label="Branch" none="Not chosen"
            entries={library.branches} value={details.branch_id} onChange={id => set({ branch_id: id })}
          />
        </div>

        <fieldset className="min-w-0">
          <legend className="float-left mb-1 w-full text-sm font-medium text-gray-700">What should be in the box</legend>
          <p id="parts-hint" className="clear-both mb-2 text-sm text-gray-600">
            List each thing staff should look for, and how many.
          </p>
          <ul className="space-y-2">
            {rows.map((row, index) => (
              <li key={row.id} className="flex items-center gap-2">
                <input
                  type="number"
                  inputMode="numeric"
                  min={1}
                  value={row.count}
                  aria-label={`How many, part ${index + 1}`}
                  onChange={event => setRow(row.id, { count: event.target.value })}
                  onKeyDown={event => handleEnter(event, () => setFocusRow(index))}
                  className={`${field} max-w-[4.5rem]`}
                />
                <input
                  type="text"
                  data-part
                  value={row.name}
                  maxLength={120}
                  autoComplete="off"
                  aria-label={`Part ${index + 1}`}
                  aria-describedby="parts-hint"
                  onChange={event => setRow(row.id, { name: event.target.value })}
                  onKeyDown={event => handleEnter(event, () => {
                    if (index < rows.length - 1) setFocusRow(index + 1);
                    else if (clean(row.name)) addRow();
                  })}
                  className={field}
                />
                <button
                  type="button"
                  onClick={() => removeRow(index)}
                  aria-label={`Remove ${clean(row.name) || `part ${index + 1}`}`}
                  className={quietButton}
                >
                  Remove
                </button>
              </li>
            ))}
          </ul>
          <button type="button" onClick={addRow} className={`${plainButton} mt-3`}>Add a part</button>
        </fieldset>

        <div className="flex flex-wrap gap-2 border-t border-gray-200 pt-4">
          <button type="submit" className={primaryButton}>{item ? 'Save changes' : 'Add item'}</button>
          <button type="button" onClick={onClose} className={plainButton}>Cancel</button>
          {item && (
            <button
              type="button"
              onClick={async () => {
                if (await removeItem(item.id)) onRemoved(item);
              }}
              className={`${quietButton} ml-auto`}
            >
              Take off the list
            </button>
          )}
        </div>
      </form>
    </Dialog>
  );
};
