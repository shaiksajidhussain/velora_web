// The API's routes in one table, for the local dev server and the tests. On Vercel each route is
// its own file under /api (which re-exports the same handlers), plus the /source.json rewrite.
import * as h from './ota/handlers.js'

type Handler = (req: Request) => Promise<Response>
export const ROUTES: Record<string, Partial<Record<string, Handler>>> = {
  '/api/updates/android': { GET: h.updatesFor('android') },
  '/api/updates/ios': { GET: h.updatesFor('ios') },
  '/api/updates/releases': { GET: h.releases },
  '/api/updates/config': { GET: h.config },
  '/api/updates/announcements': { GET: h.announcements },
  '/api/source': { GET: h.altSource },
  '/source.json': { GET: h.altSource },
  '/api/admin/session': { GET: h.session, POST: h.session, DELETE: h.session },
  '/api/admin/releases': { GET: h.adminReleases, PATCH: h.adminReleases },
  '/api/admin/config': { PUT: h.adminConfig },
  '/api/admin/announcements': { PUT: h.adminAnnouncements },
  '/api/admin/health': { GET: h.adminHealth },
  '/api/admin/stats': { GET: h.adminStats },
}
