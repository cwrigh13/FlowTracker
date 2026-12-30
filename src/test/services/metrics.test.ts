import { describe, expect, it } from 'vitest';
import { SAMPLE_COLLECTIONS, createSampleIssues, createSampleUsers } from '../../data/sampleData';
import {
  getCollectionTotals, getOverview, getPriorities, getResolutionTimes, getStatusCounts, getTeamPerformance,
  getTrends, getWorkload
} from '../../services/metrics';
import type { IssueWithHistory, UserDetail } from '../../services/api';

const now = new Date('2026-06-30T12:00:00');
const at = (day: number, hour = 12) => new Date(2026, 5, day, hour).toISOString();
const june = { start: new Date(2026, 5, 1), end: now };

const ticket = (overrides: Partial<IssueWithHistory>): IssueWithHistory => ({
  id: 'x', title: 'Ticket', status: 'Newly Reported', priority: 'medium', type: 'problem',
  created_by: '1', created_at: at(1), updated_at: at(1), ...overrides
});

const tickets: IssueWithHistory[] = [
  // Resolved in 48 hours, on time, first response after 6 hours
  ticket({
    id: 'a', status: 'Resolved/Ready for Circulation', assigned_to: '1', priority: 'high',
    created_at: at(10), resolved_at: at(12), updated_at: at(12), due_date: at(15),
    collections: [SAMPLE_COLLECTIONS[0]],
    status_history: [
      { id: 'a1', issue_id: 'a', new_status: 'Newly Reported', changed_by: '1', created_at: at(10) },
      { id: 'a2', issue_id: 'a', new_status: 'In Repair', changed_by: '1', created_at: at(10, 18) }
    ]
  }),
  // Resolved in 96 hours, late
  ticket({
    id: 'b', status: 'Complete', type: 'suggestion', assigned_to: '1',
    created_at: at(16), resolved_at: at(20), updated_at: at(20), due_date: at(18)
  }),
  // Open and overdue
  ticket({ id: 'c', status: 'In Repair', assigned_to: '1', created_at: at(20), updated_at: at(21), due_date: at(25) }),
  ticket({ id: 'd', created_at: at(29), updated_at: at(29) })
];

const users = [
  { id: '1', first_name: 'Ada', last_name: 'One', role: 'staff', is_active: true, last_login: at(28), updated_at: at(28) },
  { id: '2', first_name: 'Bo', last_name: 'Two', role: 'patron', is_active: true, last_login: at(2), updated_at: at(2) }
] as UserDetail[];

describe('metrics', () => {
  it('works out the overview from the tickets', () => {
    expect(getOverview(tickets, users, june, now)).toEqual({
      total_issues: 4,
      open_issues: 2,
      resolved_this_period: 2,
      avg_resolution_hours: 72,
      avg_first_response_hours: 6,
      sla_compliance: 50,
      active_users: 1
    });
  });

  it('only counts tickets resolved inside the date range', () => {
    const lastWeek = { start: new Date(2026, 5, 18), end: now };
    const overview = getOverview(tickets, users, lastWeek, now);
    expect(overview.resolved_this_period).toBe(1);
    expect(overview.avg_resolution_hours).toBe(96);
  });

  it('reports no average, rather than zero, when nothing was resolved', () => {
    const overview = getOverview([tickets[3]], users, june, now);
    expect(overview.avg_resolution_hours).toBeNull();
    expect(overview.sla_compliance).toBeNull();
  });

  it('counts trends and resolution times by day', () => {
    const trends = getTrends(tickets, june);
    expect(trends).toHaveLength(30);
    expect(trends[19]).toMatchObject({ created: 1, resolved: 1, net_change: 0 });
    expect(getResolutionTimes(tickets, june).map(day => day.avg_resolution_hours)).toEqual([48, 96]);
  });

  it('lists staff, not patrons, with their open and overdue tickets', () => {
    const [ada, ...others] = getTeamPerformance(tickets, users, now);
    expect(others).toEqual([]);
    expect(ada).toMatchObject({ assigned_issues: 3, resolved_issues: 2, open_issues: 1, overdue_issues: 1 });
    expect(getWorkload(tickets, users, now)[0]).toMatchObject({ current_workload: 1, overdue_count: 1 });
  });

  it('agrees with the sample tickets on every report', () => {
    const sample = createSampleIssues(now);
    const total = (counts: number[]) => counts.reduce((sum, count) => sum + count, 0);
    expect(total(getStatusCounts(sample, now).map(s => s.count))).toBe(sample.length);
    expect(total(getPriorities(sample).map(p => p.total))).toBe(sample.length);
    expect(total(getCollectionTotals(sample, SAMPLE_COLLECTIONS).map(c => c.issue_count))).toBe(sample.length);
    expect(getTeamPerformance(sample, createSampleUsers(now), now)).toHaveLength(3);
  });
});
