import { initialSchema } from './0001_initial_schema.js';
import { resourceHub } from './0002_resource_hub.js';

export interface Migration {
  /** Unique, sortable id. Never rename or edit a migration once it has run anywhere. */
  id: string;
  sql: string;
}

// Append new migrations to the end of this list.
export const migrations: readonly Migration[] = [initialSchema, resourceHub];
