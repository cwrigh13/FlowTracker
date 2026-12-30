// Sample data for the demo. Every library, branch, person, barcode and item here is invented.
// Dates are counted back from today so the board never looks years old.
import type { Collection, Issue, IssueWithHistory, UserDetail } from '../services/api';

export const SAMPLE_COLLECTIONS: Collection[] = [
  { id: '1', name: 'Toys', color: '#F59E0B' },
  { id: '2', name: 'Puzzles & Games', color: '#10B981' },
  { id: '3', name: 'Audio & Music', color: '#8B5CF6' },
  { id: '4', name: 'Cameras & Projectors', color: '#3B82F6' },
  { id: '5', name: 'Robotics & Coding', color: '#EF4444' },
  { id: '6', name: 'Home Tech', color: '#0EA5E9' }
];

export const SAMPLE_BRANCHES = [
  'Riverside Central',
  'Oakwood Community',
  'Heritage District',
  'Bayview Heights',
  'Westgate Plaza'
];

const DAY_MS = 24 * 60 * 60 * 1000;

const daysAgo = (days: number, now: Date): string => new Date(now.getTime() - days * DAY_MS).toISOString();

export const createSampleUsers = (now = new Date()): UserDetail[] => [
  {
    id: '1',
    email: 'admin@demo.com',
    first_name: 'John',
    last_name: 'Admin',
    role: 'admin',
    is_active: true,
    last_login: daysAgo(0.1, now),
    created_at: daysAgo(340, now),
    updated_at: daysAgo(0.1, now)
  },
  {
    id: '2',
    email: 'staff1@library.com',
    first_name: 'Sarah',
    last_name: 'Johnson',
    role: 'staff',
    is_active: true,
    last_login: daysAgo(0.8, now),
    created_at: daysAgo(310, now),
    updated_at: daysAgo(0.8, now)
  },
  {
    id: '3',
    email: 'staff2@library.com',
    first_name: 'Mike',
    last_name: 'Wilson',
    role: 'staff',
    is_active: true,
    last_login: daysAgo(2, now),
    created_at: daysAgo(270, now),
    updated_at: daysAgo(2, now)
  },
  {
    id: '4',
    email: 'patron1@library.com',
    first_name: 'Emily',
    last_name: 'Davis',
    role: 'patron',
    is_active: true,
    last_login: daysAgo(3, now),
    created_at: daysAgo(250, now),
    updated_at: daysAgo(3, now)
  },
  {
    id: '5',
    email: 'patron2@library.com',
    first_name: 'David',
    last_name: 'Brown',
    role: 'patron',
    is_active: false,
    last_login: daysAgo(38, now),
    created_at: daysAgo(220, now),
    updated_at: daysAgo(38, now)
  }
];

interface SampleTicket {
  title: string;
  description: string;
  barcode?: string;
  collection: string;
  branch: string;
  type: Issue['type'];
  priority: Issue['priority'];
  reporter: string;
  assignee?: string;
  /** Days allowed from the day it was reported. */
  dueAfter: number;
  /** Each status the ticket has been through, and how many days ago it got there. */
  steps: [status: string, daysAgo: number][];
}

const RESOLVED = 'Resolved/Ready for Circulation';

