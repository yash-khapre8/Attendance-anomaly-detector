import { firestore, attendanceCollectionName } from './firebaseAdmin.js';
import { detectAnomalies } from './anomalyDetector.js';

async function seedSampleData() {
  const attendanceCol = firestore.collection(attendanceCollectionName);
  const batch = firestore.batch();

  // Sample data for two students over multiple days
  const sample = [
    { studentId: 'S1', name: 'Alice', date: '2025-09-01', status: 'Present' },
    { studentId: 'S1', name: 'Alice', date: '2025-09-02', status: 'Absent' },
    { studentId: 'S1', name: 'Alice', date: '2025-09-03', status: 'Absent' },
    { studentId: 'S1', name: 'Alice', date: '2025-09-04', status: 'Absent' }, // 3 consecutive
    { studentId: 'S1', name: 'Alice', date: '2025-09-05', status: 'Present' },

    { studentId: 'S2', name: 'Bob',   date: '2025-09-01', status: 'Present' },
    { studentId: 'S2', name: 'Bob',   date: '2025-09-02', status: 'Present' },
    { studentId: 'S2', name: 'Bob',   date: '2025-09-03', status: 'Absent' },
    { studentId: 'S2', name: 'Bob',   date: '2025-09-04', status: 'Present' },
    { studentId: 'S2', name: 'Bob',   date: '2025-09-05', status: 'Absent' },
  ];

  for (const rec of sample) {
    const ref = attendanceCol.doc();
    batch.set(ref, rec);
  }

  await batch.commit();
  return sample;
}

async function loadAllAttendance() {
  const snapshot = await firestore.collection(attendanceCollectionName).get();
  return snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
}

function printAnomalies(map) {
  for (const [studentId, { name, anomalies }] of map.entries()) {
    // eslint-disable-next-line no-console
    console.log(`\nStudent: ${name} (${studentId})`);
    // eslint-disable-next-line no-console
    console.log(`Attendance: ${anomalies.attendancePercent}% ${anomalies.belowThreshold ? '(BELOW 75%)' : ''}`);
    if (anomalies.consecutiveAbsencesCount >= 3) {
      // eslint-disable-next-line no-console
      console.log(`Consecutive absences: ${anomalies.consecutiveAbsencesCount}`);
      for (const w of anomalies.consecutiveAbsenceWindows) {
        // eslint-disable-next-line no-console
        console.log(`  Window: ${w.start} -> ${w.end} (${w.count})`);
      }
    } else {
      // eslint-disable-next-line no-console
      console.log('No 3+ consecutive absence windows.');
    }
  }
}

async function main() {
  // Seed data only in development mode
  if (process.env.NODE_ENV === 'development') {
    // eslint-disable-next-line no-console
    console.log('Seeding sample data...');
    await seedSampleData();
  }

  const records = await loadAllAttendance();
  const anomalies = detectAnomalies(records, 75);
  printAnomalies(anomalies);
}

main().then(() => process.exit(0)).catch((err) => {
  // eslint-disable-next-line no-console
  console.error(err);
  process.exit(1);
});

