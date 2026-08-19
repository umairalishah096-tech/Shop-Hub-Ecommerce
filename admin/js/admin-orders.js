// Admin Orders JS
import { getAllOrders, updateOrderStatus } from '../../js/firestore.js';
import { onAuthChange, logoutUser } from '../../js/auth.js';

let allOrders = [];
let filtered  = [];
let currentOrderId = null;

document.addEventListener('DOMContentLoaded', async () => {
  await guardAdmin();
  await loadOrders();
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

// ── Load Orders ───────────────────────────────────────────────────
async function loadOrders() {
  const tbody = document.getElementById('ordersTableBody');
  if (!tbody) return;
  try {
    allOrders = await getAllOrders();
    filtered  = [...allOrders];
    updateOrderStats();
    renderTable();
  } catch (err) {
    tbody.innerHTML = '<tr><td colspan="7" style="text-align:center;color:var(--red);padding:2rem">Failed to load orders.</td></tr>';
    console.error(err);
  }
}

// ── Order Stats ───────────────────────────────────────────────────
function updateOrderStats() {
  const statusCount = (s) => allOrders.filter(o => o.status === s).length;
  const el = (id, val) => { const e = document.getElementById(id); if (e) e.textContent = val; };

  el('oTotal',     allOrders.length);
  el('oPending',   statusCount('Pending'));
  el('oShipped',   statusCount('Shipped'));
  el('oDelivered', statusCount('Delivered'));

  const count = document.getElementById('ordersCount');
  if (count) count.textContent = `${filtered.length} order${filtered.length !== 1 ? 's' : ''}`;
}

// ── Render Table ──────────────────────────────────────────────────
function renderTable() {
  const tbody = document.getElementById('ordersTableBody');
  const count = document.getElementById('ordersCount');
  if (count) count.textContent = `${filtered.length} order${filtered.length !== 1 ? 's' : ''}`;

  if (!filtered.length) {
    tbody.innerHTML = `<tr class="empty-row"><td colspan="7"><i class="fas fa-shopping-bag"></i><br>No orders found.</td></tr>`;
    return;
  }

  tbody.innerHTML = filtered.map(o => {
    const dateStr = o.createdAt?.toDate
      ? o.createdAt.toDate().toLocaleDateString('en-US', { year:'numeric', month:'short', day:'numeric' })
      : '—';
    const statusClass = `status-${(o.status || 'Pending').toLowerCase()}`;
    const itemCount   = o.items?.length || 0;

    return `
      <tr>
        <td style="font-weight:700;color:var(--primary)">#SW-${o.id.slice(-6).toUpperCase()}</td>
        <td>
          <div style="font-weight:600;font-size:.88rem">${escHtml(o.customer?.name || 'Guest')}</div>
          <div style="font-size:.75rem;color:var(--gray)">${escHtml(o.customer?.email || '')}</div>
        </td>
        <td style="color:var(--gray);font-size:.85rem">${itemCount} item${itemCount !== 1 ? 's' : ''}</td>
        <td style="font-weight:700;color:var(--primary)">$${Number(o.total || 0).toFixed(2)}</td>
        <td><span class="status-badge ${statusClass}">${o.status || 'Pending'}</span></td>
        <td style="font-size:.82rem;color:var(--gray)">${dateStr}</td>
        <td>
          <div class="actions-cell">
            <button class="btn btn-icon btn-view" onclick="openOrderDetail('${o.id}')" title="View Details">
              <i class="fas fa-eye"></i>
            </button>
          </div>
        </td>
      </tr>`;
  }).join('');
}

// ── Filter Orders ─────────────────────────────────────────────────
window.filterOrders = () => {
  const search = (document.getElementById('orderSearch')?.value || '').toLowerCase();
  const status = document.getElementById('statusFilter')?.value || '';

  filtered = allOrders.filter(o => {
    const matchSearch = !search ||
      o.customer?.name?.toLowerCase().includes(search) ||
      o.customer?.email?.toLowerCase().includes(search) ||
      o.id.toLowerCase().includes(search);
    const matchStatus = !status || o.status === status;
    return matchSearch && matchStatus;
  });
  renderTable();
};

// ── Order Detail Modal ────────────────────────────────────────────
window.openOrderDetail = (id) => {
  currentOrderId = id;
  const order  = allOrders.find(o => o.id === id);
  const modal  = document.getElementById('orderModal');
  const body   = document.getElementById('orderModalBody');
  const selEl  = document.getElementById('statusUpdateSelect');

  if (!order || !modal || !body) return;

  if (selEl) selEl.value = order.status || 'Pending';

  const dateStr = order.createdAt?.toDate
    ? order.createdAt.toDate().toLocaleString('en-US', { year:'numeric', month:'short', day:'numeric', hour:'2-digit', minute:'2-digit' })
    : '—';

  const items = order.items || [];

  body.innerHTML = `
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:1.5rem;margin-bottom:1.5rem">
      <!-- Customer -->
      <div style="background:var(--light);border-radius:var(--radius);padding:1.1rem">
        <div style="font-size:.75rem;font-weight:700;text-transform:uppercase;letter-spacing:.06em;color:var(--gray);margin-bottom:.75rem">
          <i class="fas fa-user"></i> Customer
        </div>
        <div style="font-weight:700;margin-bottom:.3rem">${escHtml(order.customer?.name || 'Guest')}</div>
        <div style="font-size:.85rem;color:var(--gray)">${escHtml(order.customer?.email || '—')}</div>
        <div style="font-size:.85rem;color:var(--gray)">${escHtml(order.customer?.phone || '—')}</div>
      </div>

      <!-- Shipping -->
      <div style="background:var(--light);border-radius:var(--radius);padding:1.1rem">
        <div style="font-size:.75rem;font-weight:700;text-transform:uppercase;letter-spacing:.06em;color:var(--gray);margin-bottom:.75rem">
          <i class="fas fa-map-marker-alt"></i> Shipping Address
        </div>
        <div style="font-size:.88rem;line-height:1.7;color:var(--dark2)">
          ${escHtml(order.customer?.address || '—')}<br>
          ${escHtml([order.customer?.city, order.customer?.zip].filter(Boolean).join(', ') || '')}<br>
          ${escHtml(order.customer?.country || '')}
        </div>
      </div>
    </div>

    <!-- Order Meta -->
    <div style="display:flex;gap:1rem;flex-wrap:wrap;margin-bottom:1.25rem">
      <div style="background:#eff6ff;border-radius:var(--radius);padding:.75rem 1.1rem;flex:1;min-width:120px">
        <div style="font-size:.72rem;font-weight:700;text-transform:uppercase;letter-spacing:.06em;color:var(--primary);margin-bottom:.25rem">Order ID</div>
        <div style="font-weight:700">#SW-${order.id.slice(-6).toUpperCase()}</div>
      </div>
      <div style="background:#f0fdf4;border-radius:var(--radius);padding:.75rem 1.1rem;flex:1;min-width:120px">
        <div style="font-size:.72rem;font-weight:700;text-transform:uppercase;letter-spacing:.06em;color:#15803d;margin-bottom:.25rem">Date</div>
        <div style="font-weight:600;font-size:.88rem">${dateStr}</div>
      </div>
      <div style="background:#fff7ed;border-radius:var(--radius);padding:.75rem 1.1rem;flex:1;min-width:120px">
        <div style="font-size:.72rem;font-weight:700;text-transform:uppercase;letter-spacing:.06em;color:var(--accent);margin-bottom:.25rem">Status</div>
        <span class="status-badge status-${(order.status || 'Pending').toLowerCase()}">${order.status || 'Pending'}</span>
      </div>
    </div>

    <!-- Items -->
    <div style="border:1px solid #e2e8f0;border-radius:var(--radius);overflow:hidden;margin-bottom:1rem">
      <div style="background:#f8fafc;padding:.75rem 1rem;font-size:.78rem;font-weight:700;text-transform:uppercase;letter-spacing:.06em;color:var(--gray)">
        Order Items (${items.length})
      </div>
      ${items.map(item => `
        <div style="display:flex;justify-content:space-between;align-items:center;padding:.75rem 1rem;border-top:1px solid #f1f5f9;font-size:.88rem">
          <div>
            <div style="font-weight:600">${escHtml(item.title || '—')}</div>
            <div style="color:var(--gray);font-size:.8rem">×${item.quantity} @ $${Number(item.price).toFixed(2)}</div>
          </div>
          <div style="font-weight:700;color:var(--primary)">$${Number(item.subtotal || (item.price * item.quantity)).toFixed(2)}</div>
        </div>`).join('')}
    </div>

    <!-- Totals -->
    <div style="text-align:right;font-size:.9rem;line-height:2">
      <div style="color:var(--gray)">Subtotal: <strong>$${Number(order.subtotal || 0).toFixed(2)}</strong></div>
      <div style="color:var(--gray)">Shipping: <strong>${order.shipping === 0 ? 'Free' : '$' + Number(order.shipping || 0).toFixed(2)}</strong></div>
      <div style="color:var(--gray)">Tax: <strong>$${Number(order.tax || 0).toFixed(2)}</strong></div>
      <div style="font-size:1.1rem;font-weight:800;color:var(--dark)">Total: <span style="color:var(--primary)">$${Number(order.total || 0).toFixed(2)}</span></div>
    </div>`;

  modal.classList.add('open');
};

window.closeOrderModal = () => {
  document.getElementById('orderModal')?.classList.remove('open');
  currentOrderId = null;
};

// ── Update Status ─────────────────────────────────────────────────
window.updateStatus = async () => {
  if (!currentOrderId) return;
  const status = document.getElementById('statusUpdateSelect')?.value;
  const btn    = document.getElementById('updateStatusBtn');
  const orig   = btn.innerHTML;

  btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i>';
  btn.disabled  = true;

  try {
    await updateOrderStatus(currentOrderId, status);

    // Update local state
    const order = allOrders.find(o => o.id === currentOrderId);
    if (order) order.status = status;
    filtered = [...allOrders];

    showPageAlert(`Order status updated to "${status}"`, 'success');
    closeOrderModal();
    renderTable();
    updateOrderStats();
  } catch (err) {
    showPageAlert('Failed to update status.', 'danger');
    console.error(err);
  } finally {
    btn.innerHTML = orig;
    btn.disabled  = false;
  }
};

// ── Alerts ────────────────────────────────────────────────────────
function showPageAlert(msg, type) {
  const el = document.getElementById('pageAlert');
  if (!el) return;
  el.className  = `alert alert-${type}`;
  el.innerHTML  = `<i class="fas fa-${type === 'success' ? 'check-circle' : 'exclamation-circle'}"></i> ${msg}`;
  el.classList.remove('hidden');
  setTimeout(() => el.classList.add('hidden'), 4000);
}

// ── Sidebar & Logout ──────────────────────────────────────────────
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
  return String(str || '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}
