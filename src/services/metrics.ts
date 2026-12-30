// Works out every number on the Reports screens from the tickets themselves.
import type {
  Collection,
  CollectionStats,
  IssueTrendsData,
  IssueWithHistory,
  MetricsOverview,
  PriorityBreakdown,
  ResolutionTimeData,
  StatusDistribution,
  TeamPerformanceData,
  UserDetail,
  WorkloadBalance
} from './api';

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;

export interface DateRange {
  start: Date;
  end: Date;
}

type Stage = 'open' | 'in_progress' | 'resolved';

const time = (date: string): number => new Date(date).getTime();

const mean = (values: number[]): number | null =>
  values.length > 0 ? values.reduce((sum, value) => sum + value, 0) / values.length : null;

const percentile = (values: number[], fraction: number): number => {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.max(0, Math.ceil(sorted.length * fraction) - 1)];
};

const stageOf = (issue: IssueWithHistory): Stage => {
  if (issue.resolved_at) return 'resolved';
  return issue.status === 'Newly Reported' || issue.status === 'Received' ? 'open' : 'in_progress';
};

const resolutionHours = (issue: IssueWithHistory): number | null =>
  issue.resolved_at ? (time(issue.resolved_at) - time(issue.created_at)) / HOUR_MS : null;

const averageResolution = (issues: IssueWithHistory[]): number | null =>
  mean(issues.map(resolutionHours).filter((hours): hours is number => hours !== null));

const isOverdue = (issue: IssueWithHistory, now: Date): boolean =>
  !issue.resolved_at && !!issue.due_date && time(issue.due_date) < now.getTime();

const inRange = (date: string | undefined, { start, end }: DateRange): boolean =>
  !!date && time(date) >= start.getTime() && time(date) <= end.getTime();

const latest = (dates: string[]): string => dates.reduce((a, b) => (time(a) > time(b) ? a : b));
const earliest = (dates: string[]): string => dates.reduce((a, b) => (time(a) < time(b) ? a : b));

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

export const getOverview = (
  issues: IssueWithHistory[],
  users: UserDetail[],
  range: DateRange,
  now = new Date()
): MetricsOverview => {
  const resolved = issues.filter(issue => inRange(issue.resolved_at, range));
  const withDueDate = resolved.filter(issue => issue.due_date);
  const onTime = withDueDate.filter(issue => time(issue.resolved_at!) <= time(issue.due_date!));
  const firstResponses = issues
    .filter(issue => inRange(issue.created_at, range) && (issue.status_history?.length ?? 0) > 1)
    .map(issue => (time(issue.status_history![1].created_at) - time(issue.created_at)) / HOUR_MS);

  return {
    total_issues: issues.length,
    open_issues: issues.filter(issue => !issue.resolved_at).length,
    resolved_this_period: resolved.length,
    avg_resolution_hours: averageResolution(resolved),
    avg_first_response_hours: mean(firstResponses),
    sla_compliance: withDueDate.length > 0 ? (onTime.length / withDueDate.length) * 100 : null,
    active_users: users.filter(user => user.last_login && now.getTime() - time(user.last_login) <= 7 * DAY_MS).length
  };
};

export const getResolutionTimes = (issues: IssueWithHistory[], range: DateRange): ResolutionTimeData[] =>
  daysIn(range).flatMap(day => {
    const hours = issues
      .filter(issue => sameDay(issue.resolved_at, day))
      .map(issue => resolutionHours(issue)!);
    if (hours.length === 0) return [];
    return [{
      period: day.toISOString(),
      issue_count: hours.length,
      avg_resolution_hours: mean(hours)!,
      median_resolution_hours: percentile(hours, 0.5),
      p90_resolution_hours: percentile(hours, 0.9)
    }];
  });

export const getTrends = (issues: IssueWithHistory[], range: DateRange): IssueTrendsData[] =>
  daysIn(range).map(day => {
    const created = issues.filter(issue => sameDay(issue.created_at, day)).length;
    const resolved = issues.filter(issue => sameDay(issue.resolved_at, day)).length;
    return { period: day.toISOString(), created, resolved, net_change: created - resolved };
  });

