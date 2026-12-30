// Works out every number on the Reports screens from the tickets themselves.
import { labelOf } from './library';
import type { Entry, Priority, Ticket } from '../types';

export interface Overview {
  total: number;
  open: number;
  resolved_this_period: number;
  avg_resolution_hours: number | null;
  avg_first_response_hours: number | null;
  /** Null when no resolved ticket had a due date. */
  on_time_percent: number | null;
  active_staff: number;
}

export interface TeamMember {
  id: string;
  name: string;
  assigned: number;
  resolved: number;
  open: number;
  overdue: number;
  avg_resolution_hours: number | null;
}

export interface TrendDay {
  day: string;
  created: number;
  resolved: number;
  net_change: number;
}

export interface StageCount {
  stage: Stage;
  count: number;
  avg_age_days: number;
}

export interface PriorityCount {
  priority: Priority;
  open: number;
  in_progress: number;
  resolved: number;
  total: number;
  avg_resolution_hours: number | null;
}

export interface CollectionTotal {
  id: string;
  name: string;
  total: number;
  resolved: number;
  open: number;
  avg_resolution_hours: number | null;
}

export interface Workload {
  id: string;
  name: string;
  current: number;
  urgent: number;
  overdue: number;
  average: number;
  level: 'above average' | 'about average' | 'below average';
}

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;

export interface DateRange {
  start: Date;
  end: Date;
}

export type Stage = 'open' | 'in_progress' | 'resolved';

const time = (date: string): number => new Date(date).getTime();

const mean = (values: number[]): number | null =>
  values.length > 0 ? values.reduce((sum, value) => sum + value, 0) / values.length : null;

const stageOf = (ticket: Ticket): Stage => {
  if (ticket.resolved_at) return 'resolved';
  return ticket.status === 'Newly Reported' || ticket.status === 'Received' ? 'open' : 'in_progress';
};

const resolutionHours = (ticket: Ticket): number | null =>
  ticket.resolved_at ? (time(ticket.resolved_at) - time(ticket.created_at)) / HOUR_MS : null;

const averageResolution = (tickets: Ticket[]): number | null =>
  mean(tickets.map(resolutionHours).filter((hours): hours is number => hours !== null));

const isOverdue = (ticket: Ticket, now: Date): boolean =>
  !ticket.resolved_at && !!ticket.due_date && time(ticket.due_date) < now.getTime();

const inRange = (date: string | undefined, { start, end }: DateRange): boolean =>
  !!date && time(date) >= start.getTime() && time(date) <= end.getTime();

/** The start of each local day in the range, oldest first. */
const daysIn = ({ start, end }: DateRange): Date[] => {
  const days: Date[] = [];
  const day = new Date(start.getFullYear(), start.getMonth(), start.getDate());
  while (day <= end) {
    days.push(new Date(day));
    day.setDate(day.getDate() + 1);
  }
  return days;
};

const sameDay = (date: string | undefined, day: Date): boolean =>
  !!date && new Date(date).toDateString() === day.toDateString();

export const getOverview = (tickets: Ticket[], range: DateRange, now = new Date()): Overview => {
  const resolved = tickets.filter(ticket => inRange(ticket.resolved_at, range));
  const withDueDate = resolved.filter(ticket => ticket.due_date);
  const onTime = withDueDate.filter(ticket => time(ticket.resolved_at!) <= time(ticket.due_date!));
  const firstResponses = tickets
    .filter(ticket => inRange(ticket.created_at, range) && ticket.history.length > 1)
    .map(ticket => (time(ticket.history[1].at) - time(ticket.created_at)) / HOUR_MS);
  const lastWeek = tickets
    .flatMap(ticket => ticket.history)
    .filter(change => change.by && now.getTime() - time(change.at) <= 7 * DAY_MS);

  return {
    total: tickets.length,
    open: tickets.filter(ticket => !ticket.resolved_at).length,
    resolved_this_period: resolved.length,
    avg_resolution_hours: averageResolution(resolved),
    avg_first_response_hours: mean(firstResponses),
    on_time_percent: withDueDate.length > 0 ? (onTime.length / withDueDate.length) * 100 : null,
    active_staff: new Set(lastWeek.map(change => change.by)).size
  };
};

