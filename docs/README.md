# Student Attendance Anomaly Detector (Firebase + DSA)

A minimal exam-ready project that stores attendance in Firestore and flags anomalies using a HashMap-based algorithm.

## Features
- Admin UI to mark attendance
- Student dashboard with anomaly flags
- Firestore backend (Admin SDK for demo script)
- DSA: HashMap grouping + linear scans for consecutive absences

## Structure
- `public/`: frontend UI (admin and student)
- `src/`: backend demo (`firebaseAdmin.js`, `anomalyDetector.js`, `run-demo.js`)
- `docs/`: this README and business value document

## Setup (Backend Demo)
1) Create `.env` (cannot be auto-created here). Include:
```
FIREBASE_PROJECT_ID=your-project-id
FIREBASE_CLIENT_EMAIL=svc@your-project.iam.gserviceaccount.com
FIREBASE_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\n...\n-----END PRIVATE KEY-----\n"
```
2) Install deps:
```bash
npm install
```
3) Seed + run demo (dev seeds sample data):
```bash
npm run dev
```
4) Run without seeding:
```bash
npm run demo
```

## Setup (Frontend)
1) Copy `public/firebaseConfig.example.js` to `public/firebaseConfig.js` and fill your Firebase Web config.
2) Serve the `public/` folder:
```bash
npx serve public
```
3) Open `/index.html` (Admin) and `/student.html` (Student).

## DSA Rationale
- HashMap (`Map`) groups records by `studentId` in O(n).
- Date→status HashMap deduplicates per day (prefer Present over Absent).
- Single linear scan over sorted dates finds 3+ consecutive absences and attendance%.
- Complexity: O(n log n) overall (sorting per student), space O(n).

## Collections
- `attendance` by default; override via env `ATTENDANCE_COLLECTION`.

## Notes
- Add auth/validation for production. This is a minimal exam demo.
