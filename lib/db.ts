import mongoose from "mongoose";
import { getEnv } from "@/lib/env";

/**
 * Mongoose connection manager, cached across serverless invocations.
 *
 * In serverless environments (Vercel functions), a module-scope cache lives
 * only as long as the warm lambda instance, so we also guard with a global
 * to survive hot reloads in development and warm-starts in production.
 * The pending connect promise itself is cached, so concurrent first calls
 * coalesce onto a single connection instead of racing to open N sockets.
 */

const globalForMongoose = globalThis as unknown as {
  mongoosePromise?: Promise<typeof mongoose>;
};

// Next.js hot-reload attaches a new error listener on every module reload.
// Raise the cap to silence the MaxListenersExceeded warning in dev.
mongoose.connection.setMaxListeners(25);

mongoose.connection.on("error", (error) => {
  // Surface connection errors instead of failing silently on the next query.
  console.error("[db] MongoDB connection error:", error);
});

/** Establish the shared connection; call once per request / script. */
export async function connectDb(): Promise<typeof mongoose> {
  if (mongoose.connection.readyState === 1) return mongoose;

  // Read lazily so `next build` and client-side module graphs can import
  // this file without requiring runtime secrets to be present.
  const mongodbUri = getEnv().MONGODB_URI;

  if (!globalForMongoose.mongoosePromise) {
    globalForMongoose.mongoosePromise = mongoose.connect(mongodbUri, {
      serverSelectionTimeoutMS: 10_000,
    });
  }

  await globalForMongoose.mongoosePromise;
  return mongoose;
}

/** Disconnect helper for CLI scripts and tests. */
export async function disconnectDb(): Promise<void> {
  await mongoose.disconnect();
  delete globalForMongoose.mongoosePromise;
}
