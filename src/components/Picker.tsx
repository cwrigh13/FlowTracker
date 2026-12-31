import { FC } from 'react';
import { choices, labelOf } from '../services/library';
import type { Entry } from '../types';
import { field, fieldLabel } from './styles';

interface PickerProps {
  id: string;
  label: string;
  none: string;
  entries: Entry[];
  value?: string;
  onChange: (id?: string) => void;
}

/** A list to pick a branch, collection or staff member from. */
export const Picker: FC<PickerProps> = ({ id, label, none, entries, value, onChange }) => (
  <div>
    <label htmlFor={id} className={fieldLabel}>{label}</label>
    <select id={id} value={value ?? ''} onChange={event => onChange(event.target.value || undefined)} className={field}>
      <option value="">{none}</option>
      {choices(entries, value).map(entry => <option key={entry.id} value={entry.id}>{labelOf(entry)}</option>)}
    </select>
  </div>
);
