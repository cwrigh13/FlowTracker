import { FC } from 'react';
import { useLibrary } from '../contexts/LibraryContext';
import { choices } from '../services/library';

/** Picks whose name goes in the history. Not a sign-in. */
export const WorkingAs: FC = () => {
  const { library, workingAs, setWorkingAs } = useLibrary();
  const staff = choices(library.staff);
  if (staff.length === 0) return null;
  return (
    <label className="mr-1 flex items-center gap-2 text-sm text-gray-600">
      Working as
      <select
        value={workingAs}
        onChange={event => setWorkingAs(event.target.value)}
        className="max-w-[11rem] rounded-md border border-gray-300 bg-white px-2 py-1.5 text-sm text-gray-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
      >
        <option value="">Nobody chosen</option>
        {staff.map(person => <option key={person.id} value={person.id}>{person.name}</option>)}
      </select>
    </label>
  );
};
