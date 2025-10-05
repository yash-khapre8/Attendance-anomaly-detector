import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.13.2/firebase-app.js';
import { getAuth, signInWithEmailAndPassword, signOut, onAuthStateChanged } from 'https://www.gstatic.com/firebasejs/10.13.2/firebase-auth.js';
import { getFirestore, collection, addDoc, query, orderBy, limit, onSnapshot } from 'https://www.gstatic.com/firebasejs/10.13.2/firebase-firestore.js';
import { firebaseConfig, attendanceCollectionName } from './firebaseConfig.js';

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

// DOM Elements
const form = document.getElementById('attendance-form');
const tbody = document.querySelector('#attendance-table tbody');
const emailEl = document.getElementById('email');
const passwordEl = document.getElementById('password');
const signInBtn = document.getElementById('signInBtn');
const signOutBtn = document.getElementById('signOutBtn');
const authStatus = document.getElementById('authStatus');

// New dashboard elements (may not exist on this page)
const defaultersTableBody = document.querySelector('#defaulters-table tbody');
const totalStudentsEl = document.getElementById('total-students');
const defaultersCountEl = document.getElementById('defaulters-count');
const goodAttendanceEl = document.getElementById('good-attendance');
const attendanceTrendChartEl = document.getElementById('attendance-trend-chart');
const hasDefaultersSection = Boolean(defaultersTableBody && totalStudentsEl && defaultersCountEl && goodAttendanceEl);

// Global variables
let attendanceChart = null;
let allAttendanceData = [];
let studentAttendanceData = new Map();

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  const studentId = document.getElementById('studentId').value.trim();
  const name = document.getElementById('name').value.trim();
  const date = document.getElementById('date').value; 
  const status = document.getElementById('status').value;

  if (!studentId || !name || !date || !status) return;

  await addDoc(collection(db, attendanceCollectionName), {
    studentId,
    name,
    date,
    status,
  });

  form.reset();
});

// Live recent entries
const q = query(collection(db, attendanceCollectionName), orderBy('date', 'desc'), limit(20));
onSnapshot(q, (snapshot) => {
  tbody.innerHTML = '';
  snapshot.forEach((doc) => {
    const r = doc.data();
    const tr = document.createElement('tr');
    tr.innerHTML = `<td>${r.studentId}</td><td>${r.name}</td><td>${r.date}</td><td>${r.status}</td>`;
    tbody.appendChild(tr);
  });
});

// Function to calculate student attendance statistics
function calculateStudentAttendance(attendanceRecords) {
  const studentStats = new Map();
  
  attendanceRecords.forEach(record => {
    const { studentId, name, status, date } = record;
    
    if (!studentStats.has(studentId)) {
      studentStats.set(studentId, {
        studentId,
        name,
        totalClasses: 0,
        presentCount: 0,
        attendancePercentage: 0,
        status: 'Good'
      });
    }
    
    const stats = studentStats.get(studentId);
    stats.totalClasses++;
    if (status === 'Present') {
      stats.presentCount++;
    }
  });
  
  // Calculate percentages and status
  studentStats.forEach((stats, studentId) => {
    stats.attendancePercentage = stats.totalClasses > 0 
      ? Math.round((stats.presentCount / stats.totalClasses) * 100) 
      : 0;
    stats.status = stats.attendancePercentage >= 75 ? 'Good' : 'Defaulter';
  });
  
  return studentStats;
}

// Function to update defaulters dashboard
function updateDefaultersDashboard(attendanceRecords) {
  if (!hasDefaultersSection) return;
  const studentStats = calculateStudentAttendance(attendanceRecords);
  
  // Update statistics
  const totalStudents = studentStats.size;
  const defaulters = Array.from(studentStats.values()).filter(s => s.status === 'Defaulter').length;
  const goodAttendance = totalStudents - defaulters;
  
  totalStudentsEl.textContent = totalStudents;
  defaultersCountEl.textContent = defaulters;
  goodAttendanceEl.textContent = goodAttendance;
  
  // Update table
  if (!defaultersTableBody) return;
  defaultersTableBody.innerHTML = '';
  
  const sortedStudents = Array.from(studentStats.values()).sort((a, b) => 
    a.attendancePercentage - b.attendancePercentage
  );
  
  sortedStudents.forEach((student, index) => {
    const tr = document.createElement('tr');
    tr.classList.add('fade-in');
    tr.style.animationDelay = `${index * 0.1}s`;
    
    if (student.status === 'Defaulter') {
      tr.classList.add('defaulter-row');
    }
    
    const statusBadge = student.status === 'Good' 
      ? '<span class="status-badge good">Good</span>'
      : '<span class="status-badge danger">Defaulter</span>';
    
    tr.innerHTML = `
      <td>${student.studentId}</td>
      <td>${student.name}</td>
      <td>${student.totalClasses}</td>
      <td>${student.presentCount}</td>
      <td>${student.attendancePercentage}%</td>
      <td>${statusBadge}</td>
    `;
    
    defaultersTableBody.appendChild(tr);
  });
  
  // Defaulters highlighting handled via row class only
}

