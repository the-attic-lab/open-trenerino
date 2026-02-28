import type { User } from '#lib/server/session.ts';

declare global {
  namespace App {
    interface Error {
      message: string;
      /** A short code for an unexpected error, also in the log (hooks.server.ts handleError). */
      id?: string;
    }
    interface Locals {
      /** The person signed in; null on the sign-in pages and for the AI's requests. */
      user: User | null;
      /** Language of the page: en or pl. */
      lang: string;
    }
  }
}
export {};
