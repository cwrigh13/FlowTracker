// Reads an item list from a spreadsheet, and writes one out. Works on CSV files and on cells pasted
// from a spreadsheet, which arrive with tabs between them.
import type { Entry, Item, Library, Part } from '../types';
import { findItem, partLabel } from './items';
import { clean, nameOf, newId, onlyChoice, sameName } from './library';

const HEADINGS = {
  barcode: ['barcode', 'item barcode', 'barcode number', 'item number'],
  name: ['name', 'item', 'item name', 'title'],
  collection: ['collection', 'category'],
  branch: ['branch', 'location', 'home branch'],
  contents: ['contents', 'parts', 'pieces', 'components', 'includes']
};

type Column = keyof typeof HEADINGS;

export interface ImportPlan {
  /** Why nothing can be read, if that is so. */
  problem?: string;
  added: Item[];
  updated: Item[];
  /** Rows left out, numbered as the spreadsheet numbers them. */
  skipped: { row: number; reason: string }[];
  newBranches: string[];
  newCollections: string[];
  /** The library as it will be after the import. */
  library: Library;
}

/** Excel saves Western European text in an older encoding unless it is told to use UTF-8. */
export const decodeSheet = (bytes: ArrayBuffer | Uint8Array): string => {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder('windows-1252').decode(bytes);
  }
};

/** Splits spreadsheet text into rows of cells. Cells in quotes may hold commas and line breaks. */
export const readCells = (text: string): string[][] => {
  const body = text.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
  const firstLine = body.split('\n', 1)[0];
  const separator = ['\t', ';', ','].sort((a, b) => firstLine.split(b).length - firstLine.split(a).length)[0];

  const rows: string[][] = [[]];
  let cell = '';
  let isQuoted = false;
  for (let i = 0; i < body.length; i++) {
    const char = body[i];
    if (isQuoted) {
      if (char !== '"') cell += char;
      else if (body[i + 1] === '"') cell += body[++i];
      else isQuoted = false;
    } else if (char === '"' && !cell) isQuoted = true;
    else if (char === separator || char === '\n') {
      rows[rows.length - 1].push(cell);
      cell = '';
      if (char === '\n') rows.push([]);
    } else cell += char;
  }
  rows[rows.length - 1].push(cell);
  return rows;
};

/**
 * Reads "Tower; 20 x Marbles" as two kinds of part. Only a number with an x is a count, so that
 * "3 way adaptor" stays one adaptor. Commas separate parts when there are no semicolons or line breaks.
 */
export const readParts = (text: string, before: Part[] = []): Part[] => {
  const pieces = /[;\n]/.test(text) ? text.split(/[;\n]/) : text.split(',');
  const unused = [...before];
  return pieces.map(clean).filter(Boolean).map(piece => {
    const [, count, counted] = piece.match(/^(\d{1,5})\s*[x×]\s+(.+)$/i) ?? [];
    const name = counted ?? piece;
    // A part keeps its id when the list is imported again, so tickets still know it.
    const match = unused.findIndex(part => sameName(part.name, name));
    const [known] = match < 0 ? [] : unused.splice(match, 1);
    return { id: known?.id ?? newId(), name, count: Math.max(1, Number(count ?? 1)) };
  });
};

/** Works out what an import would do, without doing it. */
export const planImport = (text: string, before: Library): ImportPlan => {
  const library: Library = {
    ...before, branches: [...before.branches], collections: [...before.collections], items: [...before.items]
  };
  const plan: ImportPlan = { added: [], updated: [], skipped: [], newBranches: [], newCollections: [], library };

  const [headings, ...rows] = readCells(text);
  const columns = Object.fromEntries(
    Object.entries(HEADINGS).map(([column, names]) =>
      [column, headings.findIndex(heading => names.includes(clean(heading).toLowerCase()))])
  ) as Record<Column, number>;
  const absent = [columns.barcode < 0 && 'Barcode', columns.name < 0 && 'Name'].filter(Boolean);
  if (absent.length > 0) {
    return { ...plan, problem: `The first row needs a heading for each column. I can’t find: ${absent.join(' and ')}.` };
  }

  /** The id for a branch or collection name, adding it to the library if it is new. */
  const entryId = (entries: Entry[], name: string, added: string[]): string | undefined => {
    if (!name) return undefined;
    const index = entries.findIndex(entry => sameName(entry.name, name));
    if (index < 0) {
      entries.push({ id: newId(), name });
      added.push(name);
      return entries[entries.length - 1].id;
    }
    if (entries[index].removed) {
      entries[index] = { id: entries[index].id, name: entries[index].name };
      added.push(entries[index].name);
    }
    return entries[index].id;
  };

  const seen = new Set<string>();
  rows.forEach((cells, index) => {
    const cell = (column: Column) => (cells[columns[column]] ?? '').trim();
    const skip = (reason: string) => plan.skipped.push({ row: index + 2, reason });
    if (cells.every(value => !value.trim())) return;

    const barcode = clean(cell('barcode'));
    const known = findItem(before.items, barcode);
    const name = clean(cell('name')) || known?.name;
    if (!barcode) return skip('It has no barcode.');
    if (/^\d([.,]\d+)?E\+?\d+$/i.test(barcode)) {
      return skip(`The spreadsheet shortened the barcode to ${barcode}. Format that column as text and enter it again.`);
    }
    if (!name) return skip(`${barcode} has no name.`);
    if (seen.has(barcode.toLowerCase())) return skip(`${barcode} is already on a row above.`);
    seen.add(barcode.toLowerCase());

    // On an item that is already listed, a blank cell leaves things as they were.
    const item: Item = {
      id: known?.id ?? newId(),
      barcode: known?.barcode ?? barcode,
      name,
      branch_id: entryId(library.branches, clean(cell('branch')), plan.newBranches)
        ?? (known ? known.branch_id : onlyChoice(before.branches)),
      collection_id: entryId(library.collections, clean(cell('collection')), plan.newCollections)
        ?? (known ? known.collection_id : onlyChoice(before.collections)),
      parts: cell('contents') ? readParts(cell('contents'), known?.parts) : known?.parts ?? []
    };
    if (known) library.items[library.items.indexOf(known)] = item;
    else library.items.push(item);
    (known ? plan.updated : plan.added).push(item);
  });

  if (plan.added.length + plan.updated.length + plan.skipped.length === 0) {
    return { ...plan, problem: 'There are no items under the headings.' };
  }
  return plan;
};

const quote = (cell: string): string => (/[",;\t\n]/.test(cell) ? `"${cell.replace(/"/g, '""')}"` : cell);

/** The item list as a CSV file that can be imported again. */
export const writeSheet = (library: Library): string =>
  [
    ['Barcode', 'Name', 'Collection', 'Branch', 'Contents'],
    ...library.items.map(item => [
      item.barcode,
      item.name,
      nameOf(library.collections, item.collection_id) ?? '',
      nameOf(library.branches, item.branch_id) ?? '',
      // The closing semicolon keeps a single part whole if its name has a comma in it.
      item.parts.map(part => `${partLabel(part)};`).join(' ')
    ])
  ].map(row => row.map(quote).join(',')).join('\r\n');
