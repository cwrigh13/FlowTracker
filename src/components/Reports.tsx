import { FC, ReactNode, useMemo, useState } from 'react';
import { useLibrary } from '../contexts/LibraryContext';
import {
  Overview, getCollectionTotals, getOverview, getPriorities, getStages, getTeam, getTrends, getWorkload
} from '../services/metrics';
import { plainButton, toggle } from './styles';

type Tab = 'overview' | 'team' | 'trends';

const TABS: { id: Tab; label: string }[] = [
  { id: 'overview', label: 'Overview' },
  { id: 'team', label: 'Team' },
  { id: 'trends', label: 'Day by day' }
];

const STAGES = {
  open: { label: 'New', colour: '#18181b' },
  in_progress: { label: 'In progress', colour: '#52525b' },
  resolved: { label: 'Resolved', colour: '#a1a1aa' }
};

const PRIORITY_COLOURS = { urgent: '#b0372d', high: '#18181b', medium: '#71717a', low: '#a1a1aa' };

const formatHours = (hours: number | null): string => {
  if (hours === null) return '-';
  if (hours < 1) return `${Math.round(hours * 60)} min`;
  if (hours < 24) return `${hours.toFixed(1)} hours`;
  return `${(hours / 24).toFixed(1)} days`;
};

const percent = (part: number, whole: number): number => (whole > 0 ? Math.round((part / whole) * 100) : 0);

const Panel: FC<{ title: string; children: ReactNode }> = ({ title, children }) => (
  <section className="rounded-xl border border-gray-200 bg-white p-4 sm:p-6">
    <h2 className="mb-4 text-base font-semibold text-gray-900">{title}</h2>
    {children}
  </section>
);

const Bar: FC<{ label: string; count: number; share: number; colour: string; note?: string }> = ({
  label, count, share, colour, note
}) => (
  <div>
    <div className="mb-1 flex items-center justify-between text-sm">
      <span className="font-medium text-gray-700">{label}</span>
      <span className="tabular-nums text-gray-600">{count} <span className="text-xs text-gray-500">({share}%)</span></span>
    </div>
    <div aria-hidden="true" className="h-2.5 w-full rounded-full bg-gray-200">
      <div className="h-2.5 rounded-full" style={{ width: `${share}%`, backgroundColor: colour }} />
    </div>
    {note && <p className="mt-1 text-xs text-gray-500">{note}</p>}
  </div>
);

