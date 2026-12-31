import { FC, useState } from 'react';
import { useLibrary } from '../contexts/LibraryContext';
import { CheckResult, countParts, missingTicketFor, openTicketsFor, partLabel } from '../services/items';
import { labelOf } from '../services/library';
import type { Item, Part } from '../types';
import { Dialog } from './Dialog';
import { TicketDialog } from './TicketDialog';
import { field, plainButton, primaryButton } from './styles';

const ALL = Infinity;

interface CheckDialogProps {
  item: Item;
  onClose: () => void;
  onDone: (result: CheckResult) => void;
  onEdit: () => void;
}

/** Checks an item's box when it comes back: tick what is there, and the rest goes on a ticket. */
export const CheckDialog: FC<CheckDialogProps> = ({ item, onClose, onDone, onEdit }) => {
  const { library, tickets, checkReturn } = useLibrary();
  // How many of each part are in the box. Ticking a part means all of them, however many that is.
  const [here, setHere] = useState<Record<string, number>>({});
  const [turnedUp, setTurnedUp] = useState<string[]>([]);
  const [isReporting, setIsReporting] = useState(false);

  const listed = missingTicketFor(tickets, item)?.missing ?? [];
  const missingBefore = (part: Part) =>
    Math.min(part.count, listed.find(other => other.id === part.id)?.count ?? 0);
  // Parts already on a ticket aren't expected back, unless someone says they turned up.
  const expected = (part: Part) => part.count - (turnedUp.includes(part.id) ? 0 : missingBefore(part));

  const alreadyMissing = item.parts.filter(part => missingBefore(part) > 0);
  const toCheck = item.parts.filter(part => expected(part) > 0);
  const absent = (part: Part) => expected(part) - Math.min(expected(part), here[part.id] ?? 0);
  const newlyMissing = toCheck.map(part => ({ ...part, count: absent(part) })).filter(part => part.count > 0);
  const isStarted = Object.keys(here).length > 0;

  const otherTickets = openTicketsFor(tickets, item).filter(ticket => !ticket.missing?.length);
  const place = library.branches.find(branch => branch.id === item.branch_id);

  const set = (part: Part, count: number) => setHere(all => ({ ...all, [part.id]: count }));

  const finish = async (allHere: boolean) => {
    const missing = item.parts
      .map(part => ({ ...part, count: part.count - expected(part) + (allHere ? 0 : absent(part)) }))
      .filter(part => part.count > 0);
    const result = await checkReturn(item, missing);
    if (result) onDone(result);
  };

  const allHereButton = (
    <button
      key="all"
      type="button"
      onClick={() => finish(true)}
      className={isStarted && newlyMissing.length > 0 ? plainButton : primaryButton}
    >
      {alreadyMissing.some(part => !turnedUp.includes(part.id)) ? 'Nothing else is missing' : 'All here'}
    </button>
  );
  const missingButton = newlyMissing.length > 0 && (
    <button key="missing" type="button" onClick={() => finish(false)} className={isStarted ? primaryButton : plainButton}>
      Report {countParts(newlyMissing)} missing
    </button>
  );

  return (
    <>
      <Dialog title={item.name} onClose={onClose}>
        <p className="-mt-3 mb-4 break-words text-sm text-gray-600">
          {item.barcode}{place && `, ${labelOf(place)}`}
        </p>

        {otherTickets.length > 0 && (
          <div className="mb-4 rounded-md bg-gray-100 p-3 text-sm text-gray-700">
            <p className="font-medium text-gray-900">Already on the board</p>
            <ul className="mt-1 space-y-1">
              {otherTickets.map(ticket => <li key={ticket.id} className="break-words">{ticket.title} ({ticket.status})</li>)}
            </ul>
          </div>
        )}

        {alreadyMissing.length > 0 && (
          <fieldset className="mb-4 min-w-0 rounded-md bg-amber-50 p-3 text-sm text-amber-800">
            <legend className="float-left mb-1 w-full font-medium">Already missing, and on a ticket. Tick anything that has turned up.</legend>
            {alreadyMissing.map(part => (
              <label key={part.id} className="clear-both flex cursor-pointer items-center gap-3 py-1.5">
                <input
                  type="checkbox"
                  checked={turnedUp.includes(part.id)}
                  onChange={event =>
                    setTurnedUp(ids => (event.target.checked ? [...ids, part.id] : ids.filter(id => id !== part.id)))}
                  className="h-5 w-5 flex-shrink-0 accent-accent-600"
                />
                <span className="min-w-0 break-words">{partLabel({ ...part, count: missingBefore(part) })}</span>
              </label>
            ))}
          </fieldset>
        )}

        {item.parts.length === 0 ? (
          <p className="mb-5 text-sm text-gray-600">
            This item has no contents listed, so there is nothing to tick off.
          </p>
        ) : toCheck.length > 0 && (
          <fieldset className="mb-5 min-w-0">
            <legend className="float-left mb-2 w-full text-sm font-medium text-gray-700">Tick what is in the box</legend>
            <ul className="clear-both divide-y divide-gray-200 rounded-md border border-gray-200">
              {toCheck.map(part => {
                const total = expected(part);
                return (
                  <li key={part.id} className="flex items-center gap-3 pr-3">
                    <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-3 py-3 pl-3">
                      <input
                        type="checkbox"
                        checked={absent(part) === 0}
                        onChange={event => set(part, event.target.checked ? ALL : 0)}
                        className="h-5 w-5 flex-shrink-0 accent-accent-600"
                      />
                      <span className="min-w-0 break-words text-gray-900">{partLabel({ ...part, count: total })}</span>
                    </label>
                    {total > 1 && (
                      <input
                        type="number"
                        inputMode="numeric"
                        min={0}
                        max={total}
                        placeholder="How many"
                        aria-label={`How many ${part.name} are here, out of ${total}`}
                        value={part.id in here ? Math.min(here[part.id], total) : ''}
                        onChange={event => {
                          const count = Math.floor(event.target.valueAsNumber);
                          if (count >= 0) set(part, count >= total ? ALL : count);
                          else setHere(({ [part.id]: _cleared, ...others }) => others);
                        }}
                        className={`${field} max-w-[7rem] text-sm`}
                      />
                    )}
                  </li>
                );
              })}
            </ul>
          </fieldset>
        )}

        <div className="flex flex-wrap gap-2">
          {item.parts.length === 0
            ? <button type="button" onClick={onEdit} className={primaryButton}>List its contents</button>
            : isStarted ? [missingButton, allHereButton] : [allHereButton, missingButton]}
          <button type="button" onClick={() => setIsReporting(true)} className={plainButton}>Report damage</button>
        </div>
      </Dialog>

      {isReporting && (
        <TicketDialog
          type="problem"
          start={{
            title: `${item.name}: `, item_id: item.barcode, branch_id: item.branch_id, collection_id: item.collection_id
          }}
          onClose={() => setIsReporting(false)}
        />
      )}
    </>
  );
};
