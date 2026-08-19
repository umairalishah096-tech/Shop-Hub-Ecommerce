// Firebase Authentication Module
import { auth, db } from "./firebase.js";
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import {
  doc,
  setDoc,
  getDoc,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

// Register new user
export async function registerUser(name, email, password) {
  try {
    const userCredential = await createUserWithEmailAndPassword(auth, email, password);
    const user = userCredential.user;

    await setDoc(doc(db, "users", user.uid), {
      name,
      email,
      role: "customer",
      createdAt: serverTimestamp()
    });

    return user;
  } catch (err) {
    console.error('registerUser error:', err.code, err.message);
    throw err;
  }
}

// Login existing user
export async function loginUser(email, password) {
  const userCredential = await signInWithEmailAndPassword(auth, email, password);
  return userCredential.user;
}

// Logout
export async function logoutUser() {
  await signOut(auth);
}

// Get current user profile from Firestore
export async function getUserProfile(uid) {
  const docRef = doc(db, "users", uid);
  const docSnap = await getDoc(docRef);
  return docSnap.exists() ? { id: docSnap.id, ...docSnap.data() } : null;
}

// Auth state observer
export function onAuthChange(callback) {
  return onAuthStateChanged(auth, callback);
}

// Check if user is admin
export async function isAdmin(uid) {
  const profile = await getUserProfile(uid);
  return profile?.role === "admin";
}

// Require login – redirect if not authenticated
export function requireAuth(redirectTo = "../login.html") {
  return new Promise((resolve) => {
    const unsub = onAuthStateChanged(auth, (user) => {
      unsub();
      if (!user) {
        window.location.href = redirectTo;
      } else {
        resolve(user);
      }
    });
  });
}

// Require admin – redirect if not admin
export async function requireAdmin(redirectTo = "../index.html") {
  const user = await requireAuth("../login.html");
  const admin = await isAdmin(user.uid);
  if (!admin) window.location.href = redirectTo;
  return user;
}
