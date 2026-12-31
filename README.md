# FlowTracker

A prototype Kanban board for tracking repairs and suggestions for Library of Things items: the toys, puzzles, games and electronic equipment that a library lends.

> **Prototype.** FlowTracker is not an official service of any library or council. A library can set up its own name, branches, collections, staff and item list, but **tickets are not saved yet**: they disappear when you reload the page.

Live demo: https://cwrigh13.github.io/FlowTracker/ (published from the `gh-pages` branch)

## What it does

- **Library setup.** A form for the library's name, branches, collections and staff. Renaming one updates every ticket that uses it. Removing one keeps its name on existing tickets, marked "(removed)", and takes it out of the choices for new ones.
- **Item list.** Each item has a barcode, a name and a list of what should be in its box. Find one by scanning or typing its barcode, or by searching.
- **Returns check.** Tick off the parts when a box comes back. Anything missing goes on a ticket. An item has one open ticket for missing parts: later checks update it, and it moves to Resolved when everything has turned up.
- **Spreadsheet import and download.** Reads a CSV file or pasted cells, and shows what will change first.
- **Two boards.** *Problem Items* moves an issue through Newly Reported, Under Assessment, Awaiting Parts, In Repair and Resolved/Ready for Circulation. *Suggestions* moves a suggestion through Received, In Progress and Complete.
- **Moving tickets.** Drag a card to another column, or use the list on the card. The list works with a keyboard and a single pointer.
- **Creating and editing tickets.** Title, barcode, details, priority, assignee, collection and branch.
- **Filtering.** By status, priority, collection and branch.
- **Item history.** Every ticket raised against the same barcode, with when it moved and who was chosen under **Working as**.
- **Reports.** All worked out from the tickets on the board.

The demo opens on a sample board. Its items, barcodes, people, library and branches are invented and live in `src/data/sampleData.ts`.

## What it does not do

- **No saved tickets.** They are held in memory. Only the setup and item list are kept, in the browser's local storage on that one computer.
- **No accounts or passwords.** Anyone who opens the page can use it. **Working as** is a label for the history, not a sign-in.
- **No file attachments or emails.**
- **No link to a library management system (ILS).**

## Item spreadsheets

The first row holds the headings. Only Barcode and Name are needed.

| Barcode | Name | Collection | Branch | Contents |
| --- | --- | --- | --- | --- |
| LOT-0001 | Marble run | Toys | Central | Tower; 20 x Marbles |

- Put a semicolon between parts, and an x after a number. "3 way adaptor" counts as one part.
- A barcode already on the list updates that item, and blank cells leave it as it was. Nothing is taken off the list.
- Collections and branches that FlowTracker hasn't seen are added.
- Format the Barcode column as text. Otherwise a spreadsheet can drop leading zeros or shorten long numbers.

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
| `npm run build` | Builds the app into `dist/` for https://cwrigh13.github.io/FlowTracker/ |
| `npm run preview` | Serves the built app at http://localhost:4173/FlowTracker/ |
| `npm test` | Runs the Vitest tests |
| `npx tsc --noEmit` | Type-checks the front end |
| `npm run lint` | Runs ESLint |
| `npm run deploy` | Builds and publishes `dist/` to the `gh-pages` branch |

GitHub Actions is turned off for this account, so GitHub Pages publishes from the `gh-pages` branch. After the first `npm run deploy`, set **Settings > Pages > Source** to *Deploy from a branch*, branch `gh-pages`, folder `/ (root)`.

## Project structure

```
src/
  App.tsx                      Header, notices and which screen is showing
  types.ts                     Library, ticket and history types
  components/                  Board, ticket window, items, returns check, import, setup form, reports, help
  contexts/LibraryContext.tsx  The library and tickets on screen, and every change to them
  data/sampleData.ts           The sample board and items
  services/library.ts          Rules for the setup lists: checks, renames and removals
  services/items.ts            Finding items, and what a returns check does to tickets
  services/itemSheet.ts        Reads and writes the item spreadsheet
  services/setupStore.ts       Where the setup and item list are kept
  services/tickets.ts          What happens when a ticket is created, edited or moved
  services/metrics.ts          Works out the report numbers from the tickets
  test/                        Vitest tests
public/
  folder-test.html             Checks whether a computer could save to a shared folder
```

To keep the setup and item list somewhere else, such as a shared folder or a server, write another `SetupStore` and pass it to `LibraryProvider`. No screen needs to change.

## Built with

React 18, TypeScript, Vite 5, Tailwind CSS 3, Vitest.

## Licence

MIT. See [LICENSE](LICENSE).
