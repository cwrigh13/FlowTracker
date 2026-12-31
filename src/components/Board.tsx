import { DragEvent, FC, useMemo, useState } from 'react';
import { useLibrary } from '../contexts/LibraryContext';
import { partList } from '../services/items';
import { labelOf, ticketsUsing } from '../services/library';
import { columnsFor, isResolvedStatus } from '../services/tickets';
import type { Entry, EntryList, Priority, Ticket, TicketType } from '../types';
import { TicketDialog } from './TicketDialog';
import { plainButton, primaryButton, toggle } from './styles';

const PRIORITY_DOT: Record<Priority, string> = {
  urgent: 'bg-red-500',
  high: 'bg-amber-400',
  medium: 'bg-gray-400',
  low: 'bg-gray-300'
};

const initials = (name: string): string =>
  name.split(' ').map(word => word[0]).filter(Boolean).slice(0, 2).join('').toUpperCase();

const find = (entries: Entry[], id?: string) => entries.find(entry => entry.id === id);

const TicketCard: FC<{ ticket: Ticket; onEdit: () => void }> = ({ ticket, onEdit }) => {
  const { library, moveTicket } = useLibrary();
  const collection = find(library.collections, ticket.collection_id);
  const branch = find(library.branches, ticket.branch_id);
  const assignee = find(library.staff, ticket.assigned_to);

  const handleDragStart = (event: DragEvent) => {
    event.dataTransfer.setData('ticketId', ticket.id);
    event.dataTransfer.effectAllowed = 'move';
  };

  return (
    <div
      draggable
      onDragStart={handleDragStart}
      className="group relative mb-2 cursor-grab rounded-lg border border-gray-200/80 bg-white p-3.5 shadow-sm transition duration-150 hover:-translate-y-px hover:shadow-md active:cursor-grabbing"
    >
      <button
        type="button"
        onClick={onEdit}
        aria-label={`Edit ticket: ${ticket.title}`}
        title="Edit this ticket"
        className="absolute right-1.5 top-1.5 rounded-md p-2 text-gray-500 transition-colors hover:text-gray-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
      >
        <svg className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
          <path d="M17.414 2.586a2 2 0 00-2.828 0L7 10.172V13h2.828l7.586-7.586a2 2 0 000-2.828z" />
          <path fillRule="evenodd" d="M2 6a2 2 0 012-2h4a1 1 0 010 2H4v10h10v-4a1 1 0 112 0v4a2 2 0 01-2 2H4a2 2 0 01-2-2V6z" clipRule="evenodd" />
        </svg>
      </button>

      <div className="mb-2 flex flex-wrap items-center gap-x-3 gap-y-1 pr-7">
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-gray-700">
          <span aria-hidden="true" className={`h-1.5 w-1.5 rounded-full ${PRIORITY_DOT[ticket.priority]}`} />
          <span className="capitalize"><span className="sr-only">Priority: </span>{ticket.priority}</span>
        </span>
        {assignee && (
          <span className="inline-flex min-w-0 items-center gap-1.5 text-xs text-gray-500">
            <span aria-hidden="true" className="inline-flex h-[18px] w-[18px] flex-shrink-0 items-center justify-center rounded-full bg-gray-900 text-[9px] font-semibold text-white">
              {initials(assignee.name)}
            </span>
            <span className="break-words"><span className="sr-only">Assigned to: </span>{labelOf(assignee)}</span>
          </span>
        )}
      </div>

      <h3 className="break-words text-[15px] font-semibold leading-snug tracking-tight text-gray-900">{ticket.title}</h3>
      {ticket.item_id && <p className="mt-1 break-words text-xs tabular-nums text-gray-500">Barcode: {ticket.item_id}</p>}
      {ticket.description && <p className="mt-2 break-words text-sm leading-relaxed text-gray-600">{ticket.description}</p>}
      {ticket.missing && (
        <p className="mt-2 break-words text-sm leading-relaxed text-gray-600">
          <span className="font-medium text-gray-900">{isResolvedStatus(ticket.status) ? 'Was missing:' : 'Missing:'}</span>{' '}
          {partList(ticket.missing)}
        </p>
      )}
      {(collection || branch) && (
        <div className="mt-3 flex flex-wrap gap-2">
          {collection && (
            <span className="rounded-full bg-gray-100 px-2 py-0.5 text-xs text-gray-600">
              <span className="sr-only">Collection: </span>{labelOf(collection)}
            </span>
          )}
          {branch && (
            <span className="rounded-full bg-gray-100 px-2 py-0.5 text-xs text-gray-600">
              <span className="sr-only">Branch: </span>{labelOf(branch)}
            </span>
          )}
        </div>
      )}

      {/* Keyboard and single-pointer alternative to dragging (WCAG 2.1.1, 2.5.7) */}
      <select
        aria-label={`Move ${ticket.title} to`}
        value={ticket.status}
        onChange={event => moveTicket(ticket.id, event.target.value)}
        className="mt-3 w-full rounded-md border border-gray-200 bg-gray-50 px-2 py-1.5 text-xs text-gray-600 transition-colors hover:border-gray-300 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
      >
        {columnsFor(ticket.type).map(column => <option key={column} value={column}>{column}</option>)}
      </select>
    </div>
  );
};

