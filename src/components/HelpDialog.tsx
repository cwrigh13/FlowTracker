import { FC } from 'react';
import { Dialog } from './Dialog';

const TOPICS: [heading: string, text: string][] = [
  ['Two boards', 'Problem Items is for things that need fixing. Suggestions is for ideas, such as a new item to buy.'],
  ['Moving a ticket', 'Drag the card to another column, or pick a column from the list on the card.'],
  ['Finding tickets', 'Use the buttons above the board. They work together, so you can pick Urgent and one branch.'],
  ['Item history', 'Give a ticket the item’s barcode. Every ticket with that barcode then shows under Item history.'],
  ['Working as', 'Pick your name at the top so the history shows who made each change. There is no password.'],
  [
    'What is saved',
    'Only your library’s setup, in this browser on this computer. Tickets disappear when you reload or close the page.'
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
