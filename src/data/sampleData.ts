// The sample board. Every library, branch, person, barcode and item here is invented.
// Dates are counted back from today so the board never looks years old.
import { isResolvedStatus } from '../services/tickets';
import type { Item, Library, Part, Priority, Ticket, TicketType } from '../types';

const part = (item: string, name: string, count = 1): Part => ({
  id: `${item}/${name.toLowerCase().replace(/\W+/g, '-')}`, name, count
});

const item = (
  barcode: string, name: string, collection_id: string, branch_id: string, ...parts: [name: string, count?: number][]
): Item => ({
  id: barcode, barcode, name, collection_id, branch_id, parts: parts.map(([partName, count]) => part(barcode, partName, count))
});

const SAMPLE_ITEMS: Item[] = [
  item('LOT-0109', 'Toy kitchen set', 'toys', 'oakwood', ['Pots and pans', 4], ['Play food', 18], ['Wooden spoon'], ['Oven mitt']),
  item('LOT-0114', 'Wooden train set', 'toys', 'riverside', ['Engine'], ['Carriages', 4], ['Track pieces', 24], ['Bridge']),
  item('LOT-0127', 'Marble run', 'toys', 'westgate', ['Track pieces', 28], ['Support posts', 12], ['Marbles', 20]),
  item('LOT-0131', 'Building blocks tub', 'toys', 'heritage', ['Blocks', 80], ['Base plates', 2]),
  item('LOT-0155', 'Dinosaur floor puzzle', 'puzzles', 'riverside', ['Puzzle pieces', 24]),
  item('LOT-0162', 'Harbour jigsaw, 1000 pieces', 'puzzles', 'oakwood', ['Puzzle pieces', 1000], ['Picture guide']),
  item('LOT-0178', 'Strategy board game', 'puzzles', 'bayview', ['Main board'], ['Player boards', 4], ['Dice', 2], ['Cards', 110], ['Rule book']),
  item('LOT-0187', 'Large-print playing cards', 'puzzles', 'heritage', ['Cards', 52], ['Card holders', 2]),
  item('LOT-0207', 'Handheld audio recorder', 'audio', 'riverside', ['Recorder'], ['Memory card'], ['Wind cover'], ['USB cable'], ['Carry case']),
  item('LOT-0219', 'MIDI keyboard', 'audio', 'oakwood', ['Keyboard'], ['USB cable'], ['Sustain pedal']),
  item('LOT-0231', 'Karaoke machine', 'audio', 'bayview', ['Speaker'], ['Microphones', 2], ['Power supply'], ['Remote']),
  item('LOT-0264', 'Digital camera', 'cameras', 'riverside', ['Camera'], ['Battery'], ['Charger'], ['Memory card'], ['Strap'], ['Case']),
  item('LOT-0278', 'Mini projector', 'cameras', 'heritage', ['Projector'], ['Power supply'], ['HDMI cable'], ['Remote'], ['Tripod']),
  item('LOT-0285', 'Binoculars', 'cameras', 'westgate', ['Binoculars'], ['Lens caps', 4], ['Cleaning cloth'], ['Case']),
  item('LOT-0305', 'Coding robot', 'robotics', 'riverside', ['Robot'], ['Charger'], ['Instruction cards', 40], ['Floor mat']),
  item('LOT-0318', 'Electronics starter kit', 'robotics', 'bayview', ['Controller board'], ['Breadboard'], ['Jumper wires', 30], ['LEDs', 12], ['USB cable']),
  item('LOT-0342', 'Plug-in power meter', 'home-tech', 'heritage', ['Meter'], ['Instruction sheet']),
  item('LOT-0351', 'Thermal camera', 'home-tech', 'westgate', ['Camera'], ['Charger'], ['USB cable'], ['Hard case'])
];

