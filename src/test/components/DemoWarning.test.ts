import { describe, expect, it } from 'vitest';
import { isDemo } from '../../components/DemoWarning';

describe('the demo warning', () => {
  it('is only for the public demo, not a library’s own copy', () => {
    expect(isDemo('cwrigh13.github.io')).toBe(true);
    expect(isDemo('hilltop.github.io')).toBe(false);
    expect(isDemo('flowtracker.example.org')).toBe(false);
  });
});