const SAMPLE_TICKETS: SampleTicket[] = [
  // Problem items
  {
    title: 'Wooden train set: wheel snapped off',
    description: 'One carriage has lost a wheel and the axle pin is loose. Small parts are a choking hazard, so the set is off the shelf.',
    barcode: 'LOT-0114',
    collection: 'Toys',
    branch: 'Riverside Central',
    type: 'problem',
    priority: 'urgent',
    reporter: '4',
    dueAfter: 2,
    steps: [['Newly Reported', 0.3]]
  },
  {
    title: 'Karaoke machine: second microphone cuts out',
    description: 'Sound drops when the cable moves. The first microphone is fine.',
    barcode: 'LOT-0231',
    collection: 'Audio & Music',
    branch: 'Bayview Heights',
    type: 'problem',
    priority: 'medium',
    reporter: '4',
    assignee: '3',
    dueAfter: 14,
    steps: [['Newly Reported', 1.2]]
  },
  {
    title: 'Harbour jigsaw, 1000 pieces: three pieces missing',
    description: 'Borrower counted 997 and left a note in the box. Check the returns trolley first.',
    barcode: 'LOT-0162',
    collection: 'Puzzles & Games',
    branch: 'Oakwood Community',
    type: 'problem',
    priority: 'low',
    reporter: '2',
    dueAfter: 21,
    steps: [['Newly Reported', 2.4]]
  },
  {
    title: 'Coding robot: will not hold a charge',
    description: 'Runs for about five minutes, then stops. Same result with a second charger.',
    barcode: 'LOT-0305',
    collection: 'Robotics & Coding',
    branch: 'Riverside Central',
    type: 'problem',
    priority: 'high',
    reporter: '2',
    assignee: '3',
    dueAfter: 7,
    steps: [['Newly Reported', 4], ['Under Assessment', 2.8]]
  },
  {
    title: 'Mini projector: dim picture and loud fan',
    description: 'Picture is hard to see even in a dark room. Air vents look clogged with dust.',
    barcode: 'LOT-0278',
    collection: 'Cameras & Projectors',
    branch: 'Heritage District',
    type: 'problem',
    priority: 'medium',
    reporter: '4',
    assignee: '2',
    dueAfter: 14,
    steps: [['Newly Reported', 6], ['Under Assessment', 4.5]]
  },
  {
    title: 'Marble run: 12 pieces short of the contents list',
    description: 'Came back with 48 of 60 pieces. Borrower is checking at home.',
    barcode: 'LOT-0127',
    collection: 'Toys',
    branch: 'Westgate Plaza',
    type: 'problem',
    priority: 'medium',
    reporter: '3',
    assignee: '2',
    dueAfter: 10,
    steps: [['Newly Reported', 5], ['Under Assessment', 4.2]]
  },
  {
    title: 'Digital camera: battery has swollen',
    description: 'Do not charge or lend. Old battery is set aside for safe disposal and a new one is on order.',
    barcode: 'LOT-0264',
    collection: 'Cameras & Projectors',
    branch: 'Riverside Central',
    type: 'problem',
    priority: 'urgent',
    reporter: '3',
    assignee: '3',
    dueAfter: 7,
    steps: [['Newly Reported', 9], ['Under Assessment', 8.8], ['Awaiting Parts', 8]]
  },
  {
    title: 'Strategy board game: dice and two player boards missing',
    description: 'Unplayable for more than two people. Replacement parts requested from the publisher.',
    barcode: 'LOT-0178',
    collection: 'Puzzles & Games',
    branch: 'Bayview Heights',
    type: 'problem',
    priority: 'low',
    reporter: '2',
    assignee: '2',
    dueAfter: 30,
    steps: [['Newly Reported', 16], ['Under Assessment', 14], ['Awaiting Parts', 12]]
  },
  {
    title: 'MIDI keyboard: two keys stick',
    description: 'Something sugary has been spilt near middle C. Keys are being lifted and cleaned.',
    barcode: 'LOT-0219',
    collection: 'Audio & Music',
    branch: 'Oakwood Community',
    type: 'problem',
    priority: 'medium',
    reporter: '4',
    assignee: '3',
    dueAfter: 14,
    steps: [['Newly Reported', 11], ['Under Assessment', 9], ['In Repair', 3]]
  },
  {
    title: 'Plug-in power meter: safety test tag out of date',
    description: 'Electrical test tag has expired. With the tester now, and cannot be lent until it is retagged.',
    barcode: 'LOT-0342',
    collection: 'Home Tech',
    branch: 'Heritage District',
    type: 'problem',
    priority: 'high',
    reporter: '1',
    assignee: '2',
    dueAfter: 10,
    steps: [['Newly Reported', 7], ['Under Assessment', 6.6], ['In Repair', 5]]
  },
  {
    title: 'Coding robot: left wheel jammed',
    description: 'Carpet fibres wound around the axle. Cleared, cleaned and tested on the mat.',
    barcode: 'LOT-0305',
    collection: 'Robotics & Coding',
    branch: 'Riverside Central',
    type: 'problem',
    priority: 'medium',
    reporter: '4',
    assignee: '3',
    dueAfter: 14,
    steps: [['Newly Reported', 47], ['Under Assessment', 46], ['In Repair', 44], [RESOLVED, 42]]
  },
  {
    title: 'Toy kitchen set: needs a deep clean',
    description: 'Pots and play food came back sticky. Washed, dried and counted.',
    barcode: 'LOT-0109',
    collection: 'Toys',
    branch: 'Oakwood Community',
    type: 'problem',
    priority: 'medium',
    reporter: '2',
    assignee: '2',
    dueAfter: 5,
    steps: [['Newly Reported', 8], ['In Repair', 7.5], [RESOLVED, 6.5]]
  },
  {
    title: 'Thermal camera: carry case latch broken',
    description: 'Case would not stay shut. New latch fitted and foam insert checked.',
    barcode: 'LOT-0351',
    collection: 'Home Tech',
    branch: 'Westgate Plaza',
    type: 'problem',
    priority: 'low',
    reporter: '3',
    assignee: '3',
    dueAfter: 14,
    steps: [['Newly Reported', 28], ['Under Assessment', 26], ['Awaiting Parts', 25], ['In Repair', 11], [RESOLVED, 10]]
  },
  {
    title: 'Dinosaur floor puzzle: tail piece missing',
    description: 'Borrower found the piece under the couch and dropped it back. Puzzle is complete again.',
    barcode: 'LOT-0155',
    collection: 'Puzzles & Games',
    branch: 'Riverside Central',
    type: 'problem',
    priority: 'low',
    reporter: '4',
    assignee: '2',
    dueAfter: 21,
    steps: [['Newly Reported', 19], ['Under Assessment', 18], [RESOLVED, 14]]
  },
  {
    title: 'Handheld audio recorder: memory card missing',
    description: 'Returned without its card. New card fitted, labelled and added to the contents list.',
    barcode: 'LOT-0207',
    collection: 'Audio & Music',
    branch: 'Riverside Central',
    type: 'problem',
    priority: 'high',
    reporter: '2',
    assignee: '1',
    dueAfter: 7,
    steps: [['Newly Reported', 25], ['Under Assessment', 24.7], ['Awaiting Parts', 24], [RESOLVED, 20]]
  },

  // Suggestions
  {
    title: 'Buy a second karaoke machine',
    description: 'There is a long waiting list every school holidays.',
    collection: 'Audio & Music',
    branch: 'Bayview Heights',
    type: 'suggestion',
    priority: 'medium',
    reporter: '4',
    dueAfter: 30,
    steps: [['Received', 2]]
  },
  {
    title: 'More large-piece jigsaws',
    description: 'Easier to hold and see for people with arthritis or low vision.',
    collection: 'Puzzles & Games',
    branch: 'Oakwood Community',
    type: 'suggestion',
    priority: 'low',
    reporter: '4',
    dueAfter: 30,
    steps: [['Received', 5]]
  },
  {
    title: 'Beginner telescope with a star chart',
    description: 'Would suit families over winter, when the nights are long.',
    collection: 'Cameras & Projectors',
    branch: 'Heritage District',
    type: 'suggestion',
    priority: 'low',
    reporter: '4',
    dueAfter: 45,
    steps: [['Received', 8]]
  },
  {
    title: 'Photo of the contents inside every lid',
    description: 'Borrowers can check nothing is missing before they return it. Trying it on ten toys first.',
    collection: 'Toys',
    branch: 'Riverside Central',
    type: 'suggestion',
    priority: 'high',
    reporter: '2',
    assignee: '2',
    dueAfter: 30,
    steps: [['Received', 18], ['In Progress', 12]]
  },
  {
    title: 'Beginner electronics kit for ages 10 and up',
    description: 'Snap-together circuits, no soldering. Comparing three kits.',
    collection: 'Robotics & Coding',
    branch: 'Westgate Plaza',
    type: 'suggestion',
    priority: 'medium',
    reporter: '3',
    assignee: '1',
    dueAfter: 40,
    steps: [['Received', 21], ['In Progress', 15]]
  },
  {
    title: 'Label every charger with its item barcode',
    description: 'Chargers kept going back in the wrong box. All branches are done.',
    collection: 'Home Tech',
    branch: 'Riverside Central',
    type: 'suggestion',
    priority: 'medium',
    reporter: '3',
    assignee: '3',
    dueAfter: 30,
    steps: [['Received', 33], ['In Progress', 29], ['Complete', 17]]
  }
];

