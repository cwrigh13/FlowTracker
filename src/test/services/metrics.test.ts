import { describe, expect, it } from 'vitest';
import { SAMPLE_LIBRARY, createSampleTickets } from '../../data/sampleData';
import {
  getCollectionTotals, getOverview, getPriorities, getStages, getTeam, getTrends, getWorkload
} from '../../services/metrics';
import type { Entry, Ticket } from '../../types';

const now = new Date('2026-06-30T12:00:00');
const at = (day: number, hour = 12) => new Date(2026, 5, day, hour).toISOString();
const june = { start: new Date(2026, 5, 1), end: now };

const ticket = (overrides: Partial<Ticket>): Ticket => ({
  id: 'x', title: 'Ticket', description: '', item_id: '', status: 'Newly Reported', priority: 'medium',
  type: 'problem', created_at: at(1), updated_at: at(1), history: [], ...overrides
});

const tickets: Ticket[] = [
  // Resolved in 48 hours, on time, first move after 6 hours
  ticket({
    id: 'a', status: 'Resolved/Ready for Circulation', assigned_to: '1', priority: 'high', collection_id: 'toys',
    created_at: at(10), resolved_at: at(12), due_date: at(15),
    history: [{ status: 'Newly Reported', at: at(10), by: '1' }, { status: 'In Repair', at: at(10, 18), by: '1' }]
  }),
  // Resolved in 96 hours, late
  ticket({ id: 'b', status: 'Complete', type: 'suggestion', assigned_to: '1', created_at: at(16), resolved_at: at(20), due_date: at(18) }),
  // Open and overdue
  ticket({ id: 'c', status: 'In Repair', assigned_to: '1', created_at: at(20), due_date: at(25) }),
  ticket({ id: 'd', created_at: at(29), history: [{ status: 'Newly Reported', at: at(29), by: '2' }] })
];

const staff: Entry[] = [{ id: '1', name: 'Ada' }, { id: '2', name: 'Bo' }];

describe('metrics', () => {
  it('works out the overview from the tickets', () => {
    expect(getOverview(tickets, june, now)).toEqual({
      total: 4,
      open: 2,
      resolved_this_period: 2,
      avg_resolution_hours: 72,
      avg_first_response_hours: 6,
      on_time_percent: 50,
      active_staff: 1
    });
  });

  it('only counts tickets resolved inside the date range', () => {
    const overview = getOverview(tickets, { start: new Date(2026, 5, 18), end: now }, now);
    expect(overview.resolved_this_period).toBe(1);
    expect(overview.avg_resolution_hours).toBe(96);
  });

  it('reports no average, rather than zero, when nothing was resolved', () => {
    const overview = getOverview([tickets[3]], june, now);
    expect(overview.avg_resolution_hours).toBeNull();
    expect(overview.on_time_percent).toBeNull();
  });

  it('counts trends by day', () => {
    const trends = getTrends(tickets, june);
    expect(trends).toHaveLength(30);
    expect(trends[19]).toMatchObject({ created: 1, resolved: 1, net_change: 0 });
  });

  it('lists each person with their open and overdue tickets', () => {
    const [ada, bo] = getTeam(tickets, staff, now);
    expect(ada).toMatchObject({ assigned: 3, resolved: 2, open: 1, overdue: 1 });
    expect(bo).toMatchObject({ assigned: 0, avg_resolution_hours: null });
    expect(getWorkload(tickets, staff, now)[0]).toMatchObject({ current: 1, overdue: 1 });
  });

  it('keeps removed people and collections only while they have tickets', () => {
    const gone = staff.map(person => ({ ...person, removed: true }));
    expect(getTeam(tickets, gone, now).map(person => person.name)).toEqual(['Ada (removed)']);
    const collections = [{ id: 'toys', name: 'Toys', removed: true }, { id: 'games', name: 'Games', removed: true }];
    expect(getCollectionTotals(tickets, collections).map(row => [row.name, row.total])).toEqual([
      ['Toys (removed)', 1], ['No collection', 3]
    ]);
  });

  it('gives an empty board no numbers it would have to make up', () => {
    expect(getOverview([], june, now)).toMatchObject({ total: 0, avg_resolution_hours: null });
    expect(getStages([], now)).toEqual([]);
    expect(getWorkload([], staff, now).every(person => person.average === 0)).toBe(true);
  });

  it('agrees with the sample tickets on every report', () => {
    const sample = createSampleTickets(now);
    const total = (counts: number[]) => counts.reduce((sum, count) => sum + count, 0);
    expect(total(getStages(sample, now).map(s => s.count))).toBe(sample.length);
    expect(total(getPriorities(sample).map(p => p.total))).toBe(sample.length);
    expect(total(getCollectionTotals(sample, SAMPLE_LIBRARY.collections).map(c => c.total))).toBe(sample.length);
  });
});
