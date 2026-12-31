import { FC } from 'react';
import { Dialog } from './Dialog';

const TOPICS: [heading: string, text: string][] = [
  ['Two boards', 'Problem Items is for things that need fixing. Suggestions is for ideas, such as a new item to buy.'],
  ['Moving a ticket', 'Drag the card to another column, or pick a column from the list on the card.'],
  ['Finding tickets', 'Use the buttons above the board. They work together, so you can pick Urgent and one branch.'],
  [
    'Items and returns',
    'Items lists what you lend and what should be in each box. When a box comes back, scan its barcode there and tick off the parts. Anything missing goes on a ticket.'
  ],
  [
    'Missing parts',
    'An item has one open ticket for missing parts, and each check keeps it up to date. When everything has turned up, the ticket moves to Resolved.'
  ],
  ['Item history', 'Give a ticket the item’s barcode. Every ticket with that barcode then shows under Item history.'],
  ['Working as', 'Pick your name at the top so the history shows who made each change. There is no password.'],
  [
    'What is saved',
    'Your setup, items, tickets and their history, in this browser on this computer. Other computers can’t see them. Anyone who uses this browser can.'
  ],
  [
    'Backups',
    'Clearing the browser’s data deletes everything, so download a backup every week and keep it off this computer. Restoring one replaces what is here. The board reminds you when a backup is due.'
  ],
  [
    'Borrowers’ details',
    'Leave names and contact details out of tickets. Anyone who uses this browser can read them, and they go into every backup.'
  ]
];

export const HelpDialog: FC<{ onClose: () => void }> = ({ onClose }) => (
  <Dialog title="How FlowTracker works" onClose={onClose}>
    <dl className="space-y-4 text-sm">
      {TOPICS.map(([heading, text]) => (
        <div key={heading}>
          <dt className="font-semibold text-gray-900">{heading}</dt>
          <dd className="mt-0.5 text-gray-600">{text}</dd>
        </div>
      ))}
    </dl>
  </Dialog>
);
