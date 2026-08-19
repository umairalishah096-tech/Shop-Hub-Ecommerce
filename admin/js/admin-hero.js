// Admin Hero Banner Editor JS
import { getHeroBanner, saveHeroBanner } from '../../js/firestore.js';
import { storage } from '../../js/firebase.js';
import { onAuthChange, logoutUser } from '../../js/auth.js';
import {
  ref,
  uploadBytesResumable,
  getDownloadURL
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-storage.js";

// ── State ─────────────────────────────────────────────────────────
const state = {
  img1: '', img2: '', img3: '',
  img1Size: 'medium', img2Size: 'medium', img3Size: 'medium',
  img1Shape: 'normal', img2Shape: 'normal', img3Shape: 'normal',
};

// Size → pixel map for preview card
const SIZE_MAP = { small: '70px', medium: '100px', large: '130px' };

// Shape → border-radius map
const SHAPE_MAP = { normal: '6px', rounded: '18px', circle: '50%' };

// ── Init ──────────────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', async () => {
  await guardAdmin();
  await loadCurrentHero();
  setupColorSync();
});

// ── Guard ─────────────────────────────────────────────────────────
function guardAdmin() {
  return new Promise((resolve) => {
    const unsub = onAuthChange((user) => {
      unsub();
      if (!user) { window.location.href = '../login.html'; return; }
      const name = user.displayName || user.email?.split('@')[0] || 'Admin';
      setText('adminName',   name);
      setText('adminAvatar', name[0].toUpperCase());
      resolve(user);
    });
  });
}

// ── Load hero from Firestore into form ────────────────────────────
async function loadCurrentHero() {
  try {
    const h = await getHeroBanner();
    if (!h) { liveUpdate(); return; }

    // Text
    setVal('fEyebrow',  h.eyebrow  || '');
    setVal('fTitle',    h.title    || '');
    setVal('fSubtitle', h.subtitle || '');
    setVal('fBtnText',  h.btnText  || 'Shop Now');

    // Badge
    setVal('fBadgeTop', h.badgeTop || 'UP TO');
    setVal('fBadgePct', h.badgePct || '40%');
    setVal('fBadgeBot', h.badgeBot || 'OFF');
    const bc = h.badgeColor || '#6c5ce7';
    setVal('fBadgeColor', bc); setVal('fBadgeColorHex', bc);

    // Background
    const bf = h.bgFrom || '#ece8ff';
    const bm = h.bgMid  || '#ddd6ff';
    const bt = h.bgTo   || '#cec5ff';
    setVal('fBgFrom', bf); setVal('fBgFromHex', bf);
    setVal('fBgMid',  bm); setVal('fBgMidHex',  bm);
    setVal('fBgTo',   bt); setVal('fBgToHex',   bt);

    // Images
    const i1 = h.img1 || 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=220&q=90';
    const i2 = h.img2 || 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=160&q=90';
    const i3 = h.img3 || 'https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=220&q=90';
    setVal('fImg1', i1); setVal('fImg2', i2); setVal('fImg3', i3);
    state.img1 = i1; state.img2 = i2; state.img3 = i3;
    refreshCardPreview(1, i1);
    refreshCardPreview(2, i2);
    refreshCardPreview(3, i3);

    // Size & Shape — restore saved values
    [1,2,3].forEach(n => {
      const size  = h[`img${n}Size`]  || 'medium';
      const shape = h[`img${n}Shape`] || 'normal';
      state[`img${n}Size`]  = size;
      state[`img${n}Shape`] = shape;
      activateSizeBtn(n, size);
      activateShapeBtn(n, shape);
    });

    liveUpdate();
  } catch (err) {
    console.warn('Load hero failed:', err.message);
    liveUpdate();
  }
}

