// Product Detail Page JS
import { getProductById, getProductsByCategory } from './firestore.js';
import { addToCart, updateCartBadge } from './cart.js';
import { onAuthChange, logoutUser } from './auth.js';
import { renderCard } from './main.js';

let currentProduct = null;

document.addEventListener('DOMContentLoaded', async () => {
  updateCartBadge();
  renderAuthNav();
  const id = new URLSearchParams(location.search).get('id');
  if (!id) { showErr('No product specified.'); return; }
  await loadProduct(id);
});

async function loadProduct(id) {
  const el = document.getElementById('productDetailContent');
  try {
    currentProduct = await getProductById(id);
    if (!currentProduct) { showErr('Product not found.'); return; }
    document.title = `${currentProduct.title} – ShopHub`;
    document.getElementById('breadcrumbTitle').textContent = currentProduct.title;
    renderDetail(currentProduct);
    await loadRelated(currentProduct.category, id);
  } catch (err) {
    showErr('Failed to load product.'); console.error(err);
  }
}

function renderDetail(p) {
  const el      = document.getElementById('productDetailContent');
  const rating  = p.rating || 4.5;
  const reviews = p.reviews || Math.floor(Math.random()*200+30);
  const stars   = Array.from({length:5},(_,i)=>`<i class="${i<Math.floor(rating)?'fas':'far'} fa-star" style="color:var(--yellow)"></i>`).join('');
  const disc    = p.originalPrice ? Math.round((1 - p.price/p.originalPrice)*100) : null;

  el.innerHTML = `
  <div class="detail-grid">
    <div class="detail-img-box">
      ${p.image
        ? `<img src="${p.image}" alt="${p.title}" onerror="this.parentElement.innerHTML='<div class=detail-img-ph>🛍️</div>'">`
        : '<div class="detail-img-ph">🛍️</div>'}
    </div>

    <div>
      <div class="detail-cat">${p.category||'General'}</div>
      <h1 class="detail-title">${p.title}</h1>
      <div class="detail-stars-row">
        <span class="stars">${stars}</span>
        <span>(${rating.toFixed(1)} · ${reviews} reviews)</span>
      </div>
      <div class="detail-price-row">
        <span class="detail-price">$${Number(p.price).toFixed(2)}</span>
        ${p.originalPrice ? `<span class="detail-old">$${Number(p.originalPrice).toFixed(2)}</span>` : ''}
        ${disc ? `<span class="detail-disc-tag">-${disc}% OFF</span>` : ''}
      </div>
      <p class="detail-desc">${p.description||'No description available.'}</p>

      <div class="qty-row">
        <span class="qty-label">Quantity:</span>
        <div class="qty-box">
          <button onclick="chQty(-1)">−</button>
          <input type="number" id="qtyInp" value="1" min="1" max="99"/>
          <button onclick="chQty(1)">+</button>
        </div>
      </div>

      <div class="detail-btns">
        <button class="btn btn-primary btn-lg" onclick="addToCartDetail()">
          <i class="fas fa-shopping-cart"></i> Add to Cart
        </button>
        <a href="cart.html" class="btn btn-outline btn-lg">
          <i class="fas fa-bag-shopping"></i> View Cart
        </a>
      </div>

      <div class="detail-meta-box">
        <div class="detail-meta-row"><strong>Category:</strong><span>${p.category||'—'}</span></div>
        <div class="detail-meta-row"><strong>Availability:</strong><span style="color:var(--green)"><i class="fas fa-check-circle"></i> In Stock</span></div>
        <div class="detail-meta-row"><strong>SKU:</strong><span>${p.id.slice(0,8).toUpperCase()}</span></div>
        <div class="detail-meta-row"><strong>Shipping:</strong><span>Free on orders over $50</span></div>
      </div>
    </div>
  </div>`;
}

window.chQty = delta => {
  const inp = document.getElementById('qtyInp');
  if (inp) inp.value = Math.max(1, Math.min(99, +inp.value + delta));
};

window.addToCartDetail = () => {
  if (!currentProduct) return;
  const qty = parseInt(document.getElementById('qtyInp')?.value||1);
  for (let i=0;i<qty;i++) addToCart(currentProduct);
};

async function loadRelated(cat, excludeId) {
  const el = document.getElementById('relatedProducts');
  try {
    if (!cat) { el.innerHTML=''; return; }
    const arr  = await getProductsByCategory(cat);
    const show = arr.filter(p=>p.id!==excludeId).slice(0,4);
    if (!show.length) { el.innerHTML=''; return; }
    el.innerHTML = show.map(p=>renderCard(p)).join('');
  } catch { el.innerHTML=''; }
}

function showErr(msg) {
  document.getElementById('productDetailContent').innerHTML=`
    <div class="error-state"><i class="fas fa-exclamation-circle"></i>
      <p>${msg}</p>
      <a href="products.html" class="btn btn-primary btn-sm" style="margin-top:10px">← Back to Products</a>
    </div>`;
}

function renderAuthNav() {
  onAuthChange(user=>{
    const nav = document.getElementById('authNav');
    if (!nav) return;
    if (user) {
      const n=(user.displayName||user.email.split('@')[0]).slice(0,12);
      nav.innerHTML=`<div style="display:flex">
        <a href="#" class="nav-btn"><i class="far fa-user"></i><span class="nav-btn-label">${n}</span></a>
        <button onclick="doLogoutDt()" class="nav-btn"><i class="fas fa-sign-out-alt"></i></button></div>`;
    } else {
      nav.innerHTML=`<a href="login.html" class="nav-btn"><i class="far fa-user"></i><span class="nav-btn-label">Login</span></a>`;
    }
  });
}
window.doLogoutDt = async()=>{ await logoutUser(); location.reload(); };
window.doNavSearch = ()=>{
  const v=document.getElementById('navSearch')?.value?.trim();
  if(v) location.href=`products.html?q=${encodeURIComponent(v)}`;
};
