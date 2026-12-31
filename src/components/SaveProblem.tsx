import { FC } from 'react';
import { Problem, useLibrary } from '../contexts/LibraryContext';
import { quietButton } from './styles';

const REASONS: Record<Problem, string> = {
  refused:
    'This browser refused to save it, and may be out of room. Everything saved before is safe. Download a backup, then try again.',
  newer: 'Another tab is using a newer version of FlowTracker. Reload this page, then make the change again.',
  damaged: 'The records saved in this browser can’t be read any more. This page still has a good copy, so go to Backup and download it now.'
};

/** Says that a change wasn't made. It sits above any open window, where the person is working. */
export const SaveProblem: FC = () => {
  const { problem, clearProblem } = useLibrary();
  if (!problem) return null;
  return (
    <div role="alert" className="pointer-events-none fixed inset-x-0 top-0 z-20 flex justify-center p-3">
      <div className="pointer-events-auto flex max-w-lg items-start gap-3 rounded-lg border border-red-200 bg-red-50 p-3.5 text-sm text-red-800 shadow-lg">
        <p><strong className="font-semibold">That change wasn’t saved.</strong> {REASONS[problem]}</p>
        <button type="button" onClick={clearProblem} aria-label="Close this message" className={`${quietButton} -my-1`}>Close</button>
      </div>
    </div>
  );
};