// ── Live Preview update ───────────────────────────────────────────
window.liveUpdate = () => {
  const eyebrow  = getVal('fEyebrow')  || 'New Collection';
  const title    = getVal('fTitle')    || 'Discover the Best\nProducts for You';
  const subtitle = getVal('fSubtitle') || 'Premium quality, best prices & exclusive offers.';
  const btnText  = getVal('fBtnText')  || 'Shop Now';
  const badgeTop = getVal('fBadgeTop') || 'UP TO';
  const badgePct = getVal('fBadgePct') || '40%';
  const badgeBot = getVal('fBadgeBot') || 'OFF';
  const badgeColor= getVal('fBadgeColor') || '#6c5ce7';
  const bgFrom   = getVal('fBgFrom')   || '#ece8ff';
  const bgMid    = getVal('fBgMid')    || '#ddd6ff';
  const bgTo     = getVal('fBgTo')     || '#cec5ff';

  // Text
  setHTML('prevEyebrow',  esc(eyebrow));
  setHTML('prevTitle',    esc(title).replace(/\\n|\n/g,'<br>'));
  setHTML('prevDesc',     esc(subtitle));
  setHTML('prevBtnText',  esc(btnText));
  setHTML('prevBadgeTop', esc(badgeTop));
  setHTML('prevBadgePct', esc(badgePct));
  setHTML('prevBadgeBot', esc(badgeBot));

  // Colors
  const badge = document.getElementById('prevBadge');
  if (badge) badge.style.background = badgeColor;
  const miniHero = document.getElementById('miniHero');
  if (miniHero) miniHero.style.background =
    `linear-gradient(108deg, ${bgFrom} 0%, ${bgMid} 40%, ${bgTo} 100%)`;
  const swatch = document.getElementById('gradientPreview');
  if (swatch) swatch.style.background =
    `linear-gradient(108deg, ${bgFrom}, ${bgMid}, ${bgTo})`;

  // Sync hex inputs
  setVal('fBadgeColorHex', badgeColor);
  setVal('fBgFromHex',     bgFrom);
  setVal('fBgMidHex',      bgMid);
  setVal('fBgToHex',       bgTo);

  // Preview images with size+shape
  [1,2,3].forEach(n => {
    const url   = state[`img${n}`]   || getVal(`fImg${n}`);
    const size  = state[`img${n}Size`]  || 'medium';
    const shape = state[`img${n}Shape`] || 'normal';
    applyPreviewImg(n, url, size, shape);
  });
};

function applyPreviewImg(n, url, size, shape) {
  const prevId = `prevImg${n}`;
  const el     = document.getElementById(prevId);
  if (!el) return;
  if (url) {
    el.src            = url;
    el.style.display  = '';
    el.onerror        = () => { el.style.display = 'none'; };
  }
  // Apply size to preview
  const px = SIZE_MAP[size] || '100px';
  el.style.width        = px;
  el.style.height       = px;
  el.style.borderRadius = SHAPE_MAP[shape] || '6px';
  el.style.objectFit    = 'contain';
}

// ── Image card preview refresh ────────────────────────────────────
function refreshCardPreview(n, url) {
  const img = document.getElementById(`previewCard${n}`);
  const ph  = img?.nextElementSibling;
  if (!img) return;
  if (url) {
    img.src          = url;
    img.style.display = '';
    img.onload  = () => { if(ph) ph.classList.add('hidden'); };
    img.onerror = () => { img.style.display='none'; if(ph) ph.classList.remove('hidden'); };
    // Apply shape to card preview too
    const shape = state[`img${n}Shape`] || 'normal';
    img.style.borderRadius = SHAPE_MAP[shape];
  } else {
    img.style.display = 'none';
    if (ph) ph.classList.remove('hidden');
  }
}

window.updateImgPreview = (n) => {
  const url = getVal(`fImg${n}`);
  state[`img${n}`] = url;
  refreshCardPreview(n, url);
  liveUpdate();
};

window.setImg = (n, url) => {
  setVal(`fImg${n}`, url);
  state[`img${n}`] = url;
  refreshCardPreview(n, url);
  liveUpdate();
};

// ── Size control ──────────────────────────────────────────────────
window.setSize = (n, size) => {
  state[`img${n}Size`] = size;
  activateSizeBtn(n, size);
  liveUpdate();
};

function activateSizeBtn(n, size) {
  document.querySelectorAll(`#sizeBtns${n} .size-btn`).forEach(btn => {
    btn.classList.toggle('active', btn.dataset.size === size);
  });
}

// ── Shape control ─────────────────────────────────────────────────
window.setShape = (n, shape) => {
  state[`img${n}Shape`] = shape;
  activateShapeBtn(n, shape);
  // Also update card preview border-radius
  const img = document.getElementById(`previewCard${n}`);
  if (img) img.style.borderRadius = SHAPE_MAP[shape];
  liveUpdate();
};

function activateShapeBtn(n, shape) {
  document.querySelectorAll(`#shapeBtns${n} .shape-btn`).forEach(btn => {
    btn.classList.toggle('active', btn.dataset.shape === shape);
  });
}

