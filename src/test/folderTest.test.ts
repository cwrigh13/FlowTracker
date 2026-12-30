// @ts-expect-error jsdom has no types installed
import { JSDOM } from 'jsdom';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import page from '../../public/folder-test.html?raw';

// Runs the real page against a pretend shared folder. A real browser's folder
// window can't be opened in a test, so the page itself is the only real part.

const CHROME = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36';
const FIREFOX = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:140.0) Gecko/20100101 Firefox/140.0';

type Permission = 'granted' | 'prompt' | 'denied';

const fail = (name: string) => Object.assign(new Error(name), { name });

/** The files on the shared drive. Every computer that opens it sees the same ones. */
class Drive {
  files = new Map<string, string>([['Staff roster.xlsx', 'private']]);
  touched = new Set<string>();
  readOnly = false;
  stuck = false;
  staleReads = false;
}

function openFolder(drive: Drive, access: { now: Permission; answer: Permission }) {
  const need = () => {
    if (access.now !== 'granted' || drive.readOnly) throw fail('NotAllowedError');
  };
  return {
    name: 'Library of Things',
    queryPermission: async () => access.now,
    requestPermission: async () => (access.now = access.answer),
    isSameEntry: async () => false,
    getFileHandle: async (name: string, options?: { create?: boolean }) => {
      drive.touched.add(name);
      if (!drive.files.has(name)) {
        if (!options?.create) throw fail('NotFoundError');
        need();
        drive.files.set(name, '');
      }
      return {
        getFile: async () => {
          const text = drive.files.get(name)!;
          return { text: async () => text };
        },
        createWritable: async () => {
          need();
          let next = '';
          return {
            write: async (text: string) => { next = text; },
            close: async () => { if (!drive.staleReads || !drive.files.get(name)) drive.files.set(name, next); },
            abort: async () => undefined,
          };
        },
      };
    },
    removeEntry: async (name: string) => {
      drive.touched.add(name);
      if (drive.stuck) throw fail('NoModificationAllowedError');
      need();
      drive.files.delete(name);
    },
  };
}

/** One browser: what it keeps between page loads, and how it answers questions. */
class Computer {
  access: { now: Permission; answer: Permission } = { now: 'prompt', answer: 'granted' };
  local = new Map<string, string>();
  store = new Map<string, unknown>();
  forgetsFolders = false;
  pickFails = '';
  dom!: InstanceType<typeof JSDOM>;

  constructor(private drive: Drive, private ua = CHROME, private hasApi = true) {}

  async open() {
    const { drive, access, local, store, ua, hasApi } = this;
    this.dom = new JSDOM(page, {
      url: 'https://example.org/FlowTracker/folder-test.html',
      runScripts: 'dangerously',
      userAgent: ua,
      beforeParse: (window: any) => {
        Object.defineProperty(window.navigator, 'userAgent', { value: ua });
        Object.defineProperty(window, 'isSecureContext', { value: true });
        Object.defineProperty(window, 'localStorage', {
          value: { getItem: (k: string) => local.get(k) ?? null, setItem: (k: string, v: string) => local.set(k, v) },
        });
        if (hasApi) {
          window.showDirectoryPicker = async () => {
            if (this.pickFails) throw fail(this.pickFails);
            return openFolder(drive, access);
          };
        }
        window.indexedDB = {
          open: () => {
            const opening: any = {
              result: {
                createObjectStore: () => undefined,
                close: () => undefined,
                transaction: () => {
                  const tx: any = {
                    objectStore: () => ({
                      put: (v: unknown, k: string) => { if (!this.forgetsFolders) store.set(k, v); return {}; },
                      get: (k: string) => ({ result: store.get(k) }),
                    }),
                  };
                  setTimeout(() => tx.oncomplete());
                  return tx;
                },
              },
            };
            setTimeout(() => opening.onsuccess());
            return opening;
          },
        };
      },
    });
    await settle();
  }

  get doc(): Document { return this.dom.window.document; }
  button(id: string) { return this.doc.getElementById(id) as HTMLButtonElement; }
  async press(id: string) {
    expect(this.button(id).disabled, `${id} should be usable`).toBe(false);
    this.button(id).click();
    await settle();
  }
  says(id: string) { return this.doc.getElementById(`${id}-say`)!.textContent!; }
  get report() { return (this.doc.getElementById('text') as HTMLTextAreaElement).value; }
}

const settle = () => new Promise((resolve) => setTimeout(resolve, 40));

