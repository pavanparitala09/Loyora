/**
 * Safe, manual migration helper for CR-06:
 * Unsets explicit `googleSub: null` fields on existing User documents so MongoDB's
 * unique sparse index on `googleSub` does not throw E11000 duplicate null conflicts.
 *
 * Usage (REVIEW BEFORE RUNNING against any environment):
 *   npx tsx server/src/scripts/unsetNullGoogleSub.ts --dry-run
 *   npx tsx server/src/scripts/unsetNullGoogleSub.ts --apply
 */
import { connectDatabase, disconnectDatabase } from '../config/db.js';
import { User } from '../models/index.js';

async function main() {
  const apply = process.argv.includes('--apply');
  await connectDatabase();
  const count = await User.countDocuments({ googleSub: null });
  console.log(`Found ${count} user document(s) with explicit googleSub: null.`);
  if (apply && count > 0) {
    const res = await User.updateMany({ googleSub: null }, { $unset: { googleSub: '' } });
    console.log(`Updated ${res.modifiedCount} document(s).`);
  } else if (count > 0) {
    console.log('Dry-run mode: no documents modified. Re-run with --apply after review.');
  }
  await disconnectDatabase();
}

main().catch((err) => {
  console.error('Migration failed:', err);
  process.exit(1);
});
