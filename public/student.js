import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.13.2/firebase-app.js';
import { getFirestore, collection, query, where, getDocs } from 'https://www.gstatic.com/firebasejs/10.13.2/firebase-firestore.js';
import { firebaseConfig, attendanceCollectionName } from './firebaseConfig.js';

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

// Simple client-side anomaly detection mirroring backend logic
function detect(records) {
  const dateToStatus = new Map();
  for (const r of records) {
    const d = new Date(r.date).toISOString().slice(0,10);
    if (!dateToStatus.has(d) || r.status === 'Present') {
      dateToStatus.set(d, r.status);
    }
  }
  const dates = Array.from(dateToStatus.keys()).sort();
  let present = 0;
  let current = 0, maxRun = 0; let windows = []; let start = null;
  for (const d of dates) {
    const s = dateToStatus.get(d);
    if (s === 'Present') {
      present += 1;
      if (current >= 3 && start) windows.push({ start, end: d, count: current });
      current = 0; start = null;
    } else {
      if (current === 0) start = d;
      current += 1; if (current > maxRun) maxRun = current;
    }
  }
  if (current >= 3 && start) windows.push({ start, end: dates[dates.length-1], count: current });
  const pct = dates.length ? Math.round((present / dates.length) * 100) : 0;
  return { pct, below: pct < 75, maxRun, windows };
}

document.getElementById('loadBtn').addEventListener('click', async () => {
  const studentId = document.getElementById('sId').value.trim();
  if (!studentId) return;

  const qy = query(collection(db, attendanceCollectionName), where('studentId', '==', studentId));
  const snap = await getDocs(qy);
  const records = snap.docs.map(d => d.data()).sort((a,b)=> new Date(a.date) - new Date(b.date));

  const res = detect(records);
  document.getElementById('pct').textContent = `${res.pct}%`;
  const el = document.getElementById('below');
el.textContent = res.below ? 'Yes' : 'No';
el.style.color = res.below ? 'red' : 'green';
  document.getElementById('consec').textContent = `${res.maxRun}`;

  const windows = document.getElementById('windows');
  windows.innerHTML = '';
  if (res.windows.length === 0) {
    const span = document.createElement('span');
    span.className = 'badge';
    span.textContent = 'No 3+ consecutive absences';
    windows.appendChild(span);
  } else {
    for (const w of res.windows) {
      const span = document.createElement('span');
      span.className = 'badge danger';
      span.textContent = `${w.start} → ${w.end} (${w.count})`;
      windows.appendChild(span);
    }
  }

  const tbody = document.getElementById('records');
  tbody.innerHTML = '';
  for (const r of records) {
    const tr = document.createElement('tr');
    tr.innerHTML = `<td>${r.date}</td><td>${r.status}</td>`;
    tbody.appendChild(tr);
  }
});

