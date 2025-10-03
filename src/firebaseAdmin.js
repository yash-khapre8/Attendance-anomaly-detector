import dotenv from 'dotenv';
import admin from 'firebase-admin';

dotenv.config();

const projectId = process.env.FIREBASE_PROJECT_ID;
const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
let privateKey = process.env.FIREBASE_PRIVATE_KEY;

if (!projectId || !clientEmail || !privateKey) {
  throw new Error('Missing Firebase Admin credentials in environment variables');
}

// Support for escaped newlines in env var
privateKey = privateKey.replace(/\\n/g, '\n');

if (admin.apps.length === 0) {
  admin.initializeApp({
    credential: admin.credential.cert({
      projectId,
      clientEmail,
      privateKey,
    }),
  });
}

export const firestore = admin.firestore();
export const attendanceCollectionName = process.env.ATTENDANCE_COLLECTION || 'attendance';
export const studentsCollectionName = process.env.STUDENTS_COLLECTION || 'students';

