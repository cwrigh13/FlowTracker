// @ts-expect-error jsdom has no types installed
import { JSDOM } from 'jsdom';
import { describe, expect, it } from 'vitest';
import page from '../../public/404.html?raw';

const homeFrom = (url: string) =>
  new JSDOM(page, { url, runScripts: 'dangerously' }).window.document.getElementById('home').href;

describe('the page for an address that doesn’t exist', () => {
  it('leads back to the app, wherever it is kept', () => {
    expect(homeFrom('https://hilltop.github.io/FlowTracker/a/b')).toBe('https://hilltop.github.io/FlowTracker/');
    expect(homeFrom('https://flowtracker.example.org/FlowTracker/')).toBe('https://flowtracker.example.org/');
  });
});
