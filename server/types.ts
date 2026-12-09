import type { AdminIdentity } from '../shared/types.js';

declare global {
  namespace Express {
    interface Request {
      /** Set by requireAdmin for signed-in administrators. */
      admin?: AdminIdentity;
      /** The raw session token from the cookie, set alongside `admin`. */
      sessionToken?: string;
    }
  }
}

export {};
