import { createDatabaseAdapter } from './client.js';
import { runMigrations } from './migrate.js';

async function main() {
  const db = createDatabaseAdapter();
  try {
    const applied = await runMigrations(db);
    if (applied.length === 0) {
      console.log('Database schema is up to date.');
    } else {
      console.log(`Applied migrations (${db.driver}): ${applied.join(', ')}`);
    }
  } finally {
    await db.close();
  }
}

main().catch((err) => {
  console.error('Migration failed:', err);
  process.exit(1);
});