const Table: FC<{ caption: string; headings: string[]; rows: { key: string; cells: ReactNode[] }[] }> = ({
  caption, headings, rows
}) => (
  // Focusable so a keyboard can scroll it sideways on a narrow screen.
  <div className="relative overflow-x-auto" tabIndex={0} role="region" aria-label={caption}>
    <table className="min-w-full text-sm">
      <thead>
        <tr className="border-b border-gray-200 text-xs text-gray-500">
          {headings.map((heading, index) => (
            <th key={heading} scope="col" className={`whitespace-nowrap py-2 font-medium ${index === 0 ? 'pr-4 text-left' : 'px-3 text-right'}`}>
              {heading}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map(({ key, cells: [first, ...others] }) => (
          <tr key={key} className="border-b border-gray-100 last:border-0">
            <th scope="row" className="py-2.5 pr-4 text-left font-medium text-gray-900">{first}</th>
            {others.map((cell, index) => (
              <td key={index} className="whitespace-nowrap px-3 py-2.5 text-right tabular-nums text-gray-700">{cell}</td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  </div>
);

const Cards: FC<{ overview: Overview; hasStaff: boolean }> = ({ overview, hasStaff }) => {
  const cards = [
    ['Open tickets', overview.open, `of ${overview.total} altogether`],
    ['Resolved', overview.resolved_this_period, 'in this period'],
    ['Time to resolve', formatHours(overview.avg_resolution_hours), 'on average'],
    ['First move', formatHours(overview.avg_first_response_hours), 'after a ticket is created'],
    // Only tickets with a due date can be on time, and the ticket form doesn't ask for one yet.
    ...(overview.on_time_percent === null ? [] : [['On time', `${Math.round(overview.on_time_percent)}%`, 'by their due date']]),
    ...(hasStaff ? [['Active staff', overview.active_staff, 'made a change in 7 days']] : [])
  ];
  return (
    <dl className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
      {cards.map(([title, value, note]) => (
        <div key={title} className="flex flex-col rounded-lg border border-gray-200 bg-white p-4">
          <dt className="text-sm font-medium text-gray-600">{title}</dt>
          <dd className="mt-1 text-xl font-semibold tabular-nums text-gray-900">
            {value}
            <span className="block text-xs font-normal text-gray-500">{note}</span>
          </dd>
        </div>
      ))}
    </dl>
  );
};

export const Reports: FC<{ onBack: () => void }> = ({ onBack }) => {
  const { board, library, tickets } = useLibrary();
  const [days, setDays] = useState(30);
  const [tab, setTab] = useState<Tab>('overview');

  const report = useMemo(() => {
    const end = new Date();
    const start = new Date(end);
    start.setDate(end.getDate() - days);
    const range = { start, end };
    return {
      overview: getOverview(tickets, range, end),
      stages: getStages(tickets, end),
      priorities: getPriorities(tickets),
      collections: getCollectionTotals(tickets, library.collections),
      team: getTeam(tickets, library.staff, end),
      workload: getWorkload(tickets, library.staff, end),
      trends: getTrends(tickets, range).reverse()
    };
  }, [tickets, library, days]);

  const tabs = library.staff.length > 0 ? TABS : TABS.filter(({ id }) => id !== 'team');

  return (
    <main className="mx-auto w-full max-w-6xl p-4 sm:p-6 lg:p-8">
      <button type="button" onClick={onBack} className={`${plainButton} mb-4`}>Back to the board</button>
      <h1 className="text-xl font-semibold text-gray-900">Reports</h1>
      <p className="mb-6 mt-1 text-sm text-gray-600">
        {library.name}{board === 'sample' && ', using made-up tickets'}
      </p>

      {tickets.length === 0 ? (
        <p className="rounded-xl border border-gray-200 bg-white p-6 text-sm text-gray-600">
          Nothing to report yet. The numbers appear once the board has a ticket.
        </p>
      ) : (
        <>
          <div role="group" aria-label="Period" className="mb-3 flex flex-wrap gap-1">
            {[7, 30, 90].map(option => (
              <button key={option} type="button" aria-pressed={days === option} onClick={() => setDays(option)} className={toggle(days === option)}>
                {option} days
              </button>
            ))}
          </div>
          <Cards overview={report.overview} hasStaff={library.staff.length > 0} />

          <div role="group" aria-label="Report" className="mb-4 flex flex-wrap gap-1">
            {tabs.map(({ id, label }) => (
              <button key={id} type="button" aria-pressed={tab === id} onClick={() => setTab(id)} className={toggle(tab === id)}>
                {label}
              </button>
            ))}
          </div>

          {tab === 'overview' && (
            <div className="grid gap-4 lg:grid-cols-2">
              <Panel title="By stage">
                <div className="space-y-4">
                  {report.stages.map(({ stage, count, avg_age_days }) => (
                    <Bar
                      key={stage}
                      label={STAGES[stage].label}
                      colour={STAGES[stage].colour}
                      count={count}
                      share={percent(count, tickets.length)}
                      note={stage === 'resolved'
                        ? `Took ${avg_age_days.toFixed(1)} days on average`
                        : `${avg_age_days.toFixed(1)} days old on average`}
                    />
                  ))}
                </div>
              </Panel>
              <Panel title="By priority">
                <div className="space-y-4">
                  {report.priorities.map(item => (
                    <Bar
                      key={item.priority}
                      label={item.priority[0].toUpperCase() + item.priority.slice(1)}
                      colour={PRIORITY_COLOURS[item.priority]}
                      count={item.total}
                      share={percent(item.total, tickets.length)}
                      note={`${item.open} new, ${item.in_progress} in progress, ${item.resolved} resolved`}
                    />
                  ))}
                </div>
              </Panel>
              <div className="min-w-0 lg:col-span-2">
                <Panel title="By collection">
                  <Table
                    caption="Tickets by collection"
                    headings={['Collection', 'Tickets', 'Open', 'Resolved', 'Time to resolve']}
                    rows={report.collections.map(item => ({
                      key: item.id,
                      cells: [item.name, item.total, item.open, item.resolved, formatHours(item.avg_resolution_hours)]
                    }))}
                  />
                </Panel>
              </div>
            </div>
          )}

          {tab === 'team' && (
            <div className="space-y-4">
              <Panel title="Tickets by person">
                <Table
                  caption="Tickets by person"
                  headings={['Name', 'Assigned', 'Open', 'Overdue', 'Resolved', 'Time to resolve']}
                  rows={report.team.map(person => ({
                    key: person.id,
                    cells: [person.name, person.assigned, person.open, person.overdue, person.resolved, formatHours(person.avg_resolution_hours)]
                  }))}
                />
              </Panel>
              <Panel title="Open tickets each">
                <div className="space-y-4">
                  {report.workload.map(person => (
                    <Bar
                      key={person.id}
                      label={person.name}
                      colour="#18181b"
                      count={person.current}
                      share={percent(person.current, report.workload.reduce((sum, other) => sum + other.current, 0))}
                      note={`${person.level[0].toUpperCase()}${person.level.slice(1)}, ${person.urgent} urgent, ${person.overdue} overdue`}
                    />
                  ))}
                </div>
              </Panel>
            </div>
          )}

          {tab === 'trends' && (
            <Panel title="Day by day">
              <Table
                caption="Tickets day by day"
                headings={['Date', 'Created', 'Resolved', 'Change']}
                rows={report.trends.map(({ day, created, resolved, net_change }) => ({
                  key: day,
                  cells: [new Date(day).toLocaleDateString(), created, resolved, net_change > 0 ? `+${net_change}` : net_change]
                }))}
              />
            </Panel>
          )}
        </>
      )}
    </main>
  );
};
