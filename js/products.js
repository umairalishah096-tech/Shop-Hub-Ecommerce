// Products Listing Page JS
import { getAllProducts } from './firestore.js';
import { addToCart, updateCartBadge } from './cart.js';
import { onAuthChange, logoutUser } from './auth.js';
import { renderCard } from './main.js';

let allProducts = [], filtered = [];

document.addEventListener('DOMContentLoaded', async () => {
  updateCartBadge();
  renderAuthNav();
  await loadProducts();
  readURLParams();
});

async function loadProducts() {
  const el = document.getElementById('productsList');
  try {
    allProducts = await getAllProducts();
    filtered    = [...allProducts];
    buildCatFilters();
    applyFilters();
  } catch (err) {
    el.innerHTML = `<div class="error-state" style="grid-column:1/-1">
      <i class="fas fa-exclamation-circle"></i> <p>Failed to load products.</p>
    </div>`;
    console.error(err);
  }
}

function buildCatFilters() {
  const cats = [...new Set(allProducts.map(p=>p.category).filter(Boolean))].sort();
  const wrap = document.getElementById('categoryFilters');
  if (!wrap) return;
  wrap.innerHTML = `<label class="fp-option"><input type="radio" name="cat" value="" checked onchange="applyFilters()"> All Categories</label>`
    + cats.map(c=>`<label class="fp-option"><input type="radio" name="cat" value="${c}" onchange="applyFilters()"> ${c}</label>`).join('');
}

window.applyFilters = () => {
  const search = (document.getElementById('navSearch')?.value||'').toLowerCase();
  const catEl  = document.querySelector('input[name="cat"]:checked');
  const prEl   = document.querySelector('input[name="price"]:checked');
  const sort   = document.getElementById('sortSelect')?.value||'';
  const cat    = catEl?.value||'';
  const price  = prEl?.value||'';
  const urlQ   = new URLSearchParams(location.search).get('q')||'';
  const term   = urlQ||search;

  filtered = allProducts.filter(p=>{
    const ms = !term || p.title?.toLowerCase().includes(term);
    const mc = !cat  || p.category===cat;
    let   mp = true;
    if (price) {
      const [mn,mx] = price.split('-').map(Number);
      mp = p.price>=mn && p.price<=mx;
    }
    return ms && mc && mp;
  });

  if (sort==='price-asc')  filtered.sort((a,b)=>a.price-b.price);
  if (sort==='price-desc') filtered.sort((a,b)=>b.price-a.price);
  if (sort==='name-asc')   filtered.sort((a,b)=>a.title.localeCompare(b.title));
  if (sort==='name-desc')  filtered.sort((a,b)=>b.title.localeCompare(a.title));

  renderProducts();
};

function renderProducts() {
  const el  = document.getElementById('productsList');
  const cnt = document.getElementById('resultsCount');
  if (cnt) cnt.textContent = `${filtered.length} product${filtered.length!==1?'s':''} found`;

  if (!filtered.length) {
    el.innerHTML = `<div class="empty-state" style="grid-column:1/-1">
      <i class="fas fa-search"></i>
      <p>No products found.</p>
      <button onclick="clearFilters()" class="btn btn-primary btn-sm" style="margin-top:8px">Clear Filters</button>
    </div>`;
    return;
  }
  el.innerHTML = filtered.map(p=>renderCard(p)).join('');
}

window.clearFilters = () => {
  const first = r => document.querySelectorAll(`input[name="${r}"]`)[0]?.click();
  first('cat'); first('price');
  const s = document.getElementById('sortSelect'); if(s) s.value='';
  history.replaceState({},'','products.html');
  const si = document.getElementById('searchInfo'); if(si){si.classList.add('hidden');}
  applyFilters();
};

function readURLParams() {
  const p   = new URLSearchParams(location.search);
  const q   = p.get('q');
  const cat = p.get('cat');

  if (q) {
    const si  = document.getElementById('searchInfo');
    const txt = document.getElementById('searchInfoTxt');
    if (si && txt) { txt.textContent=`Results for: "${q}"`; si.classList.remove('hidden'); }
    const pg  = document.getElementById('pgTitle');
    const pgh = document.getElementById('pgHeading');
    if(pg)  pg.textContent  = `Search: ${q}`;
    if(pgh) pgh.textContent = `Search Results for "${q}"`;
    applyFilters();
  }
  if (cat) {
    const pg  = document.getElementById('pgTitle');
    const pgh = document.getElementById('pgHeading');
    if(pg)  pg.textContent  = cat;
    if(pgh) pgh.textContent = cat;
    const radio = document.querySelector(`input[name="cat"][value="${cat}"]`);
    if (radio) { radio.checked=true; applyFilters(); }
  }
}

function renderAuthNav() {
  onAuthChange(user=>{
    const nav = document.getElementById('authNav');
    if (!nav) return;
    if (user) {
      const n = (user.displayName||user.email.split('@')[0]).slice(0,12);
      nav.innerHTML=`<div style="display:flex">
        <a href="#" class="nav-btn"><i class="far fa-user"></i><span class="nav-btn-label">${n}</span></a>
        <button onclick="doLogoutPg()" class="nav-btn"><i class="fas fa-sign-out-alt"></i></button></div>`;
    } else {
      nav.innerHTML=`<a href="login.html" class="nav-btn"><i class="far fa-user"></i><span class="nav-btn-label">Login</span></a>`;
    }
  });
}
window.doLogoutPg = async () => { await logoutUser(); location.reload(); };
window.doNavSearch = () => {
  const v = document.getElementById('navSearch')?.value?.trim();
  if(v){ history.replaceState({},'',`products.html?q=${encodeURIComponent(v)}`); location.reload(); }
};
