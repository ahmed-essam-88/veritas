import { json } from "@/lib/http";
const S = { cookieAuth: [] as string[] };
const ok = { "200": { description: "OK" } };
export async function GET() {
  return json({
    openapi: "3.0.3",
    info: { title: "VERITAS API", version: "1.0.0", description: "Session-cookie authenticated JSON API. Sign in with POST /api/auth/login, then send the cookie." },
    components: { securitySchemes: { cookieAuth: { type: "apiKey", in: "cookie", name: "veritas_session" } } },
    paths: {
      "/api/auth/register": { post: { summary: "Create an account", requestBody: { content: { "application/json": { schema: { type: "object", required: ["email", "name", "password"], properties: { email: { type: "string" }, name: { type: "string" }, password: { type: "string", minLength: 10 }, lang: { enum: ["en", "ar"] } } } } } }, responses: ok } },
      "/api/auth/login": { post: { summary: "Sign in (rate limited)", responses: ok } },
      "/api/auth/logout": { post: { summary: "Sign out", responses: ok } },
      "/api/auth/me": { get: { summary: "Current user", responses: ok } },
      "/api/investigations": {
        get: { summary: "List own and shared investigations (q, folder)", security: [S], responses: ok },
        post: { summary: "Create an investigation. JSON {type:'text'|'url', text|url} or multipart {type:'document'|'image', file, text(caption)}", security: [S], responses: { "201": { description: "Created; research runs as a background job" } } },
      },
      "/api/investigations/{id}": { get: { summary: "Full investigation (claims, entities, evidence, timeline)", responses: ok }, patch: { summary: "Rename / folder / category", security: [S], responses: ok }, delete: { summary: "Delete (owner or admin)", security: [S], responses: ok } },
      "/api/investigations/{id}/rerun": { post: { summary: "Run the research again", security: [S], responses: ok } },
      "/api/investigations/{id}/share": { post: { summary: "Set visibility: private | link | review (send to editors)", security: [S], responses: ok } },
      "/api/investigations/{id}/members": { post: { summary: "Add collaborator (researcher role)", security: [S], responses: ok }, delete: { summary: "Remove collaborator", security: [S], responses: ok } },
      "/api/investigations/{id}/comments": { post: { summary: "Comment", security: [S], responses: ok } },
      "/api/investigations/{id}/evidence/{eid}": { post: { summary: "Correct an evidence stance (researcher+). Recomputes the assessment", security: [S], responses: ok } },
      "/api/investigations/{id}/export": { get: { summary: "PDF report (token query param for link-shared)", responses: ok } },
      "/api/public": { get: { summary: "Search editor-approved investigations (q, category, assessment)", responses: ok } },
      "/api/folders": { get: { summary: "List research folders", security: [S], responses: ok }, post: { summary: "Create folder (researcher+)", security: [S], responses: ok }, delete: { summary: "Delete folder", security: [S], responses: ok } },
      "/api/editor": { get: { summary: "Editorial queue (editor+)", security: [S], responses: ok } },
      "/api/editor/{id}": { post: { summary: "approved | rejected | changes_requested | unpublish (editor+)", security: [S], responses: ok } },
      "/api/reports": { post: { summary: "Report a published investigation", responses: { "201": { description: "Created" } } } },
      "/api/admin/users": { get: { summary: "Users (admin)", security: [S], responses: ok }, patch: { summary: "Change role / disable (admin)", security: [S], responses: ok } },
      "/api/admin/sources": { get: { summary: "Source credibility list (editor+)", security: [S], responses: ok }, post: { summary: "Upsert source (admin)", security: [S], responses: ok }, delete: { summary: "Delete source (admin)", security: [S], responses: ok } },
      "/api/admin/categories": { get: { summary: "Categories", responses: ok }, post: { summary: "Upsert category (admin)", security: [S], responses: ok }, delete: { summary: "Delete category (admin)", security: [S], responses: ok } },
      "/api/admin/analytics": { get: { summary: "Platform analytics (admin)", security: [S], responses: ok } },
      "/api/admin/audit": { get: { summary: "Audit log (admin)", security: [S], responses: ok } },
      "/api/admin/investigations": { get: { summary: "All investigations (admin)", security: [S], responses: ok }, delete: { summary: "Delete (admin)", security: [S], responses: ok } },
      "/api/admin/reports": { get: { summary: "Content reports (editor+)", security: [S], responses: ok }, patch: { summary: "Resolve / dismiss", security: [S], responses: ok } },
      "/api/health": { get: { summary: "Health check", responses: ok } },
    },
  });
}
