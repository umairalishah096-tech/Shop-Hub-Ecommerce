// Firestore Data Operations Module
import { db } from "./firebase.js";
import {
  collection,
  doc,
  addDoc,
  getDoc,
  getDocs,
  updateDoc,
  setDoc,
  deleteDoc,
  query,
  where,
  orderBy,
  serverTimestamp,
  limit
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

// ─── HERO BANNER ─────────────────────────────────────────────────

const HERO_DOC = "main";   // single document: settings/main

export async function getHeroBanner() {
  try {
    const snap = await getDoc(doc(db, "settings", HERO_DOC));
    if (snap.exists()) return snap.data();
  } catch (e) {
    console.warn("getHeroBanner:", e.message);
  }
  // Default fallback if nothing saved yet
  return {
    eyebrow:    "New Collection",
    title:      "Discover the Best\nProducts for You",
    subtitle:   "Premium quality, best prices & exclusive offers on all products.",
    btnText:    "Shop Now",
    badgeTop:   "UP TO",
    badgePct:   "40%",
    badgeBot:   "OFF",
    img1:       "https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=220&q=90",
    img1Alt:    "Wireless Headphones",
    img1Size:   "medium",
    img1Shape:  "normal",
    img2:       "https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=160&q=90",
    img2Alt:    "Smart Watch",
    img2Size:   "medium",
    img2Shape:  "normal",
    img3:       "https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=220&q=90",
    img3Alt:    "Sport Sneakers",
    img3Size:   "medium",
    img3Shape:  "normal",
    bgFrom:     "#ece8ff",
    bgMid:      "#ddd6ff",
    bgTo:       "#cec5ff",
    badgeColor: "#6c5ce7",
    updatedAt:  null
  };
}

export async function saveHeroBanner(data) {
  await setDoc(doc(db, "settings", HERO_DOC), {
    ...data,
    updatedAt: serverTimestamp()
  });
}

// ─── PRODUCTS ────────────────────────────────────────────────────

export async function getAllProducts() {
  const snap = await getDocs(collection(db, "products"));
  return snap.docs.map(d => ({ id: d.id, ...d.data() }));
}

export async function getProductById(id) {
  const snap = await getDoc(doc(db, "products", id));
  return snap.exists() ? { id: snap.id, ...snap.data() } : null;
}

export async function getProductsByCategory(category) {
  const q = query(collection(db, "products"), where("category", "==", category));
  const snap = await getDocs(q);
  return snap.docs.map(d => ({ id: d.id, ...d.data() }));
}

export async function getFeaturedProducts(count = 8) {
  const q = query(collection(db, "products"), limit(count));
  const snap = await getDocs(q);
  return snap.docs.map(d => ({ id: d.id, ...d.data() }));
}

export async function addProduct(productData) {
  const docRef = await addDoc(collection(db, "products"), {
    ...productData,
    createdAt: serverTimestamp()
  });
  return docRef.id;
}

export async function updateProduct(id, productData) {
  await updateDoc(doc(db, "products", id), {
    ...productData,
    updatedAt: serverTimestamp()
  });
}

export async function deleteProduct(id) {
  await deleteDoc(doc(db, "products", id));
}

// ─── ORDERS ──────────────────────────────────────────────────────

export async function createOrder(orderData) {
  const docRef = await addDoc(collection(db, "orders"), {
    ...orderData,
    status: "Pending",
    createdAt: serverTimestamp()
  });
  return docRef.id;
}

export async function getAllOrders() {
  // orderBy requires a Firestore index; fall back to client-side sort if it fails
  try {
    const q = query(collection(db, "orders"), orderBy("createdAt", "desc"));
    const snap = await getDocs(q);
    return snap.docs.map(d => ({ id: d.id, ...d.data() }));
  } catch {
    const snap = await getDocs(collection(db, "orders"));
    const docs = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    return docs.sort((a, b) => {
      const ta = a.createdAt?.toMillis?.() || 0;
      const tb = b.createdAt?.toMillis?.() || 0;
      return tb - ta;
    });
  }
}

export async function getOrderById(id) {
  const snap = await getDoc(doc(db, "orders", id));
  return snap.exists() ? { id: snap.id, ...snap.data() } : null;
}

export async function getOrdersByUser(userId) {
  const q = query(collection(db, "orders"), where("userId", "==", userId));
  const snap = await getDocs(q);
  const docs = snap.docs.map(d => ({ id: d.id, ...d.data() }));
  return docs.sort((a, b) => {
    const ta = a.createdAt?.toMillis?.() || 0;
    const tb = b.createdAt?.toMillis?.() || 0;
    return tb - ta;
  });
}

export async function updateOrderStatus(id, status) {
  await updateDoc(doc(db, "orders", id), { status, updatedAt: serverTimestamp() });
}

// ─── USERS ───────────────────────────────────────────────────────

export async function getAllUsers() {
  const snap = await getDocs(collection(db, "users"));
  return snap.docs.map(d => ({ id: d.id, ...d.data() }));
}

// ─── CATEGORIES ──────────────────────────────────────────────────

export async function getCategories() {
  const products = await getAllProducts();
  const cats = [...new Set(products.map(p => p.category).filter(Boolean))];
  return cats;
}

// ─── STATS ───────────────────────────────────────────────────────

export async function getDashboardStats() {
  const [products, orders, users] = await Promise.all([
    getDocs(collection(db, "products")),
    getDocs(collection(db, "orders")),
    getDocs(collection(db, "users"))
  ]);

  const orderDocs = orders.docs.map(d => d.data());
  const totalRevenue = orderDocs.reduce((sum, o) => sum + (o.total || 0), 0);

  return {
    totalProducts: products.size,
    totalOrders: orders.size,
    totalCustomers: users.size,
    totalRevenue
  };
}
