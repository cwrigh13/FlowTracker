# FlowTracker

A Kanban board for tracking repairs and suggestions for Library of Things items: the toys, puzzles, games and electronic equipment that a library lends.

> **Early days.** FlowTracker is not an official service of any library or council. It saves a library's records **in one browser on one computer**. That suits a library that runs its Library of Things from one desk. **Download a backup every week**: if the browser's data is cleared, a backup is the only way to get the records back.

Live demo: https://cwrigh13.github.io/FlowTracker/ (published from the `gh-pages` branch). It is for trying things out with made-up records.

A library that wants control over the code it runs can [run its own copy](#run-your-own-copy) for free. Records stay in each browser and are never sent to the site that FlowTracker is on.

## What it does

- **Library setup.** A form for the library's name, branches, collections and staff. Renaming one updates every ticket that uses it. Removing one keeps its name on existing tickets, marked "(removed)", and takes it out of the choices for new ones.
- **Item list.** Each item has a barcode, a name and a list of what should be in its box. Find one by scanning or typing its barcode, or by searching.
- **Returns check.** Tick off the parts when a box comes back. Anything missing goes on a ticket. An item has one open ticket for missing parts: later checks update it, and it moves to Resolved when everything has turned up.
- **Spreadsheet import and download.** Reads a CSV file or pasted cells, and shows what will change first.
- **Saving.** The setup, items, tickets and their history are saved in the browser as you go. A change shows on screen only once it is saved.
- **Backup and restore.** One file holds everything. The board says when a backup is due. A restore shows what it would replace, and keeps a copy of it that can be swapped back.
- **Two boards.** *Problem Items* moves an issue through Newly Reported, Under Assessment, Awaiting Parts, In Repair and Resolved/Ready for Circulation. *Suggestions* moves a suggestion through Received, In Progress and Complete.
- **Moving tickets.** Drag a card to another column, or use the list on the card. The list works with a keyboard and a single pointer.
- **Creating and editing tickets.** Title, barcode, details, priority, assignee, collection and branch.
- **Filtering.** By status, priority, collection and branch.
- **Item history.** Every ticket raised against the same barcode, with when it moved and who was chosen under **Working as**.
- **Reports.** All worked out from the tickets on the board.

FlowTracker opens on a sample board, which is never saved and never mixed with a library's own. Its items, barcodes, people, library and branches are invented and live in `src/data/sampleData.ts`.

## What it does not do

- **No sharing between computers.** Each browser keeps its own records. The same backup restored on two computers makes two separate copies.
- **No accounts or passwords.** Anyone who uses that browser can read and change everything, so don't set it up on a public computer. **Working as** is a label for the history, not a sign-in.
- **No deleting tickets.** You can edit the words on a ticket, but the ticket stays.
- **No file attachments or emails.**
- **No link to a library management system (ILS).**

## Saving, backups and privacy

- **Borrowers.** Leave names and contact details out of tickets. Anyone who uses the browser can read them, and they go into every backup. Keep backups where only library staff can open them.
- **Clearing the browser** deletes the records. So does closing a private or incognito window.
- **Safari** deletes a site's saved data after seven days of browser use without a visit to the site ([MDN](https://developer.mozilla.org/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria)). Chrome, Edge and Firefox don't.
- **Room.** Browsers allow about 5 MB for each web address. If it runs out, FlowTracker refuses the change, says so, and leaves what was saved alone.
- **Shared web addresses.** Every site at the same address shares that room and can read the same storage. All of one account's projects at `name.github.io` share an address, so **don't keep real records on the public demo**, or on any copy that shares its address with another site.
- **Trust.** Whoever publishes a copy of FlowTracker chooses the code it runs, and that code can read the records in the browser. The public copy updates when a new version is published. Run your own copy to decide that yourself.
- **Changing address.** Records don't follow FlowTracker to a new web address. Download a backup at the old address first, then restore it at the new one.
- **Two tabs.** Each change is made to the latest saved records, so two tabs don't undo each other. If both change the same detail of one ticket, the later change stays.
- **Damaged or newer records** are never written over. FlowTracker says what is wrong and offers a copy to download.

A backup is a JSON file with a `version`. Later releases can open earlier backups. An earlier release turns a later backup away and changes nothing.

## Item spreadsheets

The first row holds the headings. Only Barcode and Name are needed.

| Barcode | Name | Collection | Branch | Contents |
| --- | --- | --- | --- | --- |
| LOT-0001 | Marble run | Toys | Central | Tower; 20 x Marbles |

- Put a semicolon between parts, and an x after a number. "3 way adaptor" counts as one part.
- A barcode already on the list updates that item, and blank cells leave it as it was. Nothing is taken off the list.
- Collections and branches that FlowTracker hasn't seen are added.
- Format the Barcode column as text. Otherwise a spreadsheet can drop leading zeros or shorten long numbers.

## Run your own copy

This gives a library its own FlowTracker on a free GitHub account, at an address it controls. The page is public, but the records stay in each browser. There is nothing to install.

1. Sign in to GitHub and open https://github.com/cwrigh13/FlowTracker. Select **Fork**.
2. Clear **Copy the DEFAULT branch only**. The ready-to-run app is on the other branch, `gh-pages`. Select **Create fork**.
3. In your copy, open **Settings**, then **Pages**. Under **Build and deployment**, set **Source** to **Deploy from a branch**. Choose the branch `gh-pages` and the folder `/ (root)`, and select **Save**.
4. On the same page, if **Custom domain** is already filled in, select **Remove**. That address belongs to the original.

Your copy appears at `https://YOUR-ACCOUNT.github.io/FlowTracker/`. Use an account with no other websites on it, or give the copy its own address: see [GitHub's steps for a custom domain](https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site/managing-a-custom-domain-for-your-github-pages-site).

Your copy stays on the version you copied. To update it, download a backup, open the `gh-pages` branch in your copy, then select **Sync fork** and **Update branch**.

**On your own web server.** FlowTracker is a folder of ordinary files with no server program or database. Put the files from the `gh-pages` branch in any folder of a website that uses HTTPS. Leave out the `CNAME` file.

## Run it locally

Requirements: Node.js 18 or later.

```bash
git clone https://github.com/cwrigh13/FlowTracker.git
cd FlowTracker
npm install
npm run dev
```

The app opens at http://localhost:3000.

## Other commands

| Command | What it does |
| --- | --- |
| `npm run build` | Builds the app into `dist/`. The same files work at any address or in any folder |
| `npm run preview` | Serves the built app at http://localhost:4173/ |
| `npm test` | Runs the Vitest tests |
| `npx tsc --noEmit` | Type-checks the front end |
| `npm run lint` | Runs ESLint |
| `npm run deploy` | Builds and publishes `dist/` to the `gh-pages` branch, keeping the site's own address if it has one |

GitHub Actions is turned off for this account, so GitHub Pages publishes from the `gh-pages` branch. After the first `npm run deploy`, set **Settings > Pages > Source** to *Deploy from a branch*, branch `gh-pages`, folder `/ (root)`.

## Project structure

```
src/
  App.tsx                      Header, notices and which screen is showing
  types.ts                     Library, ticket and history types
  components/                  Board, ticket window, items, returns check, import, setup form, backup, reports, help
  contexts/LibraryContext.tsx  The library and tickets on screen, and every change to them
  data/sampleData.ts           The sample board and items
  services/library.ts          Rules for the setup lists: checks, renames and removals
  services/items.ts            Finding items, and what a returns check does to tickets
  services/itemSheet.ts        Reads and writes the item spreadsheet
  services/recordStore.ts      Where the records are kept: this browser's local storage
  services/records.ts          The format of saved records and backups, and how older ones are read
  services/tickets.ts          What happens when a ticket is created, edited or moved
  services/metrics.ts          Works out the report numbers from the tickets
  test/                        Vitest tests
public/
  404.html                     Shown for an address that doesn't exist
  folder-test.html             Checks whether a computer could save to a shared folder
scripts/
  deploy.js                    Publishes the built app to GitHub Pages
```

To keep the records somewhere else, such as a shared folder or a server, write another `RecordStore` and pass it to `LibraryProvider`. No screen needs to change.

## Built with

React 18, TypeScript, Vite 5, Tailwind CSS 3, Vitest.

## Licence

MIT. See [LICENSE](LICENSE).
