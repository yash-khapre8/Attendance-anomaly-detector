import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.13.2/firebase-app.js';
import { getAuth, signInWithEmailAndPassword, signOut, onAuthStateChanged } from 'https://www.gstatic.com/firebasejs/10.13.2/firebase-auth.js';
import { getFirestore, collection, addDoc, query, orderBy, limit, onSnapshot } from 'https://www.gstatic.com/firebasejs/10.13.2/firebase-firestore.js';
import { firebaseConfig, attendanceCollectionName } from './firebaseConfig.js';

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

const form = document.getElementById('attendance-form');
const tbody = document.querySelector('#attendance-table tbody');
const emailEl = document.getElementById('email');
const passwordEl = document.getElementById('password');
const signInBtn = document.getElementById('signInBtn');
const signOutBtn = document.getElementById('signOutBtn');
const authStatus = document.getElementById('authStatus');

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  const studentId = document.getElementById('studentId').value.trim();
  const name = document.getElementById('name').value.trim();
  const date = document.getElementById('date').value; // yyyy-mm-dd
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
  } else {
    authStatus.textContent = 'Not signed in';
    signInBtn.style.display = 'inline-block';
    signOutBtn.style.display = 'none';
    form.style.display = 'none';
  }
});

