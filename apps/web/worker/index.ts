// The storefront's Worker. Pages are served straight from the build (see wrangler.jsonc); only the
// paths in run_worker_first reach this code: API paths go on to the API Worker, and built files
// under /assets are checked so a missing one is a 404, never the site's page (see below).
//
// The shop talks to its API on its own domain (donnecollective.com/trpc, /images) rather than
// api.donnecollective.com: the in-app browsers of Snapchat and Instagram didn't load the product
// list from the other domain, so links shared there showed only grey frames.

type Fetcher = { fetch(request: Request): Promise<Response> };

interface Env {
  API: Fetcher;
  ASSETS: Fetcher;
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const { pathname } = new URL(request.url);

    // A built file that doesn't exist (an old page asking for last version's file, or a new page
    // reaching a server the new version hasn't reached yet) would otherwise get the site's page,
    // which _headers marks to be kept for a year as that file: browsers then kept HTML in place
    // of the script and showed a blank site. Answer 404, not to be kept, so the next try works.
    if (pathname.startsWith("/assets/")) {
      const response = await env.ASSETS.fetch(request);
      if (response.headers.get("Content-Type")?.startsWith("text/html")) {
        return new Response("Not found", { status: 404, headers: { "Cache-Control": "no-store" } });
      }
      return response;
    }

    // /admin/* pages belong to the site; only the admin's sign-in, sign-out and photo uploads
    // (POSTs) are API calls.
    const isApi =
      pathname.startsWith("/trpc/") ||
      pathname.startsWith("/images/") ||
      (pathname.startsWith("/admin/") && request.method !== "GET" && request.method !== "HEAD");
    return isApi ? env.API.fetch(request) : env.ASSETS.fetch(request);
  },
};
