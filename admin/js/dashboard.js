// Admin Dashboard JS
import { getDashboardStats, getAllProducts, getAllOrders } from '../../js/firestore.js';
import { auth } from '../../js/firebase.js';
import { onAuthChange, logoutUser } from '../../js/auth.js';

document.addEventListener('DOMContentLoaded', async () => {
  await guardAdmin();
  await Promise.all([loadStats(), loadRecentOrders(), loadRecentProducts()]);
});

// ── Guard ─────────────────────────────────────────────────────────
function guardAdmin() {
  return new Promise((resolve) => {
    // Show loading overlay while checking auth
    const body = document.querySelector('.page-body');
    if (body) body.style.opacity = '0.4';

    const unsub = onAuthChange((user) => {
      unsub();
      if (body) body.style.opacity = '1';

      if (!user) {
        window.location.href = '../login.html';
        return;
      }

      // Set admin name in sidebar
      const name = user.displayName || user.email?.split('@')[0] || 'Admin';
      const nameEl   = document.getElementById('adminName');
      const avatarEl = document.getElementById('adminAvatar');
      if (nameEl)   nameEl.textContent   = name;
      if (avatarEl) avatarEl.textContent = name[0].toUpperCase();

      resolve(user);
    });
  });
}

// ── Stats ─────────────────────────────────────────────────────────
async function loadStats() {
  try {
    const stats = await getDashboardStats();
    setText('statProducts',  stats.totalProducts);
    setText('statOrders',    stats.totalOrders);
    setText('statCustomers', stats.totalCustomers);
    setText('statRevenue',   '$' + Number(stats.totalRevenue).toFixed(2));

    // Pending badge in sidebar
    const orders  = await getAllOrders();
    const pending = orders.filter(o => o.status === 'Pending').length;
    const badge   = document.getElementById('pendingBadge');
    if (badge) {
      badge.textContent   = pending;
      badge.style.display = pending > 0 ? 'flex' : 'none';
    }

    renderStatusBreakdown(orders);
  } catch (err) {
    console.error('Stats error:', err);
    ['statProducts','statOrders','statCustomers','statRevenue']
      .forEach(id => setText(id, '—'));
  }
}

function setText(id, val) {
  const el = document.getElementById(id);
  if (el) el.textContent = val;
}

// ── Status Breakdown Chart ────────────────────────────────────────
function renderStatusBreakdown(orders) {
  const el       = document.getElementById('statusBreakdown');
  if (!el) return;
  const statuses = ['Pending','Processing','Shipped','Delivered','Cancelled'];
  const colors   = {
    Pending:    '#f59e0b',
    Processing: '#3b82f6',
    Shipped:    '#8b5cf6',
    Delivered:  '#22c55e',
    Cancelled:  '#ef4444'
  };
  const total = orders.length || 1;

  el.innerHTML = statuses.map(s => {
    const count = orders.filter(o => o.status === s).length;
    const pct   = ((count / total) * 100).toFixed(1);
    return `
      <div style="margin-bottom:14px">
        <div style="display:flex;justify-content:space-between;font-size:.83rem;margin-bottom:4px">
          <span style="font-weight:600">${s}</span>
          <span style="color:var(--gray)">${count} orders</span>
        </div>
        <div style="background:#f1f5f9;border-radius:999px;height:7px;overflow:hidden">
          <div style="height:100%;background:${colors[s]};border-radius:999px;width:${pct}%;transition:.6s ease"></div>
        </div>
      </div>`;
  }).join('');
}

// ── Recent Orders ─────────────────────────────────────────────────
async function loadRecentOrders() {
  const el = document.getElementById('recentOrdersList');
  if (!el) return;
  try {
    const orders = (await getAllOrders()).slice(0, 6);
    if (!orders.length) {
      el.innerHTML = `<div style="padding:20px;text-align:center;color:var(--gray);font-size:.85rem">
        No orders yet.</div>`;
      return;
    }
    el.innerHTML = orders.map(o => {
      const statusCls = `status-${(o.status||'Pending').toLowerCase()}`;
      return `
        <div style="display:flex;align-items:center;gap:10px;
                    padding:10px 0;border-bottom:1px solid #f1f5f9">
          <div style="font-weight:700;font-size:.82rem;min-width:105px;color:var(--primary)">
            #SH-${o.id.slice(-6).toUpperCase()}
          </div>
          <div style="flex:1;font-size:.82rem;color:var(--gray);overflow:hidden;text-overflow:ellipsis;white-space:nowrap">
            ${o.customer?.name || 'Guest'}
          </div>
          <span class="status-badge ${statusCls}">${o.status || 'Pending'}</span>
          <div style="font-weight:700;font-size:.85rem;color:var(--primary);min-width:65px;text-align:right">
            $${Number(o.total||0).toFixed(2)}
          </div>
        </div>`;
    }).join('');
  } catch (err) {
    el.innerHTML = `<div style="padding:14px;color:var(--red);font-size:.82rem">
      Failed to load orders.</div>`;
    console.error(err);
  }
}

// ── Recent Products ───────────────────────────────────────────────
async function loadRecentProducts() {
  const tbody = document.getElementById('recentProductsTable');
  if (!tbody) return;
  try {
    const products = (await getAllProducts()).slice(0, 5);
    if (!products.length) {
      tbody.innerHTML = `<tr><td colspan="4" style="text-align:center;padding:24px;color:var(--gray)">
        No products yet. <a href="products.html" style="color:var(--primary)">Add one →</a>
      </td></tr>`;
      return;
    }
    tbody.innerHTML = products.map(p => `
      <tr>
        <td>
          <div style="display:flex;align-items:center;gap:10px">
            <div style="width:40px;height:40px;border-radius:8px;background:var(--light);
                        overflow:hidden;display:flex;align-items:center;justify-content:center;
                        font-size:1.1rem;flex-shrink:0">
              ${p.image
                ? `<img src="${p.image}" style="width:100%;height:100%;object-fit:contain;padding:3px"
                     onerror="this.parentElement.textContent='🛍️'">`
                : '🛍️'}
            </div>
            <span style="font-weight:600;font-size:.85rem">${p.title}</span>
          </div>
        </td>
        <td><span class="status-badge status-processing">${p.category||'—'}</span></td>
        <td style="font-weight:700;color:var(--primary)">$${Number(p.price).toFixed(2)}</td>
        <td>
          <a href="products.html" class="btn btn-edit btn-icon" title="Edit"
            style="width:30px;height:30px;display:inline-flex;align-items:center;justify-content:center;
                   border-radius:7px;background:#eff6ff;color:var(--primary);font-size:.8rem">
            <i class="fas fa-pen"></i>
          </a>
        </td>
      </tr>`).join('');
  } catch (err) {
    tbody.innerHTML = `<tr><td colspan="4" style="text-align:center;color:var(--red);padding:20px">
      Failed to load.</td></tr>`;
    console.error(err);
  }
}

// ── Sidebar & Logout ──────────────────────────────────────────────
window.toggleSidebar = () => {
  document.getElementById('sidebar')?.classList.toggle('open');
  document.getElementById('sidebarOverlay')?.classList.toggle('open');
};

window.doLogout = async () => {
  try {
    await logoutUser();
  } finally {
    window.location.href = '../login.html';
  }
};