const Column: FC<{ status: string; tickets: Ticket[]; onEdit: (id: string) => void }> = ({ status, tickets, onEdit }) => {
  const { moveTicket } = useLibrary();
  const [isOver, setIsOver] = useState(false);

  const handleDrop = (event: DragEvent) => {
    event.preventDefault();
    setIsOver(false);
    const id = event.dataTransfer.getData('ticketId');
    if (id) moveTicket(id, status);
  };

  return (
    <section
      aria-label={status}
      onDragOver={event => {
        event.preventDefault();
        event.dataTransfer.dropEffect = 'move';
      }}
      onDragEnter={() => setIsOver(true)}
      onDragLeave={event => !event.currentTarget.contains(event.relatedTarget as Node) && setIsOver(false)}
      onDrop={handleDrop}
      className={`kanban-column flex-shrink-0 rounded-xl p-2 transition-colors duration-200 ${
        isOver ? 'bg-accent-50 ring-1 ring-accent-200' : 'bg-gray-100'
      }`}
    >
      <div className="mb-3 flex items-center justify-between px-2 pt-1.5">
        <h2 className="text-sm font-semibold tracking-tight text-gray-900">{status}</h2>
        <span className="min-w-[22px] rounded-full bg-white px-1.5 py-0.5 text-center text-xs font-medium tabular-nums text-gray-600 shadow-sm">
          {tickets.length}<span className="sr-only"> tickets</span>
        </span>
      </div>
      {tickets.map(ticket => <TicketCard key={ticket.id} ticket={ticket} onEdit={() => onEdit(ticket.id)} />)}
    </section>
  );
};

interface FilterProps {
  name: string;
  all: string;
  options: { value: string; label: string }[];
  value: string;
  onChange: (value: string) => void;
}

const Filter: FC<FilterProps> = ({ name, all, options, value, onChange }) =>
  // With one option there is nothing to filter.
  options.length < 2 ? null : (
    <div role="group" aria-label={`Filter by ${name}`} className="mb-1.5 flex flex-wrap items-center justify-center gap-1">
      {[{ value: '', label: all }, ...options].map(option => (
        <button
          key={option.value}
          type="button"
          aria-pressed={value === option.value}
          onClick={() => onChange(option.value)}
          className={toggle(value === option.value)}
        >
          {option.label}
        </button>
      ))}
    </div>
  );

const NO_FILTERS = { status: '', priority: '', collection: '', branch: '' };

const PRIORITIES = ['low', 'medium', 'high', 'urgent'].map(value => ({
  value, label: value[0].toUpperCase() + value.slice(1)
}));

