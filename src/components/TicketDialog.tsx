import { FC, FormEvent, useState } from 'react';
import { useLibrary } from '../contexts/LibraryContext';
import { findItem } from '../services/items';
import { changesFrom, onlyChoice } from '../services/library';
import type { Priority, Ticket, TicketDetails, TicketType } from '../types';
import { Dialog } from './Dialog';
import { ItemHistory } from './ItemHistory';
import { Picker } from './Picker';
import { field, fieldLabel, plainButton, primaryButton, toggle } from './styles';

interface TicketDialogProps {
  /** The ticket to edit. Leave out to create one. */
  ticket?: Ticket;
  /** What a new ticket starts with. */
  start?: Partial<TicketDetails>;
  type: TicketType;
  onClose: () => void;
}

export const TicketDialog: FC<TicketDialogProps> = ({ ticket, start, type, onClose }) => {
  const { board, library, createTicket, editTicket } = useLibrary();
  // What the ticket was when this window opened, so that only what someone changes here gets saved.
  const [opened] = useState(ticket);
  const [tab, setTab] = useState<'details' | 'history'>('details');
  const [titleMissing, setTitleMissing] = useState(false);
  const [details, setDetails] = useState<TicketDetails>(() => ({
    title: ticket?.title ?? '',
    description: ticket?.description ?? '',
    item_id: ticket?.item_id ?? '',
    priority: ticket?.priority ?? 'medium',
    type: ticket?.type ?? type,
    branch_id: ticket ? ticket.branch_id : onlyChoice(library.branches),
    collection_id: ticket?.collection_id,
    assigned_to: ticket?.assigned_to,
    ...start
  }));

  const set = (changes: Partial<TicketDetails>) => setDetails(current => ({ ...current, ...changes }));
  const isProblem = details.type === 'problem';
  const item = findItem(library.items, details.item_id);

  const setBarcode = (barcode: string) => {
    const found = findItem(library.items, barcode);
    set({
      item_id: barcode,
      // Fill in what the item list knows, but never over a choice already made.
      collection_id: details.collection_id ?? found?.collection_id,
      branch_id: details.branch_id ?? found?.branch_id
    });
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const tidy = {
      ...details,
      title: details.title.trim(),
      description: details.description.trim(),
      item_id: details.item_id.trim()
    };
    if (!tidy.title) {
      setTitleMissing(true);
      document.getElementById('ticket-title')?.focus();
      return;
    }
    const isSaved = await (opened ? editTicket(opened.id, changesFrom(opened, tidy)) : createTicket(tidy));
    if (isSaved) onClose();
  };

  return (
    <Dialog title={ticket ? 'Edit ticket' : 'New ticket'} onClose={onClose}>
      {ticket && (
        <div role="group" aria-label="Show" className="mb-5 flex gap-1">
          <button type="button" aria-pressed={tab === 'details'} onClick={() => setTab('details')} className={toggle(tab === 'details')}>
            Details
          </button>
          <button type="button" aria-pressed={tab === 'history'} onClick={() => setTab('history')} className={toggle(tab === 'history')}>
            Item history
          </button>
        </div>
      )}

      {ticket && tab === 'history' ? <ItemHistory ticket={ticket} /> : (
        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          {!ticket && (
            <div role="group" aria-label="Kind of ticket" className="flex gap-1">
              {(['problem', 'suggestion'] as const).map(kind => (
                <button
                  key={kind}
                  type="button"
                  aria-pressed={details.type === kind}
                  onClick={() => set({ type: kind })}
                  className={toggle(details.type === kind)}
                >
                  {kind === 'problem' ? 'A problem' : 'A suggestion'}
                </button>
              ))}
            </div>
          )}

          <div>
            <label htmlFor="ticket-title" className={fieldLabel}>
              {isProblem ? 'Item and what’s wrong' : 'Your suggestion'}
            </label>
            <input
              id="ticket-title"
              type="text"
              value={details.title}
              required
              aria-invalid={titleMissing && !details.title.trim()}
              aria-describedby={titleMissing ? 'ticket-title-error' : undefined}
              onChange={event => set({ title: event.target.value })}
              className={field}
            />
            {titleMissing && !details.title.trim() && (
              <p id="ticket-title-error" role="alert" className="mt-1.5 text-sm text-red-700">Enter a few words here.</p>
            )}
          </div>

          <div>
            <label htmlFor="ticket-barcode" className={fieldLabel}>Barcode (optional)</label>
            <input
              id="ticket-barcode"
              type="text"
              value={details.item_id}
              autoComplete="off"
              aria-describedby={item ? 'ticket-item' : undefined}
              onChange={event => setBarcode(event.target.value)}
              // Many scanners press Enter after the barcode. Don't let that save a half-filled ticket.
              onKeyDown={event => event.key === 'Enter' && event.preventDefault()}
              className={field}
            />
            {item && <p id="ticket-item" className="mt-1.5 break-words text-sm text-gray-600">On your item list: {item.name}</p>}
          </div>

          <div>
            <label htmlFor="ticket-description" className={fieldLabel}>Details (optional)</label>
            <textarea
              id="ticket-description"
              rows={3}
              aria-describedby={board === 'own' ? 'ticket-privacy' : undefined}
              value={details.description}
              onChange={event => set({ description: event.target.value })}
              className={field}
            />
            {board === 'own' && (
              <p id="ticket-privacy" className="mt-1.5 text-sm text-gray-600">
                Leave out borrowers’ names and contact details. Anyone who uses this browser can read this.
              </p>
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Picker
              id="ticket-collection" label="Collection" none="Not chosen"
              entries={library.collections} value={details.collection_id} onChange={id => set({ collection_id: id })}
            />
            <Picker
              id="ticket-branch" label="Branch" none="Not chosen"
              entries={library.branches} value={details.branch_id} onChange={id => set({ branch_id: id })}
            />
            <div>
              <label htmlFor="ticket-priority" className={fieldLabel}>Priority</label>
              <select
                id="ticket-priority"
                value={details.priority}
                onChange={event => set({ priority: event.target.value as Priority })}
                className={field}
              >
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
                <option value="urgent">Urgent</option>
              </select>
            </div>
            {library.staff.length > 0 && (
              <Picker
                id="ticket-assignee" label="Assigned to" none="Nobody yet"
                entries={library.staff} value={details.assigned_to} onChange={id => set({ assigned_to: id })}
              />
            )}
          </div>

          <div className="flex flex-wrap gap-2 pt-2">
            <button type="submit" className={primaryButton}>{ticket ? 'Save changes' : 'Create ticket'}</button>
            <button type="button" onClick={onClose} className={plainButton}>Cancel</button>
          </div>
        </form>
      )}
    </Dialog>
  );
};
