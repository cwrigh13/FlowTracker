// Class names shared by more than one screen.
const focus = 'focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-blue-500';

export const primaryButton =
  `inline-flex items-center justify-center gap-1.5 rounded-lg bg-accent-600 px-3.5 py-2 text-sm font-medium text-white shadow-sm hover:bg-accent-700 transition-colors ${focus}`;

export const plainButton =
  `inline-flex items-center justify-center rounded-lg border border-gray-300 bg-white px-3.5 py-2 text-sm font-medium text-gray-800 hover:bg-gray-100 transition-colors ${focus}`;

export const quietButton =
  `rounded-md px-2.5 py-1.5 text-sm text-gray-600 hover:bg-gray-100 hover:text-gray-900 transition-colors ${focus}`;

export const linkButton =
  `rounded font-medium text-accent-700 underline underline-offset-2 hover:text-accent-900 ${focus}`;

export const field =
  'w-full min-w-0 rounded-md border border-gray-300 bg-white p-2 text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500 aria-[invalid=true]:border-red-600';

export const fieldLabel = 'mb-1.5 block text-sm font-medium text-gray-700';

export const toggle = (isOn: boolean) =>
  `rounded-full px-3 py-1 text-sm transition-colors ${focus} ${
    isOn ? 'bg-gray-900 font-medium text-white shadow-sm' : 'text-gray-600 hover:bg-gray-200/70 hover:text-gray-900'
  }`;
