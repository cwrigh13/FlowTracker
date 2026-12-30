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
  /** Every status the ticket has had, oldest first. The first is its creation. */
  history: StatusChange[];
}

/** What a person can fill in or change on a ticket. */
export type TicketDetails = Pick<
  Ticket,
  'title' | 'description' | 'item_id' | 'priority' | 'type' | 'branch_id' | 'collection_id' | 'assigned_to'
>;
