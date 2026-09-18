import { mockAuthClient, type AuthClient } from './client';
import { httpAuthClient } from './httpClient';

/**
 * Which account server the app talks to.
 *
 * Development runs against the in-browser stand-in, so the pages work with nothing else running
 * and the activation flow can be walked with the demo cards. Set `VITE_AUTH=live` to point a dev
 * build at a real `wrangler dev`; a production build always talks to the real one, because there
 * is no honest version of a paywall enforced in the browser.
 */
export const authClient: AuthClient =
  import.meta.env.DEV && import.meta.env.VITE_AUTH !== 'live' ? mockAuthClient : httpAuthClient;

export type { AuthClient };
