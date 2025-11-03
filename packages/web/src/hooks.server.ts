import { auth } from "$lib/server/auth";
import { svelteKitHandler } from "better-auth/svelte-kit";
import { building } from "$app/environment";
import { redirect, type Handle } from "@sveltejs/kit";

const publicPaths = ["/login", "/sign-up", "/api/auth"];

const handleAuth: Handle = async ({ event, resolve }) => {
  const session = await auth.api.getSession({
    headers: event.request.headers,
  });

  if (
    !session &&
    !publicPaths.some((path) => event.url.pathname.startsWith(path))
  ) {
    redirect(302, "/login");
  }

  if (session) {
    event.locals.session = session.session;
    event.locals.user = session.user;
  }

  return svelteKitHandler({ event, resolve, auth, building });
};

export const handle = handleAuth;
