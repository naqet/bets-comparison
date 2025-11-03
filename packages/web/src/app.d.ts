// See https://svelte.dev/docs/kit/types#app.d.ts
// for information about these interfaces
declare global {
  namespace App {
    interface Locals {
      user: import("better-auth").User;
      session: import("better-auth").Session;
    }
  }
}

// interface Platform {}
export {};
