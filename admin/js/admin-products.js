// Admin Products CRUD JS
import { getAllProducts, addProduct, updateProduct, deleteProduct } from '../../js/firestore.js';
import { onAuthChange, logoutUser } from '../../js/auth.js';

let allProducts = [];
let filtered    = [];
let deleteId    = null;

document.addEventListener('DOMContentLoaded', async () => {
  await guardAdmin();
  await loadProducts();

  // Image URL preview
  document.getElementById('pImage')?.addEventListener('input', previewImage);
});

// ── Guard: just require login ─────────────────────────────────────
async function guardAdmin() {
  return new Promise((resolve) => {
    const unsub = onAuthChange((user) => {
      unsub();
      if (!user) { window.location.href = '../login.html'; return; }
      const name = user.displayName || user.email?.split('@')[0] || 'Admin';
      const el = document.getElementById('adminName');
      const av = document.getElementById('adminAvatar');
      if (el) el.textContent = name;
      if (av) av.textContent = name[0].toUpperCase();
      resolve();
    });
  });
}

// ── Load Products ─────────────────────────────────────────────────
async function loadProducts() {
  const tbody = document.getElementById('productsTableBody');
  if (!tbody) return;
  try {
    allProducts = await getAllProducts();
    filtered    = [...allProducts];
    populateCatFilter();
    renderTable();
  } catch (err) {
    tbody.innerHTML = '<tr><td colspan="5" style="text-align:center;color:var(--red);padding:2rem">Failed to load products.</td></tr>';
    console.error(err);
  }
}

function populateCatFilter() {
  const sel = document.getElementById('catFilter');
  if (!sel) return;
  const cats = [...new Set(allProducts.map(p => p.category).filter(Boolean))].sort();
  sel.innerHTML = '<option value="">All Categories</option>' +
    cats.map(c => `<option value="${c}">${c}</option>`).join('');
}

// ── Render Table ──────────────────────────────────────────────────
function renderTable() {
  const tbody = document.getElementById('productsTableBody');
  const count = document.getElementById('productCount');
  if (count) count.textContent = `${filtered.length} product${filtered.length !== 1 ? 's' : ''}`;

  if (!filtered.length) {
    tbody.innerHTML = `
      <tr class="empty-row">
        <td colspan="5">
          <i class="fas fa-box-open"></i><br>
          No products found. <button onclick="openAddModal()" class="btn btn-primary btn-sm" style="margin-top:.5rem">Add First Product</button>
        </td>
      </tr>`;
    return;
  }

  tbody.innerHTML = filtered.map(p => `
    <tr>
      <td>
        <div style="display:flex;align-items:center;gap:.75rem">
          <div class="product-thumb">
            ${p.image ? `<img src="${p.image}" alt="${p.title}" onerror="this.parentElement.textContent='🛍️'">` : '🛍️'}
          </div>
          <div>
            <div style="font-weight:600;font-size:.88rem">${escHtml(p.title)}</div>
            <div style="font-size:.75rem;color:var(--gray)">#${p.id.slice(0,8)}</div>
          </div>
        </div>
      </td>
      <td><span class="status-badge status-processing">${escHtml(p.category || '—')}</span></td>
      <td style="font-weight:700;color:var(--primary)">$${Number(p.price).toFixed(2)}</td>
      <td style="max-width:200px">
        <div style="font-size:.82rem;color:var(--gray);white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${escHtml(p.description || '—')}</div>
      </td>
      <td>
        <div class="actions-cell">
          <button class="btn btn-icon btn-edit" onclick="openEditModal('${p.id}')" title="Edit">
            <i class="fas fa-pen"></i>
          </button>
          <button class="btn btn-icon btn-delete" onclick="openDeleteModal('${p.id}', '${escHtml(p.title).replace(/'/g, "\\'")}')" title="Delete">
            <i class="fas fa-trash"></i>
          </button>
          <a href="../product-detail.html?id=${p.id}" target="_blank" class="btn btn-icon btn-view" title="View">
            <i class="fas fa-eye"></i>
          </a>
        </div>
      </td>
    </tr>`).join('');
}

// ── Filter ────────────────────────────────────────────────────────
window.filterProducts = () => {
  const search = (document.getElementById('productSearch')?.value || '').toLowerCase();
  const cat    = document.getElementById('catFilter')?.value || '';

  filtered = allProducts.filter(p => {
    const matchSearch = !search || p.title?.toLowerCase().includes(search) || p.category?.toLowerCase().includes(search);
    const matchCat    = !cat || p.category === cat;
    return matchSearch && matchCat;
  });
  renderTable();
};

// ── Add Modal ─────────────────────────────────────────────────────
window.openAddModal = () => {
  document.getElementById('modalTitle').innerHTML = '<i class="fas fa-plus"></i> Add Product';
  document.getElementById('productId').value = '';
  clearForm();
  clearModalAlert();
  document.getElementById('productModal').classList.add('open');
};

// ── Edit Modal ────────────────────────────────────────────────────
window.openEditModal = (id) => {
  const product = allProducts.find(p => p.id === id);
  if (!product) return;

  document.getElementById('modalTitle').innerHTML = '<i class="fas fa-pen"></i> Edit Product';
  document.getElementById('productId').value      = id;
  document.getElementById('pTitle').value         = product.title || '';
  document.getElementById('pCategory').value      = product.category || '';
  document.getElementById('pPrice').value         = product.price || '';
  document.getElementById('pImage').value         = product.image || '';
  document.getElementById('pDescription').value   = product.description || '';

  clearModalAlert();
  previewImage();
  document.getElementById('productModal').classList.add('open');
};