export const getTrends = (tickets: Ticket[], range: DateRange): TrendDay[] =>
  daysIn(range).map(day => {
    const created = tickets.filter(ticket => sameDay(ticket.created_at, day)).length;
    const resolved = tickets.filter(ticket => sameDay(ticket.resolved_at, day)).length;
    return { day: day.toISOString(), created, resolved, net_change: created - resolved };
  });

/** Current staff, and anyone since removed who still has tickets. */
const team = (staff: Entry[], tickets: Ticket[]) =>
  staff
    .map(person => ({ person, assigned: tickets.filter(ticket => ticket.assigned_to === person.id) }))
    .filter(({ person, assigned }) => !person.removed || assigned.length > 0);

export const getTeam = (tickets: Ticket[], staff: Entry[], now = new Date()): TeamMember[] =>
  team(staff, tickets).map(({ person, assigned }) => {
    const resolved = assigned.filter(ticket => ticket.resolved_at);
    return {
      id: person.id,
      name: labelOf(person),
      assigned: assigned.length,
      resolved: resolved.length,
      open: assigned.length - resolved.length,
      overdue: assigned.filter(ticket => isOverdue(ticket, now)).length,
      avg_resolution_hours: averageResolution(resolved)
    };
  });

export const getStages = (tickets: Ticket[], now = new Date()): StageCount[] =>
  (['open', 'in_progress', 'resolved'] as const).flatMap(stage => {
    const matching = tickets.filter(ticket => stageOf(ticket) === stage);
    if (matching.length === 0) return [];
    // A resolved ticket stops ageing on the day it was resolved.
    const ages = matching.map(
      ticket => ((ticket.resolved_at ? time(ticket.resolved_at) : now.getTime()) - time(ticket.created_at)) / DAY_MS
    );
    return [{ stage, count: matching.length, avg_age_days: mean(ages)! }];
  });

export const getPriorities = (tickets: Ticket[]): PriorityCount[] =>
  (['urgent', 'high', 'medium', 'low'] as const).map(priority => {
    const matching = tickets.filter(ticket => ticket.priority === priority);
    const count = (stage: Stage) => matching.filter(ticket => stageOf(ticket) === stage).length;
    return {
      priority,
      open: count('open'),
      in_progress: count('in_progress'),
      resolved: count('resolved'),
      total: matching.length,
      avg_resolution_hours: averageResolution(matching)
    };
  });

/** One row per collection, plus one for tickets with none, so the rows always add up to every ticket. */
export const getCollectionTotals = (tickets: Ticket[], collections: Entry[]): CollectionTotal[] => {
  const row = (id: string, name: string, matching: Ticket[]): CollectionTotal => {
    const resolved = matching.filter(ticket => ticket.resolved_at);
    return {
      id,
      name,
      total: matching.length,
      resolved: resolved.length,
      open: matching.length - resolved.length,
      avg_resolution_hours: averageResolution(resolved)
    };
  };
  const without = tickets.filter(ticket => !collections.some(collection => collection.id === ticket.collection_id));
  return [
    ...collections
      .map(entry => ({ entry, total: row(entry.id, labelOf(entry), tickets.filter(t => t.collection_id === entry.id)) }))
      .filter(({ entry, total }) => !entry.removed || total.total > 0)
      .map(({ total }) => total),
    ...(without.length > 0 ? [row('none', 'No collection', without)] : [])
  ];
};

export const getWorkload = (tickets: Ticket[], staff: Entry[], now = new Date()): Workload[] => {
  const current = team(staff, tickets.filter(ticket => !ticket.resolved_at));
  const average = mean(current.map(({ assigned }) => assigned.length)) ?? 0;

  return current
    .map(({ person, assigned }): Workload => ({
      id: person.id,
      name: labelOf(person),
      current: assigned.length,
      urgent: assigned.filter(ticket => ticket.priority === 'urgent').length,
      overdue: assigned.filter(ticket => isOverdue(ticket, now)).length,
      average,
      level:
        assigned.length > average * 1.5 ? 'above average'
        : assigned.length < average * 0.5 ? 'below average'
        : 'about average'
    }))
    .sort((a, b) => b.current - a.current);
};