export const Board: FC<{ onCheckReturn: () => void }> = ({ onCheckReturn }) => {
  const { library, tickets } = useLibrary();
  const [type, setType] = useState<TicketType>('problem');
  const [filters, setFilters] = useState(NO_FILTERS);
  const [editing, setEditing] = useState<string | null>(null);
  const [isCreating, setIsCreating] = useState(false);

  const ofType = useMemo(() => tickets.filter(ticket => ticket.type === type), [tickets, type]);
  const shown = ofType.filter(ticket =>
    (!filters.priority || ticket.priority === filters.priority)
    && (!filters.collection || ticket.collection_id === filters.collection)
    && (!filters.branch || ticket.branch_id === filters.branch));

  // A removed branch or collection can still be filtered by while tickets on this board use it.
  const optionsFrom = (list: EntryList) =>
    library[list]
      .filter(entry => !entry.removed || ticketsUsing(ofType, list, entry.id).length > 0)
      .map(entry => ({ value: entry.id, label: labelOf(entry) }));

  const columns = columnsFor(type);
  const visibleColumns = columns.filter(column => !filters.status || column === filters.status);
  const matches = shown.filter(ticket => visibleColumns.includes(ticket.status));
  const set = (changes: Partial<typeof NO_FILTERS>) => setFilters(current => ({ ...current, ...changes }));
  const editingTicket = tickets.find(ticket => ticket.id === editing);
  const kind = type === 'problem' ? 'problem items' : 'suggestions';

  return (
    <>
      <div className="mb-5 flex flex-wrap items-center justify-center gap-3">
        <div role="group" aria-label="Board" className="inline-flex items-center gap-1 rounded-full bg-gray-200/70 p-1">
          {(['problem', 'suggestion'] as const).map(option => (
            <button
              key={option}
              type="button"
              aria-pressed={type === option}
              onClick={() => {
                setType(option);
                setFilters(NO_FILTERS);
              }}
              className={`rounded-full px-5 py-1.5 text-sm font-medium transition focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 ${
                type === option ? 'bg-white text-gray-900 shadow' : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              {option === 'problem' ? 'Problem Items' : 'Suggestions'}
            </button>
          ))}
        </div>
        <button type="button" onClick={() => setIsCreating(true)} className={primaryButton}>
          <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
            <path d="M8 3v10M3 8h10" />
          </svg>
          New ticket
        </button>
        <button type="button" onClick={onCheckReturn} className={plainButton}>Check a return</button>
      </div>

      {ofType.length > 0 && (
        <div className="mb-6">
          <Filter
            name="status" all="All statuses" value={filters.status} onChange={status => set({ status })}
            options={columns.map(column => ({ value: column, label: column }))}
          />
          <Filter name="priority" all="All priorities" value={filters.priority} onChange={priority => set({ priority })} options={PRIORITIES} />
          <Filter
            name="collection" all="All collections" value={filters.collection} onChange={collection => set({ collection })}
            options={optionsFrom('collections')}
          />
          <Filter
            name="branch" all="All branches" value={filters.branch} onChange={branch => set({ branch })}
            options={optionsFrom('branches')}
          />
        </div>
      )}

      <div role="status">
        {ofType.length === 0 && (
          <p className="mb-6 text-center text-sm text-gray-600">
            No {kind} yet. {type === 'problem'
              ? 'Press New ticket when something breaks or goes missing.'
              : 'Press New ticket when someone has an idea.'}
          </p>
        )}
        {ofType.length > 0 && matches.length === 0 && (
          <div className="mb-6 flex flex-wrap items-center justify-center gap-3 text-sm text-gray-600">
            No {kind} match these filters.
            <button type="button" onClick={() => setFilters(NO_FILTERS)} className={plainButton}>Clear the filters</button>
          </div>
        )}
      </div>

      {/* relative keeps the hidden screen-reader labels inside this box, so only the board scrolls sideways */}
      <main className="relative flex-grow overflow-x-auto pb-4">
        <div className="mx-auto flex w-max min-w-max space-x-3">
          {visibleColumns.map(status => (
            <Column key={status} status={status} tickets={shown.filter(ticket => ticket.status === status)} onEdit={setEditing} />
          ))}
        </div>
      </main>

      {isCreating && <TicketDialog type={type} onClose={() => setIsCreating(false)} />}
      {editingTicket && <TicketDialog key={editingTicket.id} ticket={editingTicket} type={type} onClose={() => setEditing(null)} />}
    </>
  );
};
