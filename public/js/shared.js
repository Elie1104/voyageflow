window.VoyageFlow = (() => {
  async function api(url, options = {}) {
    const response = await fetch(url, {
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
      ...options,
    });

    const contentType = response.headers.get('content-type') || '';
    const data = contentType.includes('application/json') ? await response.json() : null;
    if (!response.ok) throw new Error(data?.message || 'Une erreur est survenue.');
    return data;
  }

  function money(value) {
    return new Intl.NumberFormat('fr-FR', {
      style: 'currency',
      currency: 'MGA',
      maximumFractionDigits: 0,
    }).format(Number(value || 0));
  }

  function date(value) {
    if (!value) return '-';
    return new Intl.DateTimeFormat('fr-FR', { dateStyle: 'medium' }).format(new Date(`${String(value).slice(0, 10)}T12:00:00`));
  }

  function escapeHtml(value) {
    return String(value ?? '')
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;')
      .replaceAll('"', '&quot;')
      .replaceAll("'", '&#039;');
  }

  function toast(message, type = 'success') {
    let container = document.querySelector('.toast-container');
    if (!container) {
      container = document.createElement('div');
      container.className = 'toast-container position-fixed top-0 end-0 p-3';
      document.body.appendChild(container);
    }
    const element = document.createElement('div');
    element.className = `toast align-items-center text-bg-${type} border-0`;
    element.setAttribute('role', 'alert');
    element.innerHTML = `<div class="d-flex"><div class="toast-body">${escapeHtml(message)}</div><button type="button" class="btn-close btn-close-white me-2 m-auto" data-bs-dismiss="toast"></button></div>`;
    container.appendChild(element);
    const instance = bootstrap.Toast.getOrCreateInstance(element, { delay: 4200 });
    element.addEventListener('hidden.bs.toast', () => element.remove());
    instance.show();
  }

  function tripImage(trip, className = 'trip-image') {
    if (trip.cover_image_id) {
      return `<img class="${className}" src="/api/images/${trip.cover_image_id}" alt="${escapeHtml(trip.destination)}">`;
    }
    return `<div class="trip-image-placeholder"><i class="bi bi-image"></i></div>`;
  }

  function statusBadge(status) {
    const labels = {
      pending: 'En attente',
      confirmed: 'Confirmée',
      rejected: 'Rejetée',
      cancelled: 'Annulée',
    };
    return `<span class="badge-status status-${escapeHtml(status)}">${labels[status] || escapeHtml(status)}</span>`;
  }

  async function renderNav() {
    const target = document.querySelector('#nav-actions');
    if (!target) return null;
    const { user } = await api('/api/auth/me');
    if (!user) {
      target.innerHTML = `
        <a class="btn btn-outline-primary me-2" href="/login"><i class="bi bi-box-arrow-in-right me-1"></i>Connexion</a>
        <a class="btn btn-vf" href="/register"><i class="bi bi-person-plus me-1"></i>Inscription</a>`;
      return null;
    }

    const destination = user.role === 'admin' ? '/admin' : '/dashboard';
    target.innerHTML = `
      <a class="btn btn-outline-primary me-2" href="${destination}"><i class="bi bi-grid me-1"></i>Tableau de bord</a>
      <button class="btn btn-light border" id="logoutButton"><i class="bi bi-box-arrow-right me-1"></i>Déconnexion</button>`;
    document.querySelector('#logoutButton').addEventListener('click', async () => {
      await api('/api/auth/logout', { method: 'POST' });
      location.href = '/';
    });
    return user;
  }

  async function requireUser(role = null) {
    const { user } = await api('/api/auth/me');
    if (!user) {
      location.href = '/login';
      return null;
    }
    if (role && user.role !== role) {
      location.href = user.role === 'admin' ? '/admin' : '/dashboard';
      return null;
    }
    return user;
  }

  return { api, money, date, escapeHtml, toast, tripImage, statusBadge, renderNav, requireUser };
})();
