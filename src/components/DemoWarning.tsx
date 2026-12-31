import { FC } from 'react';

/** The public demo's address. Every other site there could read what a library saves. */
const DEMO_HOST = 'cwrigh13.github.io';

export const isDemo = (host = window.location.hostname): boolean => host === DEMO_HOST;

/** Tells a library not to keep real records at the demo's address. Shows nothing on a library's own copy. */
export const DemoWarning: FC = () =>
  !isDemo() ? null : (
    <p className="rounded-md border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
      <strong className="font-semibold">This is the public demo, so don’t keep real library records here.</strong>{' '}
      Other sites share this web address and could read them. Try it with made-up ones.
    </p>
  );