describe('shared folder test page', () => {
  let drive: Drive;
  const opened: Computer[] = [];
  const computer = async (...args: [ua?: string, hasApi?: boolean]) => {
    const c = new Computer(drive, ...args);
    opened.push(c);
    await c.open();
    return c;
  };

  beforeEach(() => { drive = new Drive(); });
  afterEach(() => { opened.splice(0).forEach((c) => c.dom.window.close()); });

  it('passes every line across two computers and leaves the folder as it was', async () => {
    const first = await computer();
    await first.press('pick');
    await first.press('run');
    expect(drive.files.size).toBe(1);

    first.access.now = 'prompt';
    await first.open(); // reload
    await first.press('carry');
    expect(first.report).toContain('PASS - Remember the folder after a reload. The browser asked for permission again.');

    await first.press('share');
    const code = /code (\d{4})/.exec(first.says('share'))![1];
    await first.press('share');
    expect(first.says('share')).toContain('No answer');

    const second = await computer();
    await second.press('pick');
    await second.press('share');
    expect(second.report).toContain(`It saw the file and answered, code ${code}`);
    await second.press('clean');
    expect(drive.files.has('flowtracker-test-shared.json')).toBe(true);

    await first.press('share');
    await first.press('clean');
    expect(first.report.match(/^PASS/gm)).toHaveLength(10);
    expect(first.report).not.toMatch(/FAIL|NOT RUN/);
    expect([...drive.files]).toEqual([['Staff roster.xlsx', 'private']]);
    expect([...drive.touched].every((name) => name.startsWith('flowtracker-test-'))).toBe(true);
  });

  it('names the wrong browser', async () => {
    const c = await computer(FIREFOX, false);
    expect(c.report).toContain('FAIL - The browser offers folder access. Wrong browser. Open this page in Chrome or Edge.');
    expect(c.button('pick').disabled).toBe(true);
  });

  it('tells Chrome without folder access apart from the wrong browser', async () => {
    const c = await computer(CHROME, false);
    expect(c.report).toContain('it has been switched off');
  });

  it('points to an IT setting when changes are refused without a question', async () => {
    const c = await computer();
    await c.press('pick');
    c.access.now = 'denied';
    await c.press('run');
    expect(c.report).toContain('FAIL - Allow changes in the folder. Refused without asking you. An IT setting');
    expect(c.report).toContain('NOT RUN - Write a file');
  });

  it('points to an IT setting when the folder window never opens', async () => {
    const c = await computer();
    c.pickFails = 'AbortError';
    await c.press('pick');
    expect(c.report).toContain('FAIL - Choose a folder. It closed straight away.');
    expect(c.button('run').disabled).toBe(true);
  });

  it('reports a folder that can only be read, and leaves nothing', async () => {
    drive.readOnly = true;
    const c = await computer();
    await c.press('pick');
    await c.press('run');
    expect(c.report).toContain('FAIL - Write a file. The browser or the folder refused.');
    expect(c.report).toContain('NOT RUN - Delete it');
    expect(drive.files.size).toBe(1);
  });

  it('reports a change that does not stick', async () => {
    drive.staleReads = true;
    const c = await computer();
    await c.press('pick');
    await c.press('run');
    expect(c.report).toContain('FAIL - Change it. The old words came back.');
    expect(drive.files.size).toBe(1);
  });

  it('names the file it could not delete, then removes it at clean up', async () => {
    drive.stuck = true;
    const c = await computer();
    await c.press('pick');
    await c.press('run');
    expect(c.report).toMatch(/FAIL - Delete it\. The file is locked.*flowtracker-test-\w+\.json/);
    drive.stuck = false;
    await c.press('clean');
    expect(drive.files.size).toBe(1);
  });

  it('reports a browser that forgets the folder', async () => {
    const c = await computer();
    c.forgetsFolders = true;
    await c.press('pick');
    await c.open();
    expect(c.report).toContain('FAIL - Remember the folder after a reload. The browser forgot it.');
  });

  it('never touches a shared file that it did not make', async () => {
    drive.files.set('flowtracker-test-shared.json', 'someone else');
    const c = await computer();
    await c.press('pick');
    await c.press('share');
    expect(c.says('share')).toContain('can\u2019t read it');
    await c.press('clean');
    expect(drive.files.get('flowtracker-test-shared.json')).toBe('someone else');
  });

  it('refuses every outside connection', () => {
    expect(page).toContain("default-src 'none'");
    expect(page).not.toMatch(/fetch\(|XMLHttpRequest|sendBeacon|https?:\/\//);
  });
});
