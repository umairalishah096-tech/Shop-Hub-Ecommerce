// Homepage JS
import { getFeaturedProducts, getHeroBanner } from './firestore.js';
import { addToCart, updateCartBadge } from './cart.js';
import { onAuthChange, logoutUser } from './auth.js';

document.addEventListener('DOMContentLoaded', async () => {
  updateCartBadge();
  setupNavSearch();
  renderAuthNav();
  // Load hero + products in parallel
  await Promise.all([
    loadHero(),
    loadSection('flashDeals',  5),
    loadSection('newArrivals', 5),
    loadSection('bestSellers', 5),
  ]);
});

// ── Hero Banner from Firestore ────────────────────────────────────
async function loadHero() {
  try {
    const h = await getHeroBanner();
    if (!h) return;

    // Size → CSS dimension map
    const SIZE_MAP  = { small: '100px', medium: '140px', large: '185px' };
    // Shape → border-radius map
    const SHAPE_MAP = { normal: '6px', rounded: '20px', circle: '50%' };

    // ── Text ──
    const setTxt = (id, val) => {
      const el = document.getElementById(id);
      if (el && val) el.innerHTML = val.replace(/\n/g, '<br>');
    };
    setTxt('heroEyebrow',  h.eyebrow);
    setTxt('heroTitle',    h.title);
    setTxt('heroSubtitle', h.subtitle);
    setTxt('heroBadgePct', h.badgePct);
    setTxt('heroBadgeTop', h.badgeTop);
    setTxt('heroBadgeBot', h.badgeBot);

    const btn = document.getElementById('heroBtn');
    if (btn && h.btnText)
      btn.innerHTML = `${h.btnText} <i class="fas fa-arrow-right"></i>`;

    // ── Product images with size + shape ──
    [1,2,3].forEach(n => {
      const imgEl  = document.getElementById(`heroImg${n}`);
      const src    = h[`img${n}`];
      const alt    = h[`img${n}Alt`];
      const size   = h[`img${n}Size`]  || 'medium';
      const shape  = h[`img${n}Shape`] || 'normal';

      if (!imgEl) return;

      if (src) {
        imgEl.src = src;
        if (alt) imgEl.alt = alt;
      }

      // Apply size
      const dim = SIZE_MAP[size] || '140px';
      imgEl.style.width     = dim;
      imgEl.style.height    = dim;
      imgEl.style.objectFit = 'contain';

      // Apply shape
      imgEl.style.borderRadius = SHAPE_MAP[shape] || '6px';
    });

    // ── Background gradient ──
    const banner = document.getElementById('heroBanner');
    if (banner && h.bgFrom && h.bgMid && h.bgTo) {
      banner.style.background =
        `linear-gradient(108deg, ${h.bgFrom} 0%, ${h.bgMid} 40%, ${h.bgTo} 100%)`;
    }

    // ── Badge color ──
    const badge = document.getElementById('heroBadge');
    if (badge && h.badgeColor) badge.style.background = h.badgeColor;

  } catch (err) {
    console.warn('Hero load failed, using defaults:', err.message);
  }
}

async function loadSection(id, count) {
  const el = document.getElementById(id);
  if (!el) return;
  try {
    const all = await getFeaturedProducts(20);
    if (!all.length) {
      el.innerHTML = `<div class="empty-state" style="grid-column:1/-1">
        <i class="fas fa-box-open"></i>
        <p>No products yet. <a href="firebase-test.html" style="color:var(--primary)">Seed products →</a></p>
      </div>`;
      return;
    }
    const shuffled = [...all].sort(() => Math.random() - 0.5).slice(0, count);
    el.innerHTML = shuffled.map(p => renderCard(p)).join('');
  } catch (e) {
    el.innerHTML = `<div class="error-state" style="grid-column:1/-1">
      <i class="fas fa-exclamation-circle"></i> <p>Failed to load. Check Firebase.</p>
    </div>`;
    console.error(e);
  }
}

export function renderCard(p) {
  const disc    = p.originalPrice ? Math.round((1 - p.price/p.originalPrice)*100) : null;
  const rating  = p.rating || 4.5;
  const reviews = p.reviews || Math.floor(Math.random()*180+20);
  const stars   = buildStars(rating);
  const oldPx   = p.originalPrice
    ? `<span class="p-old-price">$${Number(p.originalPrice).toFixed(2)}</span>` : '';

  return `
  <div class="p-card" onclick="location.href='product-detail.html?id=${p.id}'">
    ${disc ? `<span class="p-disc">-${disc}%</span>` : ''}
    <button class="p-wish" onclick="event.stopPropagation()"><i class="far fa-heart"></i></button>
    <div class="p-img">
      ${p.image
        ? `<img src="${p.image}" alt="${p.title}" loading="lazy"
             onerror="this.parentElement.innerHTML='<div class=p-img-ph>🛍️</div>'">`
        : '<div class="p-img-ph">🛍️</div>'}
    </div>
    <div class="p-body">
      <div class="p-name">${p.title}</div>
      <div class="p-stars">
        <span class="p-stars-val">${stars}</span>
        <span class="p-stars-cnt">(${reviews})</span>
      </div>
      <div class="p-price-row">
        <span class="p-price">$${Number(p.price).toFixed(2)}</span>
        ${oldPx}
        <button class="p-cart-btn"
          onclick="event.stopPropagation();handleAdd(event,${JSON.stringify(p).replace(/"/g,'&quot;')})">
          <i class="fas fa-shopping-cart"></i>
        </button>
      </div>
    </div>
  </div>`;
}

function buildStars(r) {
  const f = Math.floor(r), h = r%1>=.5?1:0, e = 5-f-h;
  return '★'.repeat(f) + (h?'⭑':'') + '☆'.repeat(e);
}

window.handleAdd = (e, p) => {
  e.preventDefault(); e.stopPropagation();
  addToCart(p);
};

function renderAuthNav() {
  onAuthChange((user) => {
    const nav  = document.getElementById('authNav');
    const mob  = document.getElementById('mobileAuthLink');
    if (!nav) return;
    if (user) {
      const name = (user.displayName || user.email.split('@')[0]).slice(0,12);
      nav.innerHTML = `
        <div style="display:flex;align-items:center">
          <a href="#" class="nav-btn"><i class="far fa-user"></i><span class="nav-btn-label">${name}</span></a>
          <button onclick="doLogout()" class="nav-btn" title="Logout"><i class="fas fa-sign-out-alt"></i></button>
        </div>`;
      if (mob) { mob.textContent='Logout'; mob.onclick=e=>{e.preventDefault();doLogout();}; }
    } else {
      nav.innerHTML = `<a href="login.html" class="nav-btn"><i class="far fa-user"></i><span class="nav-btn-label">Login</span></a>`;
    }
  });
}

window.doLogout = async () => { await logoutUser(); location.reload(); };

function setupNavSearch() {
  const inp = document.getElementById('navSearch');
  if (inp) inp.addEventListener('keydown', e => { if(e.key==='Enter') doNavSearch(); });
}
window.doNavSearch = () => {
  const v = document.getElementById('navSearch')?.value?.trim();
  if (v) location.href = `products.html?q=${encodeURIComponent(v)}`;
};
