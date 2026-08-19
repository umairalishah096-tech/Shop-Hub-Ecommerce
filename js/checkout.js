// Checkout Page JS – Web3Forms + Firestore Orders
import { getCart, clearCart, updateCartBadge, getCartSubtotals } from './cart.js';
import { createOrder } from './firestore.js';
import { onAuthChange } from './auth.js';

let currentUser = null;

document.addEventListener('DOMContentLoaded', () => {
  updateCartBadge();
  renderOrderSummary();

  onAuthChange((user) => {
    currentUser = user;
    if (user?.email) {
      const el = document.getElementById('email');
      if (el && !el.value) el.value = user.email;
    }
  });

  document.getElementById('checkoutForm')
    ?.addEventListener('submit', handleSubmit);
});

// ── Render Order Summary ──────────────────────────────────────────
function renderOrderSummary() {
  const cart   = getCartSubtotals();
  const listEl = document.getElementById('coItemsList');

  // If cart empty go back
  if (!cart.length) {
    window.location.href = 'cart.html';
    return;
  }

  if (listEl) {
    listEl.innerHTML = cart.map(item => `
      <div style="display:flex;align-items:center;gap:10px;padding:8px 0;border-bottom:1px solid var(--border)">
        <div style="width:42px;height:42px;border-radius:8px;background:var(--light);flex-shrink:0;
                    display:flex;align-items:center;justify-content:center;font-size:1.2rem;overflow:hidden">
          ${item.image
            ? `<img src="${item.image}" style="width:100%;height:100%;object-fit:contain;padding:3px"
                 onerror="this.parentElement.textContent='🛍️'">`
            : '🛍️'}
        </div>
        <div style="flex:1;min-width:0">
          <div style="font-size:.82rem;font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">
            ${item.title}
          </div>
          <div style="font-size:.74rem;color:var(--gray-lt)">×${item.quantity}</div>
        </div>
        <div style="font-weight:700;font-size:.85rem;flex-shrink:0">
          $${item.subtotal.toFixed(2)}
        </div>
      </div>`).join('');
  }

  updateTotals(cart);
}

function updateTotals(cart) {
  const subtotal = cart.reduce((s, i) => s + i.subtotal, 0);
  const shipping = subtotal > 50 ? 0 : 5.99;
  const tax      = subtotal * 0.08;
  const total    = subtotal + shipping + tax;

  setTxt('coSub',   fmt(subtotal));
  setTxt('coShip',  shipping === 0 ? 'Free' : fmt(shipping));
  setTxt('coTax',   fmt(tax));
  setTxt('coTotal', fmt(total));

  // Hidden fields for Web3Forms email
  setVal('orderItemsField',
    cart.map(i => `${i.title} x${i.quantity} = $${i.subtotal.toFixed(2)}`).join(' | '));
  setVal('orderTotalField', fmt(total));
}

// ── Place Order ───────────────────────────────────────────────────
async function handleSubmit(e) {
  e.preventDefault();
  if (!validateForm()) return;

  const btn  = document.getElementById('placeBtn');
  const orig = btn.innerHTML;
  btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Placing Order...';
  btn.disabled  = true;

  try {
    const cart     = getCartSubtotals();
    const subtotal = cart.reduce((s, i) => s + i.subtotal, 0);
    const shipping = subtotal > 50 ? 0 : 5.99;
    const tax      = subtotal * 0.08;
    const total    = subtotal + shipping + tax;

    const firstName = val('firstName');
    const lastName  = val('lastName');
    const email     = val('email');
    const phone     = val('phone');
    const address   = val('address');
    const city      = val('city');
    const zip       = val('zip');
    const country   = document.getElementById('country')?.value || '';
    const state     = val('state');

    // 1. Save to Firestore
    const orderId = await createOrder({
      userId:   currentUser?.uid || 'guest',
      customer: { name: `${firstName} ${lastName}`, email, phone, address, city, zip, country, state },
      items:    cart.map(({ id, title, price, quantity, subtotal }) =>
                  ({ id, title, price, quantity, subtotal })),
      subtotal, shipping, tax, total
    });

    // 2. Send notification email via Web3Forms
    await sendEmail({ firstName, lastName, email, phone, address, city, zip, country, orderId, total, cart });

    // 3. Clear cart & redirect
    clearCart();
    sessionStorage.setItem('lastOrder', JSON.stringify({
      id: orderId,
      customer: `${firstName} ${lastName}`,
      email, total, items: cart
    }));
    window.location.href = 'order-confirmation.html';

  } catch (err) {
    console.error('Order error:', err);
    btn.innerHTML = orig;
    btn.disabled  = false;
    alert('Something went wrong. Please try again.\n\n' + err.message);
  }
}

// ── Web3Forms Email ───────────────────────────────────────────────
async function sendEmail({ firstName, lastName, email, phone, address, city, zip, country, orderId, total, cart }) {
  try {
    const fd = new FormData();
    fd.append('access_key', '6a452d69-eda5-4331-a32d-aee8dad7c00d');
    fd.append('subject', `New Order #SH-${orderId.slice(-6).toUpperCase()} – ShopHub`);
    fd.append('name',    `${firstName} ${lastName}`);
    fd.append('email',   email);
    fd.append('message',
      `Order ID: SH-${orderId.slice(-6).toUpperCase()}\n` +
      `Customer: ${firstName} ${lastName}\n` +
      `Email: ${email} | Phone: ${phone}\n` +
      `Address: ${address}, ${city} ${zip}, ${country}\n\n` +
      `Items:\n${cart.map(i => `  ${i.title} x${i.quantity} = $${i.subtotal.toFixed(2)}`).join('\n')}\n\n` +
      `Total: $${total.toFixed(2)}`
    );
    await fetch('https://api.web3forms.com/submit', { method: 'POST', body: fd });
  } catch (err) {
    console.warn('Email send failed (non-blocking):', err);
  }
}

// ── Form Validation ───────────────────────────────────────────────
function validateForm() {
  const required = [
    { id: 'firstName', label: 'First name' },
    { id: 'lastName',  label: 'Last name'  },
    { id: 'email',     label: 'Email'      },
    { id: 'phone',     label: 'Phone'      },
    { id: 'address',   label: 'Address'    },
    { id: 'city',      label: 'City'       },
    { id: 'zip',       label: 'ZIP code'   },
    { id: 'country',   label: 'Country'    },
  ];
  let ok = true;
  required.forEach(({ id, label }) => {
    const el  = document.getElementById(id);
    const err = document.getElementById(`err-${id}`);
    if (!el) return;
    if (!el.value.trim()) {
      if (err) err.textContent = `${label} is required`;
      el.style.borderColor = 'var(--red)';
      ok = false;
    } else {
      if (err) err.textContent = '';
      el.style.borderColor = '';
    }
  });
  // Email format
  const emailEl = document.getElementById('email');
  if (emailEl?.value && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailEl.value)) {
    const err = document.getElementById('err-email');
    if (err) err.textContent = 'Enter a valid email';
    emailEl.style.borderColor = 'var(--red)';
    ok = false;
  }
  return ok;
}

// ── Helpers ───────────────────────────────────────────────────────
const fmt    = n   => '$' + Number(n).toFixed(2);
const val    = id  => document.getElementById(id)?.value?.trim() || '';
const setTxt = (id, t) => { const e = document.getElementById(id); if (e) e.textContent = t; };
const setVal = (id, v) => { const e = document.getElementById(id); if (e) e.value = v; };