// ── Firebase Storage Upload ───────────────────────────────────────
window.handleUpload = async (n, input) => {
  const file = input.files[0];
  if (!file) return;

  // Validate file type and size (max 5MB)
  if (!file.type.startsWith('image/')) {
    showUploadStatus(n, 'Only image files allowed.', 'error');
    return;
  }
  if (file.size > 5 * 1024 * 1024) {
    showUploadStatus(n, 'File too large. Max 5MB.', 'error');
    return;
  }

  // Show overlay + status
  showOverlay(n, true);
  showUploadStatus(n, 'Uploading...', 'uploading');

  try {
    // Create unique file path in Firebase Storage
    const fileName  = `hero/img${n}_${Date.now()}_${file.name.replace(/\s/g,'_')}`;
    const storageRef = ref(storage, fileName);
    const uploadTask = uploadBytesResumable(storageRef, file);

    uploadTask.on('state_changed',
      // Progress
      (snapshot) => {
        const pct = Math.round((snapshot.bytesTransferred / snapshot.totalBytes) * 100);
        updateRing(n, pct);
        setText(`pct${n}`, `${pct}%`);
      },
      // Error
      (err) => {
        showOverlay(n, false);
        showUploadStatus(n, `Upload failed: ${err.message}`, 'error');
        console.error('Upload error:', err);
      },
      // Success
      async () => {
        const downloadURL = await getDownloadURL(uploadTask.snapshot.ref);
        showOverlay(n, false);
        showUploadStatus(n, '✓ Uploaded successfully!', 'done');

        // Set URL in input + state
        setVal(`fImg${n}`, downloadURL);
        state[`img${n}`] = downloadURL;
        refreshCardPreview(n, downloadURL);
        liveUpdate();

        // Clear status after 3s
        setTimeout(() => hideUploadStatus(n), 3000);
        // Reset file input
        input.value = '';
      }
    );
  } catch (err) {
    showOverlay(n, false);
    showUploadStatus(n, `Error: ${err.message}`, 'error');
    console.error(err);
  }
};

// SVG progress ring update
function updateRing(n, pct) {
  const ring = document.getElementById(`ring${n}`);
  if (!ring) return;
  const circumference = 2 * Math.PI * 15; // r=15
  const offset = circumference - (pct / 100) * circumference;
  ring.style.strokeDasharray  = `${circumference}`;
  ring.style.strokeDashoffset = `${offset}`;
}

function showOverlay(n, show) {
  const el = document.getElementById(`uploadOverlay${n}`);
  if (!el) return;
  el.classList.toggle('hidden', !show);
  if (show) { updateRing(n, 0); setText(`pct${n}`, '0%'); }
}

function showUploadStatus(n, msg, type) {
  const el = document.getElementById(`uploadStatus${n}`);
  if (!el) return;
  el.textContent  = msg;
  el.className    = `upload-status ${type}`;
  el.classList.remove('hidden');
}
function hideUploadStatus(n) {
  const el = document.getElementById(`uploadStatus${n}`);
  if (el) el.classList.add('hidden');
}

// ── Color sync ────────────────────────────────────────────────────
function setupColorSync() {
  ['fBadgeColor','fBgFrom','fBgMid','fBgTo'].forEach(id => {
    document.getElementById(id)?.addEventListener('input', () => {
      setVal(id+'Hex', document.getElementById(id).value);
      liveUpdate();
    });
  });
}
window.syncColorFromHex = () => syncHexToPicker('fBadgeColorHex','fBadgeColor');
window.syncBgFromHex    = () => syncHexToPicker('fBgFromHex',    'fBgFrom');
window.syncBgMidHex     = () => syncHexToPicker('fBgMidHex',     'fBgMid');
window.syncBgToHex      = () => syncHexToPicker('fBgToHex',      'fBgTo');