export const SAMPLE_LIBRARY: Library = {
  name: 'Sample Library',
  branches: [
    { id: 'riverside', name: 'Riverside Central' },
    { id: 'oakwood', name: 'Oakwood Community' },
    { id: 'heritage', name: 'Heritage District' },
    { id: 'bayview', name: 'Bayview Heights' },
    { id: 'westgate', name: 'Westgate Plaza' }
  ],
  collections: [
    { id: 'toys', name: 'Toys' },
    { id: 'puzzles', name: 'Puzzles & Games' },
    { id: 'audio', name: 'Audio & Music' },
    { id: 'cameras', name: 'Cameras & Projectors' },
    { id: 'robotics', name: 'Robotics & Coding' },
    { id: 'home-tech', name: 'Home Tech' }
  ],
  staff: [
    { id: '1', name: 'John Miller' },
    { id: '2', name: 'Sarah Johnson' },
    { id: '3', name: 'Mike Wilson' },
    { id: '4', name: 'Emily Davis' }
  ],
  items: SAMPLE_ITEMS
};

const DAY_MS = 24 * 60 * 60 * 1000;

const daysAgo = (days: number, now: Date): string => new Date(now.getTime() - days * DAY_MS).toISOString();

interface SampleTicket {
  title: string;
  description: string;
  barcode?: string;
  collection: string;
  branch: string;
  type: TicketType;
  priority: Priority;
  reporter: string;
  assignee?: string;
  /** Days allowed from the day it was reported. */
  dueAfter: number;
  /** Each status the ticket has been through, and how many days ago it got there. */
  steps: [status: string, daysAgo: number][];
  /** What a returns check found missing. */
  missing?: [name: string, count?: number][];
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
    steps: [['Newly Reported', 2.4]],
    missing: [['Puzzle pieces', 3]]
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
    steps: [['Newly Reported', 5], ['Under Assessment', 4.2]],
    missing: [['Track pieces', 8], ['Marbles', 4]]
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
    steps: [['Newly Reported', 16], ['Under Assessment', 14], ['Awaiting Parts', 12]],
    missing: [['Player boards', 2], ['Dice', 2]]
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
    steps: [['Newly Reported', 19], ['Under Assessment', 18], [RESOLVED, 14]],
    missing: [['Puzzle pieces']]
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
    steps: [['Newly Reported', 25], ['Under Assessment', 24.7], ['Awaiting Parts', 24], [RESOLVED, 20]],
    missing: [['Memory card']]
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

const idOf = (entries: Library['branches'], name: string) => entries.find(entry => entry.name === name)?.id;

export const createSampleTickets = (now = new Date()): Ticket[] =>
  SAMPLE_TICKETS.map((ticket, index) => {
    const reportedDaysAgo = ticket.steps[0][1];
    const [status, changedDaysAgo] = ticket.steps[ticket.steps.length - 1];
    const changedAt = daysAgo(changedDaysAgo, now);

    return {
      id: String(index + 1),
      title: ticket.title,
      description: ticket.description,
      item_id: ticket.barcode ?? '',
      status,
      priority: ticket.priority,
      type: ticket.type,
      branch_id: idOf(SAMPLE_LIBRARY.branches, ticket.branch),
      collection_id: idOf(SAMPLE_LIBRARY.collections, ticket.collection),
      assigned_to: ticket.assignee,
      due_date: daysAgo(reportedDaysAgo - ticket.dueAfter, now),
      resolved_at: isResolvedStatus(status) ? changedAt : undefined,
      created_at: daysAgo(reportedDaysAgo, now),
      ...(ticket.missing && {
        missing: ticket.missing.map(([name, count]) => part(ticket.barcode ?? '', name, count))
      }),
      updated_at: changedAt,
      history: ticket.steps.map(([newStatus, stepDaysAgo], step) => ({
        status: newStatus,
        at: daysAgo(stepDaysAgo, now),
        by: step === 0 ? ticket.reporter : ticket.assignee ?? ticket.reporter
      }))
    };
  });
