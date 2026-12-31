import { describe, expect, it } from 'vitest';
import { SAMPLE_LIBRARY } from '../../data/sampleData';
import { decodeSheet, planImport, readCells, readParts, writeSheet } from '../../services/itemSheet';
import type { Library } from '../../types';

const library: Library = {
  name: 'Hilltop',
  branches: [{ id: 'b1', name: 'Central' }, { id: 'b2', name: 'North', removed: true }],
  collections: [{ id: 'c1', name: 'Toys' }, { id: 'c2', name: 'Tools' }],
  staff: [],
  items: [{
    id: 'i1', barcode: 'LOT-1', name: 'Marble run', branch_id: 'b1', collection_id: 'c1',
    parts: [{ id: 'p1', name: 'Marbles', count: 20 }]
  }]
};
const sheet = (...rows: string[]) => ['Barcode,Name,Collection,Branch,Contents', ...rows].join('\r\n');
const simple = (parts: { name: string; count: number }[]) => parts.map(({ name, count }) => [name, count]);

describe('readCells', () => {
  it('copes with quotes, commas, line breaks and tabs', () => {
    expect(readCells('a,b\r\n"1, 2","say ""hi""\nthere"')).toEqual([['a', 'b'], ['1, 2', 'say "hi"\nthere']]);
    expect(readCells('a\tb\n1, 2\t')).toEqual([['a', 'b'], ['1, 2', '']]);
    expect(readCells('\uFEFFa;b\n1;2')).toEqual([['a', 'b'], ['1', '2']]);
  });

  it('reads a file that Excel saved in its older encoding', () => {
    expect(decodeSheet(new Uint8Array([0x43, 0x61, 0x66, 0xe9]))).toBe('Café');
    expect(decodeSheet(new TextEncoder().encode('Café'))).toBe('Café');
  });
});

describe('readParts', () => {
  it('takes a number as a count only when an x follows it', () => {
    expect(simple(readParts('Tower; 20 x Marbles; 3x Ramps; 3 way adaptor; 4 xylophone keys'))).toEqual([
      ['Tower', 1], ['Marbles', 20], ['Ramps', 3], ['3 way adaptor', 1], ['4 xylophone keys', 1]
    ]);
  });

  it('splits on commas only when there is nothing better', () => {
    expect(simple(readParts('Tower, 20 x Marbles'))).toEqual([['Tower', 1], ['Marbles', 20]]);
    expect(simple(readParts('Cable, 2 m; Tower'))).toEqual([['Cable, 2 m', 1], ['Tower', 1]]);
  });
});

describe('planImport', () => {
  it('adds new items, and collections and branches it has not seen', () => {
    const plan = planImport(sheet('LOT-2,Drill,Tools,north,Drill; 6 x Bits', 'LOT-3,Tent,Outdoors,Central,'), library);
    expect(plan.added.map(item => item.name)).toEqual(['Drill', 'Tent']);
    expect(plan.added[0]).toMatchObject({ branch_id: 'b2', collection_id: 'c2' });
    expect(plan.newCollections).toEqual(['Outdoors']);
    expect(plan.newBranches).toEqual(['North']);
    expect(plan.library.branches[1]).toEqual({ id: 'b2', name: 'North' });
    expect(plan.library.items).toHaveLength(3);
    expect(library.items).toHaveLength(1);
  });

  it('updates a listed item, keeps its ids, and leaves alone what is blank', () => {
    const { updated, added } = planImport(sheet('lot-1,Marble run deluxe,,,30 x marbles; Tower'), library);
    expect(added).toEqual([]);
    expect(updated[0]).toMatchObject({
      id: 'i1', barcode: 'LOT-1', name: 'Marble run deluxe', branch_id: 'b1', collection_id: 'c1',
      parts: [{ id: 'p1', count: 30 }, { name: 'Tower', count: 1 }]
    });
    expect(planImport('Barcode,Item\nLOT-1,', library).updated[0]).toEqual(library.items[0]);
  });

  it('leaves out rows it cannot trust and says which', () => {
    const { skipped, added } = planImport(
      sheet(',No barcode', '3.1259E+13,Drill', 'LOT-4,', 'LOT-5,Saw', 'lot-5,Saw again', ',,,,'), library);
    expect(added.map(item => item.name)).toEqual(['Saw']);
    expect(skipped.map(({ row }) => row)).toEqual([2, 3, 4, 6]);
    expect(skipped[1].reason).toMatch(/shortened the barcode/);
  });

  it.each([
    ['LOT-1,Drill', /can’t find: Barcode and Name/],
    ['Barcode,Contents\nLOT-1,x', /can’t find: Name/],
    ['Barcode,Name\n', /no items under the headings/]
  ])('explains why it cannot read %j', (text, problem) => {
    expect(planImport(text, library).problem).toMatch(problem);
  });

  it('reads back what the download wrote', () => {
    const plan = planImport(`\uFEFF${writeSheet(SAMPLE_LIBRARY)}`, { ...SAMPLE_LIBRARY, items: [] });
    expect(plan.skipped).toEqual([]);
    expect(plan.library.items.map(item => ({ ...item, id: '', parts: simple(item.parts) })))
      .toEqual(SAMPLE_LIBRARY.items.map(item => ({ ...item, id: '', parts: simple(item.parts) })));
  });

  it('handles a thousand items', () => {
    const rows = Array.from({ length: 1000 }, (_, i) => `B${i},Item ${i},Toys,Central,Lid; 4 x Legs`);
    expect(planImport(sheet(...rows), library).added).toHaveLength(1000);
  });
});
