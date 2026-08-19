// Firebase Configuration and Initialization
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAuth }       from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { getFirestore }  from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { getStorage }    from "https://www.gstatic.com/firebasejs/10.12.2/firebase-storage.js";

const firebaseConfig = {
  apiKey:            "AIzaSyBm-fj46eARiZcBEzQ4TQxgboyfYKJUXkU",
  authDomain:        "project-29c01.firebaseapp.com",
  projectId:         "project-29c01",
  storageBucket:     "project-29c01.firebasestorage.app",
  messagingSenderId: "521147568836",
  appId:             "1:521147568836:web:597b06f3b72ab819176f91",
  measurementId:     "G-6H23K100ZX"
};

const app = initializeApp(firebaseConfig);

export const auth    = getAuth(app);
export const db      = getFirestore(app);
export const storage = getStorage(app);
