# FlowTracker

A prototype Kanban board for tracking repairs and suggestions for Library of Things items: the toys, puzzles, games and electronic equipment that a library lends.

> **Prototype.** FlowTracker is a portfolio prototype, not an official service of any library or council. The front end runs entirely on sample data held in the browser. Nothing is saved: changes are lost when you reload the page.

Live demo: https://cwrigh13.github.io/FlowTracker/ (published from the `gh-pages` branch)

## What it does

- **Two boards.** *Problem Items* moves an issue through Newly Reported, Under Assessment, Awaiting Parts, In Repair and Resolved/Ready for Circulation. *Suggestions* moves a suggestion through Received, In Progress and Complete.
- **Moving issues.** Drag a card to another column, or use the card's **Move to** list. The list works with a keyboard and a single pointer.
- **Creating and editing tickets.** Title, barcode, description, urgency, assignee, collection and branch.
- **Filtering.** By status, urgency, collection and branch.
- **Item history.** Every ticket raised against the same barcode, with who moved it and when.
- **Reports and admin screens.** Metrics, charts and a team table, all calculated from the sample tickets.
- **Onboarding.** A first-run welcome and step-by-step setup guide.

## What it does not do

- **No saved data.** There is no server or database; the app always uses the mock API in `src/services/mockApi.ts`. The sample items, barcodes, people, libraries and branches (for example "Riverside Central") are invented. They live in `src/data/sampleData.ts`.
- **No real sign-in.** Use **Fill Demo Credentials** on the sign-in page.
- **No integrations.** There is no connection to a library management system (ILS), email service or file storage.

## Run it locally

Requirements: Node.js 18 or later.

```bash
git clone https://github.com/cwrigh13/FlowTracker.git
cd FlowTracker
npm install
npm run dev
```

The app opens at http://localhost:3000. Select **Fill Demo Credentials**, then **Sign in**.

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
  App.tsx              Board, columns, cards, ticket forms, filters, routing
  components/          Sign-in, password reset, reports, admin, onboarding
  contexts/            Sign-in state and onboarding progress
  hooks/               Data loading for issues, collections and metrics
  data/sampleData.ts   Sample items, collections, branches and people
  services/mockApi.ts  The mock API the app uses
  services/metrics.ts  Works out the report numbers from the tickets
  services/api.ts      HTTP client for a server that was never built (not used)
  test/                Vitest tests
```

## Built with

React 18, TypeScript, Vite 5, Tailwind CSS 3, React Router 7, Vitest.

## Author

Built by [Court Laszlo Wright](https://www.cwrigh13.com/).

## Licence

MIT. See [LICENSE](LICENSE).
