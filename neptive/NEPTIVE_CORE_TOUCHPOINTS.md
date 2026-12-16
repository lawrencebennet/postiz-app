# Neptive core touchpoints

Intentional modifications **outside** `neptive/` folders. If a file is not listed here and is not under a `neptive` path, it should not be in `git diff upstream/main`.

| File | Why | What depends on it | Upstream conflict likelihood | Can it be eliminated? |
|---|---|---|---|---|
| `libraries/nestjs-libraries/src/database/prisma/schema.prisma` | Append Neptive models/enums | All Neptive persistence | Medium (file end + header) | Only with a second Prisma schema (more ops cost) |
| `apps/backend/src/app.module.ts` | Import `NeptiveApiModule` | HTTP surface | Low (one import) | No, unless Option A |
| `apps/backend/src/main.ts` | CORS header `neptive-portal` | Portal cookie in `NOT_SECURED` | Low | Yes if portal always httpOnly same-site |
| `apps/backend/src/services/auth/permissions/permissions.guard.ts` | Skip `/neptive/portal` + `/neptive/portal-auth` if a future policy is attached | Portal without `req.org` | Low | Yes if we never use `@CheckPolicies` on portal |
| `apps/frontend/src/proxy.ts` | Allow `/portal` without Postiz `auth` cookie | Client portal | Medium (auth redirects change often) | No for Option B |
| `apps/frontend/src/components/layout/top.menu.tsx` | Agency nav item | Agency UX | Medium (menu churn) | Yes with a plugin slot (does not exist) |
| `apps/frontend/src/components/layout/layout.context.tsx` | Portal 401 must not clear Postiz auth; persist `neptive-portal` header | Dual auth | Medium | No |
| `libraries/helpers/src/utils/custom.fetch.func.ts` | Send `neptive-portal` header in `NOT_SECURED` mode | Portal session | Low | Yes if portal is always httpOnly |
| `apps/frontend/src/app/(app)/auth/layout.tsx` | White-label: renders the Neptive auth frame (`components/neptive/brand/auth-shell.tsx`) | Auth screens | High (upstream edits auth often; conflicted at v2.26.0) | No: the layout is the only place the frame is chosen |
| `apps/frontend/next.config.js` | White-label: `withNeptiveBrand(...)` wrapper (build text transform, module swaps, logo rewrites, `/auth` redirect) | Every user-visible upstream string, logo, font | Low (2 lines) | No |
| `apps/frontend/postcss.config.mjs` | White-label: Neptive theme plugin (upstream colours to Neptive variables) | Admin colours in both modes | Low | Yes, by overriding each class in CSS (hundreds of rules) |
| `libraries/nestjs-libraries/src/services/email.service.ts` | White-label: `neptiveEmail()` in `sendEmailSync` | Every email (subject, body, sender, layout) | Low-medium (upstream tunes the email wrapper) | No |
| `libraries/nestjs-libraries/src/chat/start.mcp.ts` | White-label: MCP server name | Name shown by MCP clients | Medium (file changes often) | Yes if the name is not required |
| `libraries/helpers/src/swagger/load.swagger.ts` | White-label: API docs title | `/docs` page | Low | Yes if `/docs` is not exposed |
| `libraries/nestjs-libraries/src/dtos/posts/create.post.dto.ts` | `PostContent.content` transform calls `unwrapComposerContent` before `sanitizePostContent`, so the API never stores `[{"content":...}]` as a caption (SQL-loaded rows in that form were published as raw JSON on Instagram / Facebook) | Every post created through the API / composer | Low (1 import + 1 line) | Yes: when upstream guarantees plain content |
| `libraries/nestjs-libraries/src/temporal/temporal.module.ts` | One import + `interceptors: { activity: neptiveActivityInterceptors() }` in the social/main worker options: the publish gate that refuses `postSocial` / `postSocialPending` / `postComment` for post variants the client has not confirmed (`libraries/nestjs-libraries/src/neptive/publish-gate/`) | Publishing safety of PED variants | Medium (upstream tunes `workerOptions` here; the line sits next to `maxHeartbeatThrottleInterval`) | No: it is the only point every publish passes through without editing the frozen workflows or the activities |
| `apps/backend/src/api/routes/copilot.controller.ts` | Without `OPENAI_API_KEY` the `/copilot/chat` and `/copilot/agent` handlers `return` without answering. Since v2.26.0 the admin layout POSTs `/copilot/chat` on every page load, so each load left a request hanging until nginx's 60 s timeout, and nginx then marked `localhost:3000` down for ~10 s ("no live upstreams": 502 for every other request, portal clients included). Now answers `503 {message}` at once (2 lines) | No 502 bursts on a server without an LLM key | Low | Yes: upstream fix (answer or `res.end()` when the key is missing); drop the row then |
| `libraries/nestjs-libraries/src/database/prisma/posts/posts.service.ts` | `startWorkflow` / `deletePost` terminate the workflows listed by `postId="<id>"`; `postId` is a TEXT search attribute, so that full-text query also lists other posts sharing an id token and terminated them (their posts stay `QUEUE` without a workflow, never published without `RUN_CRON`). A helper + one `continue` guard per loop keep only `post_<id>` and `post_<id>_<suffix>`. `deletePost` also stops the workflows of every root of the group (upstream: only one); `changeDate` restarts the workflow of a QUEUE post still waiting (upstream: `'update'` left it publishing at the old time); `updateTags` (called by both publish activities) unwraps a composer-array `content` to its caption | Approval scheduling (IG + FB started back to back), every reschedule / draft / delete | Medium-high (central upstream file) | Yes: when upstream matches the workflow id exactly |
| `.gitignore` | Ignore Next.js-generated `apps/frontend/AGENTS.md` and `CLAUDE.md` | Clean clones | Low | Yes |

**Not touchpoints (new isolated trees):**

- `libraries/nestjs-libraries/src/neptive/**`
- `apps/backend/src/neptive/**`
- `apps/frontend/src/components/neptive/**`
- `apps/frontend/src/app/(app)/(site)/agency/**`
- `apps/frontend/src/app/(app)/(portal)/**`
- `neptive/**`

**Forbidden without a new row in this file:** Temporal workflows (the variant gate is a worker interceptor precisely so that no workflow or activity file changes), social providers, composer internals, Prisma columns on `Post`/`Integration`/`User`.
