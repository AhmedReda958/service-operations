# Relay Operations

Relay is a local service request dashboard for operations staff. It tracks request status, lets an operations admin cancel a pending request, and shows provider locations on an interactive coordinate map.

![Relay Operations overview showing the live provider map, status totals, and service requests](docs/overview.png)

## Run locally

Use Node.js 24 or newer and npm. No external database, map key, or company API is needed.

```sh
npm ci
cp .env.example .env.local
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). If you change the host or port, set `BETTER_AUTH_URL` to the same origin and restart Next.js. The sign-in page can fill either account for you.

| Role | Email | Demo password | Permissions |
| --- | --- | --- | --- |
| Operations Admin | `admin@relay.example` | `Relay-Demo-2026!` | View requests and providers, cancel pending requests |
| Read-only Viewer | `viewer@relay.example` | `Relay-Demo-2026!` | View requests and providers |

The **Overview** opens with the live provider map, followed by service requests. Use **Providers** for the complete provider table or **Provider map** for the dedicated map. The table links directly to each provider’s marker.

To run a production build locally, use `npm run build` followed by `npm start`.

## Tests

```sh
npm run lint
npm run typecheck
npm test
npx playwright install chromium
npm run test:e2e
```

Vitest checks seed coverage, search, filtering, pagination, cancellation conflicts, simulation, and event replay. Playwright checks both roles, invalid cancellations, expired sessions, list error recovery, and live reconnection on a mobile viewport. Browser tests start a separate server on port 3100 with simulation disabled so the request fixtures remain stable. The viewer checks reuse one sign-in session to stay within the demo rate limit. The reconnect test changes a request through a second signed-in session and verifies that the first browser catches up.

## Architecture

- **App Router and shadcn/ui** render the sign-in and dashboard screens. The server verifies the session before rendering the dashboard. The client uses TanStack Query for data and mutation state. TanStack Table manages the row and column model while the API applies filtering, sorting, and pagination.
- **Next.js route handlers** use one in-memory operations store per running process. The store starts with 40 synthetic requests and six synthetic providers. Summary counts cover the entire queue. Search matches request ID, customer, and provider. Cancelled requests stay in the queue with their audit timestamps.
- **Better Auth** issues and verifies sessions using in-memory SQLite through Node.js. The app seeds two accounts when auth first initializes and resolves roles on the server. The public API exposes sign-in, current user, and sign-out. It does not expose account creation.
- **Location view** renders a bundled OpenStreetMap extract of the Mission District, including street names, building footprints, and parks. The simulator drives each active provider around a fixed street circuit. Marker animation follows that same circuit through turns. The map can pan and zoom without a map service or API key. See [map data and licensing](public/maps/README.md).

### API

All operational endpoints require a valid session.

| Method | Endpoint | Behavior |
| --- | --- | --- |
| POST | `/api/auth/login` | Accepts JSON `email` and `password`, sets the session cookie |
| GET | `/api/auth/me` | Returns the signed-in user and role |
| POST | `/api/auth/logout` | Revokes the session and clears its cookie |
| GET | `/api/requests` | Accepts `search`, `status`, `sort`, `order`, `page`, and `pageSize`. Returns rows, counts, and pagination metadata |
| GET | `/api/requests/:id` | Returns one request with coordinates and timestamps |
| POST | `/api/requests/:id/cancel` | Cancels a pending request for an admin |
| GET | `/api/providers` | Returns provider locations, statuses, update times, and the current stream cursor |
| GET | `/api/events` | Returns changes since the `stream` and `after` cursor |

Missing or expired sessions return `401`. Unauthorized mutations or invalid origins return `403`. Missing requests return `404`, and cancellation of a non-pending request returns `409`. Cancel checks and mutation run synchronously in the same store operation, so overlapping attempts cannot both succeed.

### Live synchronization

The server advances a deterministic simulation on access at most once every eight seconds. Every third tick changes an eligible request status. Five providers move, and the offline provider retains its last location so the stale state can be observed. Each change is recorded in the same store operation with a unique event ID, entity ID, sequence number, timestamp, and changed fields.

The browser polls every four seconds. An event invalidates the affected query family so the UI receives a fresh server snapshot, including the correct request filter, page, and totals. Older and repeated sequence numbers have no effect. A gap, new stream, expired cursor, or reconnect triggers a full snapshot refresh. The app advances the cursor after refresh succeeds. Provider locations are marked stale after 45 seconds without a location update.

### Security and limits

Sessions expire after one hour and use Better Auth's HTTP-only, SameSite session cookie. For production, serve HTTPS with Secure cookies, configure a unique server-side secret and explicit trusted origins, and store sessions and roles in shared persistent storage. Validate the authenticated role and request ownership or scope on every protected backend operation. Keep the write-time state transition atomic at the database layer.

Every mutating demo route checks the exact configured Origin. For a production browser API, retain origin verification, restrict credentialed CORS, and add a session-bound CSRF token if the deployment needs flows that cannot depend on strict same-origin requests. Use account-level throttling backed by shared storage, audit administrative changes, and remove the public demo accounts before connecting real data.

Requests, replay history, and sessions reset when the process restarts. This mock is intended for a single Next.js process. A multi-instance deployment would need a shared database and a shared event log. The demo only uses synthetic data.
