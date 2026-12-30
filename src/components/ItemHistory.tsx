import { FC } from 'react';
import { useLibrary } from '../contexts/LibraryContext';
import { choices, labelOf, nameOf } from '../services/library';
import { itemHistory } from '../services/tickets';
import type { Ticket } from '../types';

const formatDate = (date: string): string =>
  new Date(date).toLocaleString(undefined, {
    year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit'
  });

export const ItemHistory: FC<{ ticket: Ticket }> = ({ ticket }) => {
  const { library, tickets } = useLibrary();
  const history = itemHistory(tickets, ticket.item_id);
  const by = (id?: string) => {
    const name = nameOf(library.staff, id);
    return name ? ` by ${name}` : '';
  };

  // Without a barcode there is still this ticket's own story to show.
  const shown = history.length > 0 ? history : [ticket];

  return (
    <div className="space-y-4">
      <p className="rounded-md bg-gray-100 p-3 text-sm text-gray-700">
        {!ticket.item_id
          ? 'This ticket has no barcode, so only its own history shows. Add a barcode to see every ticket for the item.'
          : history.length === 1
          ? `This is the only ticket for ${ticket.item_id}.`
          : `${history.length} tickets for ${ticket.item_id}, newest first.`}
      </p>

      {shown.map(entry => {
        const assignee = choices(library.staff, entry.assigned_to).find(person => person.id === entry.assigned_to);
        return (
          <article
            key={entry.id}
            className={`rounded-lg border p-4 ${entry.id === ticket.id ? 'border-gray-900' : 'border-gray-200'}`}
          >
            <h3 className="font-semibold text-gray-900">{entry.title}</h3>
            {entry.id === ticket.id && history.length > 1 && <p className="text-xs text-gray-500">The ticket you opened</p>}
            {entry.description && <p className="mt-1 text-sm text-gray-600">{entry.description}</p>}
            <ol className="mt-3 space-y-2 border-l-2 border-gray-200 pl-3 text-sm">
              {entry.history.map((change, index) => (
                <li key={index}>
                  <span className="font-medium text-gray-900">{change.status}</span>
                  <span className="block text-xs text-gray-500">{formatDate(change.at)}{by(change.by)}</span>
                </li>
              ))}
            </ol>
            {assignee && <p className="mt-3 text-xs text-gray-500">Assigned to {labelOf(assignee)}</p>}
          </article>
        );
      })}
    </div>
  );
};
