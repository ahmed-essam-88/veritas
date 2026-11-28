import { ready, dbKind } from "../lib/db";
ready().then(async () => { console.log("Migrations applied on", await dbKind()); process.exit(0); }).catch((e) => { console.error(e); process.exit(1); });
