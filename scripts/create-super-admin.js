/**
 * Secure Super Admin Bootstrap Script (Run Locally via Terminal Only)
 *
 * Usage:
 *   set GOOGLE_APPLICATION_CREDENTIALS=path\to\serviceAccountKey.json
 *   node scripts/create-super-admin.js <email> <password> "<Full Name>"
 *
 * Never place serviceAccountKey.json inside public/ or admin/.
 */
const path = require("path");

function loadAdminSubmodule(subpath) {
  const resolved = require.resolve(subpath, {
    paths: [__dirname, path.resolve(__dirname, "../functions/node_modules")]
  });
  return require(resolved);
}

const { initializeApp, applicationDefault } = loadAdminSubmodule("firebase-admin/app");
const { getAuth } = loadAdminSubmodule("firebase-admin/auth");
const { getFirestore, FieldValue } = loadAdminSubmodule("firebase-admin/firestore");

const SUPER_ADMIN_PERMISSIONS = [
  "dashboard",
  "settings",
  "banners",
  "courses",
  "programming",
  "facilities",
  "gallery",
  "students",
  "applications",
  "certificates",
  "announcements",
  "messages",
  "social",
  "admins",
  "logs",
  "security"
];

async function main() {
  const [emailArg, passwordArg, nameArg] = process.argv.slice(2);
  if (!emailArg || !passwordArg) {
    console.error('Usage: node scripts/create-super-admin.js <email> <password> "<Full Name>"');
    process.exit(1);
  }

  const email = emailArg.trim().toLowerCase();
  const name = (nameArg || "Super Administrator").trim();

  if (passwordArg.length < 8) {
    console.error("Error: Password must be at least 8 characters.");
    process.exit(1);
  }

  const isEmulator = Boolean(process.env.FIRESTORE_EMULATOR_HOST || process.env.FIREBASE_AUTH_EMULATOR_HOST);
  if (isEmulator) {
    initializeApp({ projectId: process.env.GCLOUD_PROJECT || "rahulkumar-7ac70" });
  } else {
    initializeApp({ credential: applicationDefault() });
  }
  const auth = getAuth();
  const db = getFirestore();

  let userRecord;
  try {
    userRecord = await auth.getUserByEmail(email);
    console.log(`Found existing Firebase Auth user: ${userRecord.uid}`);
  } catch (err) {
    if (err.code === "auth/user-not-found") {
      userRecord = await auth.createUser({
        email,
        password: passwordArg,
        displayName: name,
        emailVerified: true
      });
      console.log(`Created Firebase Auth user: ${userRecord.uid}`);
    } else {
      throw err;
    }
  }

  await auth.setCustomUserClaims(userRecord.uid, {
    admin: true,
    role: "SUPER_ADMIN"
  });

  await db.collection("admins").doc(userRecord.uid).set(
    {
      uid: userRecord.uid,
      email,
      name,
      role: "SUPER_ADMIN",
      permissions: SUPER_ADMIN_PERMISSIONS,
      disabled: false,
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp()
    },
    { merge: true }
  );

  await db.collection("activityLogs").add({
    adminUid: userRecord.uid,
    adminEmail: email,
    adminRole: "SUPER_ADMIN",
    action: "BOOTSTRAP_SUPER_ADMIN",
    entityType: "admins",
    entityId: userRecord.uid,
    details: `Super Admin provisioned via CLI for ${email}`,
    timestamp: FieldValue.serverTimestamp()
  });

  console.log(`Successfully granted SUPER_ADMIN access to ${email} (UID: ${userRecord.uid}).`);
}

main().catch((err) => {
  console.error("Failed to create Super Admin:", err);
  process.exit(1);
});
