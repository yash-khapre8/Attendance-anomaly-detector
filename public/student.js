import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.13.2/firebase-app.js';
import { getFirestore, collection, query, orderBy, onSnapshot } from 'https://www.gstatic.com/firebasejs/10.13.2/firebase-firestore.js';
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

// Real-time defaulters dashboard for student view
const defaultersTableBody = document.querySelector('#defaulters-table tbody');
const totalStudentsEl = document.getElementById('total-students');
const defaultersCountEl = document.getElementById('defaulters-count');
const goodAttendanceEl = document.getElementById('good-attendance');

function calculateStudentAttendance(attendanceRecords) {
  const studentStats = new Map();
  for (const r of attendanceRecords) {
    const key = String(r.studentId);
    if (!studentStats.has(key)) {
      studentStats.set(key, { studentId: key, name: r.name, totalClasses: 0, presentCount: 0, attendancePercentage: 0, status: 'Good' });
    }
    const s = studentStats.get(key);
    s.totalClasses += 1; if (r.status === 'Present') s.presentCount += 1;
  }
  for (const s of studentStats.values()) {
    s.attendancePercentage = s.totalClasses ? Math.round((s.presentCount / s.totalClasses) * 100) : 0;
    s.status = s.attendancePercentage >= 75 ? 'Good' : 'Defaulter';
  }
  return studentStats;
}

function renderDefaulters(attendanceRecords) {
  const stats = calculateStudentAttendance(attendanceRecords);
  const values = Array.from(stats.values()).sort((a,b)=> a.attendancePercentage - b.attendancePercentage);
  const total = values.length;
  const defaulters = values.filter(v=> v.status === 'Defaulter').length;
  totalStudentsEl.textContent = total;
  defaultersCountEl.textContent = defaulters;
  goodAttendanceEl.textContent = Math.max(total - defaulters, 0);

  defaultersTableBody.innerHTML = '';
  values.forEach((s, i) => {
    const tr = document.createElement('tr');
    if (s.status === 'Defaulter') tr.classList.add('defaulter-row');
    tr.innerHTML = `<td>${s.studentId}</td><td>${s.name}</td><td>${s.totalClasses}</td><td>${s.presentCount}</td><td>${s.attendancePercentage}%</td><td>${s.status === 'Good' ? '<span class="status-badge good">Good</span>' : '<span class=\"status-badge danger\">Defaulter</span>'}</td>`;
    defaultersTableBody.appendChild(tr);
  });
}

// Live updates for defaulters section
onSnapshot(query(collection(db, attendanceCollectionName), orderBy('date', 'desc')), (snap) => {
  const all = [];
  snap.forEach(d => all.push(d.data()));
  renderDefaulters(all);
});

// Keep existing single-student view via button
document.getElementById('loadBtn').addEventListener('click', async () => {
  const { getDocs, where } = await import('https://www.gstatic.com/firebasejs/10.13.2/firebase-firestore.js');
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