const staffOnly = (users: UserDetail[]): UserDetail[] =>
  users.filter(user => user.is_active && user.role !== 'patron');

export const getTeamPerformance = (
  issues: IssueWithHistory[],
  users: UserDetail[],
  now = new Date()
): TeamPerformanceData[] =>
  staffOnly(users).map(user => {
    const assigned = issues.filter(issue => issue.assigned_to === user.id);
    const resolved = assigned.filter(issue => issue.resolved_at);
    return {
      user_id: user.id,
      user_name: `${user.first_name} ${user.last_name}`,
      role: user.role,
      assigned_issues: assigned.length,
      resolved_issues: resolved.length,
      open_issues: assigned.length - resolved.length,
      overdue_issues: assigned.filter(issue => isOverdue(issue, now)).length,
      avg_resolution_hours: averageResolution(resolved),
      last_activity: user.last_login ?? user.updated_at
    };
  });

export const getStatusCounts = (issues: IssueWithHistory[], now = new Date()): StatusDistribution[] =>
  (['open', 'in_progress', 'resolved'] as const).flatMap(stage => {
    const matching = issues.filter(issue => stageOf(issue) === stage);
    if (matching.length === 0) return [];
    // A resolved ticket stops ageing on the day it was resolved.
    const ages = matching.map(
      issue => ((issue.resolved_at ? time(issue.resolved_at) : now.getTime()) - time(issue.created_at)) / DAY_MS
    );
    return [{
      status: stage,
      count: matching.length,
      avg_age_days: mean(ages)!,
      oldest_issue_date: earliest(matching.map(issue => issue.created_at)),
      most_recent_update: latest(matching.map(issue => issue.updated_at))
    }];
  });

export const getPriorities = (issues: IssueWithHistory[]): PriorityBreakdown[] =>
  (['urgent', 'high', 'medium', 'low'] as const).map(priority => {
    const matching = issues.filter(issue => issue.priority === priority);
    const count = (stage: Stage) => matching.filter(issue => stageOf(issue) === stage).length;
    return {
      priority,
      open: count('open'),
      in_progress: count('in_progress'),
      resolved: count('resolved'),
      total: matching.length,
      avg_resolution_hours: averageResolution(matching)
    };
  });

export const getCollectionTotals = (issues: IssueWithHistory[], collections: Collection[]): CollectionStats[] =>
  collections.map(collection => {
    const matching = issues.filter(issue => issue.collections?.some(c => c.id === collection.id));
    const resolved = matching.filter(issue => issue.resolved_at);
    return {
      collection_id: collection.id,
      collection_name: collection.name,
      collection_color: collection.color,
      issue_count: matching.length,
      resolved_count: resolved.length,
      open_issues: matching.length - resolved.length,
      avg_resolution_hours: averageResolution(resolved),
      most_recent_issue: matching.length > 0 ? latest(matching.map(issue => issue.created_at)) : null
    };
  });

export const getWorkload = (
  issues: IssueWithHistory[],
  users: UserDetail[],
  now = new Date()
): WorkloadBalance[] => {
  const current = staffOnly(users).map(user => ({
    user,
    assigned: issues.filter(issue => issue.assigned_to === user.id && !issue.resolved_at)
  }));
  const average = mean(current.map(({ assigned }) => assigned.length)) ?? 0;

  return current
    .map(({ user, assigned }): WorkloadBalance => ({
      user_id: user.id,
      user_name: `${user.first_name} ${user.last_name}`,
      current_workload: assigned.length,
      open_count: assigned.filter(issue => stageOf(issue) === 'open').length,
      in_progress_count: assigned.filter(issue => stageOf(issue) === 'in_progress').length,
      urgent_count: assigned.filter(issue => issue.priority === 'urgent').length,
      overdue_count: assigned.filter(issue => isOverdue(issue, now)).length,
      avg_workload: average,
      workload_status:
        assigned.length > average * 1.5 ? 'overloaded' : assigned.length < average * 0.5 ? 'underutilized' : 'balanced'
    }))
    .sort((a, b) => b.current_workload - a.current_workload);
};
