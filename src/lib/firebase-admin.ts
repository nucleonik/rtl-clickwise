import { cert, getApps, initializeApp, type App, type ServiceAccount } from "firebase-admin/app";
import { getFirestore, type Firestore } from "firebase-admin/firestore";
import fs from "fs";

const globalForFirebase = globalThis as unknown as {
  firebaseApp: App | undefined;
  firestoreDb: Firestore | undefined;
};

function resolveServiceAccount(): ServiceAccount {
  // Option 1: Single base64-encoded JSON (easiest & cleanest for Vercel env vars)
  if (process.env.FIREBASE_SERVICE_ACCOUNT_BASE64) {
    const decoded = Buffer.from(
      process.env.FIREBASE_SERVICE_ACCOUNT_BASE64,
      "base64"
    ).toString("utf8");
    const parsed = JSON.parse(decoded);
    return {
      projectId: parsed.project_id,
      clientEmail: parsed.client_email,
      privateKey: parsed.private_key,
    };
  }

  // Option 2: Individual env vars (standard Vercel / CI setup)
  if (
    process.env.FIREBASE_PROJECT_ID &&
    process.env.FIREBASE_CLIENT_EMAIL &&
    process.env.FIREBASE_PRIVATE_KEY
  ) {
    return {
      projectId: process.env.FIREBASE_PROJECT_ID,
      clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
      privateKey: process.env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, "\n"),
    };
  }

  // Option 3: Local service account file path (local dev only)
  if (
    process.env.FIREBASE_SERVICE_ACCOUNT_PATH &&
    fs.existsSync(process.env.FIREBASE_SERVICE_ACCOUNT_PATH)
  ) {
    const parsed = JSON.parse(
      fs.readFileSync(process.env.FIREBASE_SERVICE_ACCOUNT_PATH, "utf8")
    );
    return {
      projectId: parsed.project_id,
      clientEmail: parsed.client_email,
      privateKey: parsed.private_key,
    };
  }

  throw new Error(
    "Firebase Admin credentials are not configured. Set FIREBASE_SERVICE_ACCOUNT_BASE64 or FIREBASE_PROJECT_ID / FIREBASE_CLIENT_EMAIL / FIREBASE_PRIVATE_KEY."
  );
}

function initFirebaseApp(): App {
  if (globalForFirebase.firebaseApp) return globalForFirebase.firebaseApp;
  const existing = getApps()[0];
  if (existing) {
    globalForFirebase.firebaseApp = existing;
    return existing;
  }
  const app = initializeApp({
    credential: cert(resolveServiceAccount()),
  });
  globalForFirebase.firebaseApp = app;
  return app;
}

export function getDb(): Firestore {
  if (globalForFirebase.firestoreDb) return globalForFirebase.firestoreDb;
  const app = initFirebaseApp();
  const db = getFirestore(app);
  try {
    db.settings({ ignoreUndefinedProperties: true });
  } catch {
    // settings() may already have been called during hot reload
  }
  globalForFirebase.firestoreDb = db;
  return db;
}