const FINAL_STATUSES = [RESOLVED, 'Complete'];

export const isResolvedStatus = (status: string): boolean => FINAL_STATUSES.includes(status);

export const createSampleIssues = (now = new Date()): IssueWithHistory[] => {
  const users = createSampleUsers(now);

  const person = (id?: string) => {
    const user = users.find(u => u.id === id);
    return user && { id: user.id, first_name: user.first_name, last_name: user.last_name, email: user.email };
  };

  return SAMPLE_TICKETS.map((ticket, index) => {
    const id = String(index + 1);
    const [, reportedDaysAgo] = ticket.steps[0];
    const [status, changedDaysAgo] = ticket.steps[ticket.steps.length - 1];
    const changedAt = daysAgo(changedDaysAgo, now);

    return {
      id,
      title: ticket.title,
      description: ticket.description,
      item_id: ticket.barcode ?? '',
      status,
      priority: ticket.priority,
      type: ticket.type,
      location: ticket.branch,
      created_by: ticket.reporter,
      assigned_to: ticket.assignee,
      due_date: daysAgo(reportedDaysAgo - ticket.dueAfter, now),
      resolved_at: isResolvedStatus(status) ? changedAt : undefined,
      created_at: daysAgo(reportedDaysAgo, now),
      updated_at: changedAt,
      creator: person(ticket.reporter),
      assignee: person(ticket.assignee),
      collections: SAMPLE_COLLECTIONS.filter(c => c.name === ticket.collection),
      status_history: ticket.steps.map(([newStatus, stepDaysAgo], step) => {
        const changer = step === 0 ? ticket.reporter : ticket.assignee ?? ticket.reporter;
        return {
          id: `${id}-history-${step + 1}`,
          issue_id: id,
          old_status: step === 0 ? undefined : ticket.steps[step - 1][0],
          new_status: newStatus,
          changed_by: changer,
          reason: step === 0 ? 'Ticket created' : undefined,
          created_at: daysAgo(stepDaysAgo, now),
          changer: person(changer)
        };
      })
    };
  });
};
