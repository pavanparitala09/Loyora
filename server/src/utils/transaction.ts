import mongoose, { type ClientSession } from 'mongoose';

/**
 * Executes a multi-document workflow inside a MongoDB ACID transaction.
 * Requires a MongoDB replica set (MongoDB Atlas in production; MongoMemoryReplSet in tests).
 * Aborts all changes automatically if any operation throws.
 */
export async function runInTransaction<T>(
  fn: (session: ClientSession) => Promise<T>,
): Promise<T> {
  const session = await mongoose.startSession();
  try {
    let result!: T;
    await session.withTransaction(async () => {
      result = await fn(session);
    });
    return result;
  } finally {
    await session.endSession();
  }
}