// Function to prepare attendance trend data
function prepareTrendData(attendanceRecords) {
  // Group by date and calculate daily attendance percentage
  const dailyStats = new Map();
  
  attendanceRecords.forEach(record => {
    const { date, status } = record;
    
    if (!dailyStats.has(date)) {
      dailyStats.set(date, { total: 0, present: 0 });
    }
    
    const dayStats = dailyStats.get(date);
    dayStats.total++;
    if (status === 'Present') {
      dayStats.present++;
    }
  });
  
  // Convert to arrays for Chart.js
  const dates = Array.from(dailyStats.keys()).sort();
  const percentages = dates.map(date => {
    const stats = dailyStats.get(date);
    return Math.round((stats.present / stats.total) * 100);
  });
  
  return { dates, percentages };
}

// Function to update attendance trend chart
function updateAttendanceTrendChart(attendanceRecords) {
  if (!attendanceTrendChartEl) return;
  const { dates, percentages } = prepareTrendData(attendanceRecords);
  
  if (attendanceChart) {
    attendanceChart.destroy();
  }
  
  const ctx = attendanceTrendChartEl.getContext('2d');
  attendanceChart = new Chart(ctx, {
    type: 'line',
    data: {
      labels: dates,
      datasets: [{
        label: 'Overall Attendance %',
        data: percentages,
        borderColor: '#22c55e',
        backgroundColor: 'rgba(34, 197, 94, 0.1)',
        borderWidth: 3,
        fill: true,
        tension: 0.4,
        pointBackgroundColor: '#22c55e',
        pointBorderColor: '#ffffff',
        pointBorderWidth: 2,
        pointRadius: 6,
        pointHoverRadius: 8
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          labels: {
            color: '#e5e7eb'
          }
        }
      },
      scales: {
        x: {
          title: {
            display: true,
            text: 'Date',
            color: '#9ca3af'
          },
          ticks: {
            color: '#9ca3af'
          },
          grid: {
            color: '#1f2937'
          }
        },
        y: {
          title: {
            display: true,
            text: 'Attendance %',
            color: '#9ca3af'
          },
          ticks: {
            color: '#9ca3af',
            callback: function(value) {
              return value + '%';
            }
          },
          grid: {
            color: '#1f2937'
          },
          min: 0,
          max: 100
        }
      },
      interaction: {
        intersect: false,
        mode: 'index'
      }
    }
  });
}

// Notifications removed

// Real-time listener for all attendance data
const allAttendanceQuery = query(collection(db, attendanceCollectionName), orderBy('date', 'desc'));
onSnapshot(allAttendanceQuery, (snapshot) => {
  allAttendanceData = [];
  snapshot.forEach((doc) => {
    allAttendanceData.push(doc.data());
  });
  
  // Update all dashboards
  if (hasDefaultersSection) {
    updateDefaultersDashboard(allAttendanceData);
  }
  updateAttendanceTrendChart(allAttendanceData);
  
  // Store student aggregates
  studentAttendanceData = calculateStudentAttendance(allAttendanceData);
});

// Notification buttons removed

// Auth UI
signInBtn?.addEventListener('click', async () => {
  const email = emailEl.value.trim();
  const password = passwordEl.value;
  if (!email || !password) return;
  try {
    await signInWithEmailAndPassword(auth, email, password);
  } catch (e) {
    authStatus.textContent = 'Sign-in failed';
  }
});

signOutBtn?.addEventListener('click', async () => {
  await signOut(auth);
});

onAuthStateChanged(auth, (user) => {
  if (user) {
    authStatus.textContent = `Signed in as ${user.email}`;
    signInBtn.style.display = 'none';
    signOutBtn.style.display = 'inline-block';
    form.style.display = 'block';
    
    // Ready
  } else {
    authStatus.textContent = 'Not signed in';
    signInBtn.style.display = 'inline-block';
    signOutBtn.style.display = 'none';
    form.style.display = 'none';
    
    //
  }
});

