// The storefront's Worker. Static files are served straight from the build (see wrangler.jsonc);
// only the paths in run_worker_first reach this code, and they go on to the API Worker.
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
  fetch(request: Request, env: Env): Promise<Response> {
    const { pathname } = new URL(request.url);
    // /admin/* pages belong to the site; only the admin's sign-in, sign-out and photo uploads
    // (POSTs) are API calls.
    const isApi =
      pathname.startsWith("/trpc/") ||
      pathname.startsWith("/images/") ||
      (pathname.startsWith("/admin/") && request.method !== "GET" && request.method !== "HEAD");
    return isApi ? env.API.fetch(request) : env.ASSETS.fetch(request);
  },
};
