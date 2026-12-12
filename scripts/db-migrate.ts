import { getDbPath } from '../src/database/db.js';
import { migrateDatabase } from '../src/database/migrate.js';
import { ensureDefaultSettings, seedDatabase } from '../src/database/seed.js';

const args = new Set(process.argv.slice(2));
const shouldSeed = args.has('--seed') || !args.has('--migrate-only');

migrateDatabase();
ensureDefaultSettings();

if (shouldSeed) {
  const result = seedDatabase();
  console.log(
    `[db:migrate] Schema verified at ${getDbPath()}. Seed ${result.seeded ? 'applied' : 'skipped (already populated)'}.`
  );
} else {
  console.log(`[db:migrate] Schema verified at ${getDbPath()}.`);
}
