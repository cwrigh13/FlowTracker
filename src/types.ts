/** A branch, collection or staff member. Tickets point at the id, so a rename shows everywhere at once. */
export interface Entry {
  id: string;
  name: string;
  /** Taken out in setup while tickets still used it. It keeps its name on them, but can't be picked. */
  removed?: boolean;
}

export interface Library {
  name: string;
  branches: Entry[];
  collections: Entry[];
  staff: Entry[];
  /** Everything the library lends, with what should be in each box. */
  items: Item[];
}

/** One kind of thing in a box, such as 20 marbles. */
export interface Part {
  id: string;
  name: string;
  count: number;
}

export interface Item {
  id: string;
  /** What links an item to its tickets. No two items share one. */
  barcode: string;
  name: string;
  branch_id?: string;
  collection_id?: string;
  parts: Part[];
}

export type EntryList = 'branches' | 'collections' | 'staff';

export type TicketType = 'problem' | 'suggestion';
export type Priority = 'low' | 'medium' | 'high' | 'urgent';

export interface StatusChange {
  status: string;
  at: string;
  /** Staff id. Left out when nobody was chosen under "Working as". */
  by?: string;
}

export interface Ticket {
  id: string;
  title: string;
  description: string;
  /** The item's barcode, or empty. */
  item_id: string;
  status: string;
  priority: Priority;
  type: TicketType;
  branch_id?: string;
  collection_id?: string;
  assigned_to?: string;
  due_date?: string;
  resolved_at?: string;
  created_at: string;
  updated_at: string;
  /** What a returns check found missing. Each count is how many are missing. */
  missing?: Part[];
  /** Every status the ticket has had, oldest first. The first is its creation. */
  history: StatusChange[];
}

/** What a person can fill in or change on a ticket. */
export type TicketDetails = Pick<
  Ticket,
  'title' | 'description' | 'item_id' | 'priority' | 'type' | 'branch_id' | 'collection_id' | 'assigned_to'
>;

/** Everything a library would lose if its browser were cleared. Saved, backed up and restored as one. */
export interface Records {
  library: Library;
  tickets: Ticket[];
  /** When someone last downloaded a backup. */
  backed_up_at?: string;
  /** How many changes have been made since then. */
  unbacked: number;
}
