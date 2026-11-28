// Creates the first administrator from ADMIN_EMAIL / ADMIN_PASSWORD. Categories and starter sources come from the migrations.
import { ensureAdmin } from "../lib/auth";
import { one, ready } from "../lib/db";
(async () => {
  await ready(); await ensureAdmin();
  const n = await one<any>("SELECT count(*)::int AS n FROM users WHERE role='admin'");
  console.log(n?.n ? "Admin account present." : "No admin created. Set ADMIN_EMAIL and ADMIN_PASSWORD (10+ chars) or ADMIN_EMAILS and register.");
  process.exit(0);
})();