function syncHexToPicker(hexId, pickerId) {
  const hex    = getVal(hexId).trim();
  const picker = document.getElementById(pickerId);
  if (picker && /^#[0-9a-fA-F]{6}$/.test(hex)) picker.value = hex;
  liveUpdate();
}

// ── Gradient presets ──────────────────────────────────────────────
window.applyPreset = (from, mid, to) => {
  setVal('fBgFrom', from); setVal('fBgFromHex', from);
  setVal('fBgMid',  mid);  setVal('fBgMidHex',  mid);
  setVal('fBgTo',   to);   setVal('fBgToHex',   to);
  liveUpdate();
};

// ── Save to Firestore ─────────────────────────────────────────────
window.saveHero = async () => {
  const btn  = document.getElementById('saveBtn');
  const orig = btn.innerHTML;
  btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Saving...';
  btn.disabled  = true;

  const data = {
    eyebrow:    getVal('fEyebrow')    || 'New Collection',
    title:      getVal('fTitle')      || 'Discover the Best\nProducts for You',
    subtitle:   getVal('fSubtitle')   || 'Premium quality, best prices & exclusive offers.',
    btnText:    getVal('fBtnText')    || 'Shop Now',
    badgeTop:   getVal('fBadgeTop')   || 'UP TO',
    badgePct:   getVal('fBadgePct')   || '40%',
    badgeBot:   getVal('fBadgeBot')   || 'OFF',
    badgeColor: getVal('fBadgeColor') || '#6c5ce7',
    bgFrom:     getVal('fBgFrom')     || '#ece8ff',
    bgMid:      getVal('fBgMid')      || '#ddd6ff',
    bgTo:       getVal('fBgTo')       || '#cec5ff',
    // Images
    img1:       state.img1 || getVal('fImg1') || 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=220&q=90',
    img1Alt:    'Product 1',
    img2:       state.img2 || getVal('fImg2') || 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=160&q=90',
    img2Alt:    'Product 2',
    img3:       state.img3 || getVal('fImg3') || 'https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=220&q=90',
    img3Alt:    'Product 3',
    // Size & Shape for each image
    img1Size:   state.img1Size  || 'medium',
    img2Size:   state.img2Size  || 'medium',
    img3Size:   state.img3Size  || 'medium',
    img1Shape:  state.img1Shape || 'normal',
    img2Shape:  state.img2Shape || 'normal',
    img3Shape:  state.img3Shape || 'normal',
  };

  try {
    await saveHeroBanner(data);
    showAlert('✅ Hero banner saved! Changes are now live on the homepage.', 'success');
    btn.innerHTML = '<i class="fas fa-check"></i> Saved!';
    setTimeout(() => { btn.innerHTML = orig; btn.disabled = false; }, 2500);
  } catch (err) {
    console.error('Save error:', err);
    showAlert('❌ Failed to save: ' + err.message, 'danger');
    btn.innerHTML = orig;
    btn.disabled  = false;
  }
};

// ── Reset defaults ────────────────────────────────────────────────
window.resetDefaults = () => {
  if (!confirm('Reset all hero banner fields to defaults?')) return;

  setVal('fEyebrow',       'New Collection');
  setVal('fTitle',         'Discover the Best\nProducts for You');
  setVal('fSubtitle',      'Premium quality, best prices & exclusive offers on all products.');
  setVal('fBtnText',       'Shop Now');
  setVal('fBadgeTop',      'UP TO');
  setVal('fBadgePct',      '40%');
  setVal('fBadgeBot',      'OFF');
  setVal('fBadgeColor',    '#6c5ce7'); setVal('fBadgeColorHex','#6c5ce7');
  setVal('fBgFrom',        '#ece8ff'); setVal('fBgFromHex','#ece8ff');
  setVal('fBgMid',         '#ddd6ff'); setVal('fBgMidHex','#ddd6ff');
  setVal('fBgTo',          '#cec5ff'); setVal('fBgToHex','#cec5ff');

  const i1='https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=220&q=90';
  const i2='https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=160&q=90';
  const i3='https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=220&q=90';
  setVal('fImg1',i1); setVal('fImg2',i2); setVal('fImg3',i3);
  state.img1=i1; state.img2=i2; state.img3=i3;

  [1,2,3].forEach(n => {
    state[`img${n}Size`]  = 'medium';
    state[`img${n}Shape`] = 'normal';
    activateSizeBtn(n,  'medium');
    activateShapeBtn(n, 'normal');
    refreshCardPreview(n, [i1,i2,i3][n-1]);
  });

  liveUpdate();
  showAlert('Fields reset to defaults. Click "Save & Publish" to apply.', 'info');
};

// ── Sidebar & Logout ──────────────────────────────────────────────
window.toggleSidebar = () => {
  document.getElementById('sidebar')?.classList.toggle('open');
  document.getElementById('sidebarOverlay')?.classList.toggle('open');
};
window.doLogout = async () => {
  try { await logoutUser(); } finally { window.location.href = '../login.html'; }
};

// ── Alert ─────────────────────────────────────────────────────────
function showAlert(msg, type = 'success') {
  const el = document.getElementById('pageAlert');
  if (!el) return;
  const icons = { success:'check-circle', danger:'exclamation-circle', info:'info-circle' };
  el.className = `alert alert-${type}`;
  el.innerHTML = `<i class="fas fa-${icons[type]||'info-circle'}"></i> ${msg}`;
  el.classList.remove('hidden');
  window.scrollTo({ top:0, behavior:'smooth' });
  setTimeout(() => el.classList.add('hidden'), 5000);
}

// ── Utility ───────────────────────────────────────────────────────
const getVal  = id    => document.getElementById(id)?.value || '';
const setVal  = (id,v)=> { const e=document.getElementById(id); if(e) e.value=v; };
const setText = (id,v)=> { const e=document.getElementById(id); if(e) e.textContent=v; };
const setHTML = (id,h)=> { const e=document.getElementById(id); if(e) e.innerHTML=h; };
const esc     = s     => String(s)
  .replace(/&/g,'&amp;').replace(/</g,'&lt;')
  .replace(/>/g,'&gt;').replace(/"/g,'&quot;');