// ── Close Modal ───────────────────────────────────────────────────
window.closeModal = () => {
  document.getElementById('productModal').classList.remove('open');
};

// ── Save Product ──────────────────────────────────────────────────
window.saveProduct = async () => {
  if (!validateProductForm()) return;

  const id    = document.getElementById('productId').value;
  const btn   = document.getElementById('saveBtn');
  const orig  = btn.innerHTML;
  btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Saving...';
  btn.disabled  = true;

  const data = {
    title:       document.getElementById('pTitle').value.trim(),
    category:    document.getElementById('pCategory').value.trim(),
    price:       parseFloat(document.getElementById('pPrice').value),
    image:       document.getElementById('pImage').value.trim(),
    description: document.getElementById('pDescription').value.trim()
  };

  try {
    if (id) {
      await updateProduct(id, data);
      showPageAlert('Product updated successfully!', 'success');
    } else {
      await addProduct(data);
      showPageAlert('Product added successfully!', 'success');
    }
    closeModal();
    await loadProducts();
  } catch (err) {
    showModalAlert('Failed to save product. Please try again.', 'danger');
    console.error(err);
  } finally {
    btn.innerHTML = orig;
    btn.disabled  = false;
  }
};

// ── Delete Modal ──────────────────────────────────────────────────
window.openDeleteModal = (id, name) => {
  deleteId = id;
  document.getElementById('deleteProductName').textContent = name;
  document.getElementById('deleteModal').classList.add('open');
};

window.closeDeleteModal = () => {
  document.getElementById('deleteModal').classList.remove('open');
  deleteId = null;
};

window.confirmDelete = async () => {
  if (!deleteId) return;
  const btn = document.getElementById('confirmDeleteBtn');
  btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Deleting...';
  btn.disabled  = true;

  try {
    await deleteProduct(deleteId);
    closeDeleteModal();
    showPageAlert('Product deleted successfully.', 'success');
    await loadProducts();
  } catch (err) {
    showPageAlert('Failed to delete product.', 'danger');
    console.error(err);
  } finally {
    btn.innerHTML = '<i class="fas fa-trash"></i> Delete';
    btn.disabled  = false;
  }
};

// ── Form Validation ───────────────────────────────────────────────
function validateProductForm() {
  const fields = [
    { id: 'pTitle',       errId: 'err-pTitle',       label: 'Title' },
    { id: 'pCategory',    errId: 'err-pCategory',    label: 'Category' },
    { id: 'pPrice',       errId: 'err-pPrice',       label: 'Price' },
    { id: 'pDescription', errId: 'err-pDescription', label: 'Description' },
  ];
  let valid = true;
  fields.forEach(({ id, errId, label }) => {
    const el  = document.getElementById(id);
    const err = document.getElementById(errId);
    if (el && !el.value.trim()) {
      if (err) err.textContent = `${label} is required`;
      el.classList.add('error');
      valid = false;
    } else if (el) {
      if (err) err.textContent = '';
      el.classList.remove('error');
    }
  });

  const price = parseFloat(document.getElementById('pPrice')?.value);
  if (!isNaN(price) && price < 0) {
    const err = document.getElementById('err-pPrice');
    if (err) err.textContent = 'Price must be positive';
    document.getElementById('pPrice')?.classList.add('error');
    valid = false;
  }

  return valid;
}

function clearForm() {
  ['pTitle', 'pCategory', 'pPrice', 'pImage', 'pDescription'].forEach(id => {
    const el = document.getElementById(id);
    if (el) { el.value = ''; el.classList.remove('error'); }
  });
  ['err-pTitle', 'err-pCategory', 'err-pPrice', 'err-pDescription'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.textContent = '';
  });
  const preview = document.getElementById('imagePreview');
  if (preview) preview.classList.add('hidden');
}

// ── Image Preview ─────────────────────────────────────────────────
function previewImage() {
  const url     = document.getElementById('pImage')?.value?.trim();
  const preview = document.getElementById('imagePreview');
  const img     = document.getElementById('previewImg');
  if (!preview || !img) return;
  if (url) {
    img.src = url;
    img.onload  = () => preview.classList.remove('hidden');
    img.onerror = () => preview.classList.add('hidden');
  } else {
    preview.classList.add('hidden');
  }
}

// ── Alerts ────────────────────────────────────────────────────────
function showPageAlert(msg, type) {
  const el = document.getElementById('pageAlert');
  if (!el) return;
  el.className  = `alert alert-${type}`;
  el.innerHTML  = `<i class="fas fa-${type === 'success' ? 'check-circle' : 'exclamation-circle'}"></i> ${msg}`;
  el.classList.remove('hidden');
  setTimeout(() => el.classList.add('hidden'), 4000);
}

function showModalAlert(msg, type) {
  const el = document.getElementById('modalAlert');
  if (!el) return;
  el.className  = `alert alert-${type}`;
  el.innerHTML  = `<i class="fas fa-exclamation-circle"></i> ${msg}`;
  el.classList.remove('hidden');
}

function clearModalAlert() {
  const el = document.getElementById('modalAlert');
  if (el) { el.className = 'hidden'; el.innerHTML = ''; }
}

// ── Sidebar ───────────────────────────────────────────────────────
window.toggleSidebar = () => {
  document.getElementById('sidebar')?.classList.toggle('open');
  document.getElementById('sidebarOverlay')?.classList.toggle('open');
};

window.doLogout = async () => {
  await logoutUser();
  window.location.href = '../login.html';
};

// ── Helpers ───────────────────────────────────────────────────────
function escHtml(str) {
  return String(str).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}
