const { api, money, date, escapeHtml, statusBadge, toast, requireUser } = VoyageFlow;
let selectedPhotos = [];
let existingPhotos = [];
let editingTripId = null;

function renderStats(stats) {
  const items = [
    ['bi-people', 'Voyageurs', stats.users],
    ['bi-map', 'Voyages actifs', stats.active_trips],
    ['bi-hourglass-split', 'En attente', stats.pending],
    ['bi-check2-circle', 'Confirmées', stats.confirmed],
    ['bi-cash-stack', 'Montant confirmé', money(stats.revenue)],
  ];
  document.querySelector('#stats').innerHTML = items.map(([icon, label, value]) => `
    <div class="col-sm-6 col-xl"><div class="card-soft stat-card h-100"><div class="stat-icon mb-3"><i class="bi ${icon}"></i></div><div class="text-secondary">${label}</div><div class="stat-value ${String(value).length > 10 ? 'fs-5 mt-2' : ''}">${value}</div></div></div>`).join('');
}

function renderReservations(reservations) {
  const tbody = document.querySelector('#reservationTable');
  const empty = document.querySelector('#reservationEmpty');
  if (!reservations.length) {
    tbody.innerHTML = '';
    empty.innerHTML = `<div class="empty-state"><i class="bi bi-inbox"></i><h4>Aucune demande</h4><p class="mb-0">Aucune réservation ne correspond au filtre choisi.</p></div>`;
    return;
  }
  empty.innerHTML = '';
  tbody.innerHTML = reservations.map((item) => `
    <tr><td><strong>${escapeHtml(item.user_name)}</strong><div class="small text-secondary">${escapeHtml(item.user_email)}</div></td>
    <td><strong>${escapeHtml(item.title)}</strong><div class="small text-secondary"><i class="bi bi-geo-alt me-1"></i>${escapeHtml(item.destination)} · ${date(item.departure_date)}</div></td>
    <td><span class="badge text-bg-light border">${item.seat_number}</span></td><td>${money(item.price)}</td><td>${statusBadge(item.status)}</td>
    <td class="text-end">${item.status === 'pending' ? `<div class="btn-group"><button class="btn btn-sm btn-success decision" data-id="${item.id}" data-status="confirmed" title="Confirmer"><i class="bi bi-check-lg"></i></button><button class="btn btn-sm btn-outline-danger decision" data-id="${item.id}" data-status="rejected" title="Refuser"><i class="bi bi-x-lg"></i></button></div>` : ''}</td></tr>`).join('');
  document.querySelectorAll('.decision').forEach((button) => button.addEventListener('click', () => decideReservation(button.dataset.id, button.dataset.status)));
}

function renderTrips(trips) {
  const tbody = document.querySelector('#tripTable');
  const empty = document.querySelector('#tripEmpty');
  if (!trips.length) {
    tbody.innerHTML = '';
    empty.innerHTML = `<div class="empty-state"><i class="bi bi-map"></i><h4>Aucun voyage créé</h4></div>`;
    return;
  }
  empty.innerHTML = '';
  tbody.innerHTML = trips.map((trip) => `
    <tr><td><strong>${escapeHtml(trip.title)}</strong><div class="small text-secondary"><i class="bi bi-geo-alt me-1"></i>${escapeHtml(trip.destination)}</div></td>
    <td>${date(trip.departure_date)}<div class="small text-secondary">au ${date(trip.return_date)}</div></td><td>${money(trip.price)}</td><td>${trip.available_seats}/${trip.capacity}</td>
    <td><span class="badge ${trip.status === 'active' ? 'text-bg-success' : 'text-bg-secondary'}">${trip.status === 'active' ? 'Actif' : 'Désactivé'}</span></td>
    <td class="text-end"><div class="btn-group">
      <button class="btn btn-sm btn-outline-primary edit-trip" data-id="${trip.id}" title="Modifier le voyage"><i class="bi bi-pencil-square"></i></button>
      ${trip.status === 'active' ? `<button class="btn btn-sm btn-outline-danger deactivate-trip" data-id="${trip.id}" title="Désactiver"><i class="bi bi-slash-circle"></i></button>` : ''}
    </div></td></tr>`).join('');
  document.querySelectorAll('.edit-trip').forEach((button) => button.addEventListener('click', () => startEditingTrip(button.dataset.id)));
  document.querySelectorAll('.deactivate-trip').forEach((button) => button.addEventListener('click', () => deactivateTrip(button.dataset.id)));
}

function renderUsers(users) {
  document.querySelector('#userTable').innerHTML = users.map((user) => `
    <tr><td><strong>${escapeHtml(user.name)}</strong></td><td>${escapeHtml(user.email)}</td><td><span class="badge ${user.role === 'admin' ? 'text-bg-primary' : 'text-bg-light border text-dark'}">${user.role}</span></td><td>${user.reservation_count}</td><td>${date(String(user.created_at).slice(0, 10))}</td></tr>`).join('');
}

function renderPhotoPreview() {
  const target = document.querySelector('#photoPreview');
  const current = existingPhotos.map((photo) => `
    <div class="photo-preview-item">
      <img src="/api/images/${photo.id}" alt="${escapeHtml(photo.file_name || 'Photo existante')}">
      <span class="photo-preview-badge">Actuelle</span>
      <button class="photo-remove-button remove-existing-photo" type="button" data-id="${photo.id}" title="Retirer cette photo" aria-label="Retirer cette photo"><i class="bi bi-x-lg"></i></button>
    </div>`);
  const added = selectedPhotos.map((photo, index) => `
    <div class="photo-preview-item">
      <img src="${photo.data}" alt="Aperçu de ${escapeHtml(photo.name)}">
      <span class="photo-preview-badge">Nouvelle</span>
      <button class="photo-remove-button remove-new-photo" type="button" data-index="${index}" title="Retirer cette photo" aria-label="Retirer cette photo"><i class="bi bi-x-lg"></i></button>
    </div>`);

  target.innerHTML = [...current, ...added].join('');
  document.querySelectorAll('.remove-existing-photo').forEach((button) => {
    button.addEventListener('click', () => {
      existingPhotos = existingPhotos.filter((photo) => String(photo.id) !== String(button.dataset.id));
      renderPhotoPreview();
    });
  });
  document.querySelectorAll('.remove-new-photo').forEach((button) => {
    button.addEventListener('click', () => {
      selectedPhotos.splice(Number(button.dataset.index), 1);
      renderPhotoPreview();
    });
  });
}

async function loadStats() {
  const result = await api('/api/admin/stats');
  renderStats(result.stats);
}

async function loadReservations() {
  const filter = document.querySelector('#reservationFilter').value;
  const result = await api(`/api/admin/reservations${filter ? `?status=${encodeURIComponent(filter)}` : ''}`);
  renderReservations(result.reservations);
}

async function loadTrips() {
  const result = await api('/api/admin/trips');
  renderTrips(result.trips);
}

async function loadUsers() {
  const result = await api('/api/admin/users');
  renderUsers(result.users);
}

async function refreshAll() {
  await Promise.all([loadStats(), loadReservations(), loadTrips(), loadUsers()]);
}

async function decideReservation(id, status) {
  const verb = status === 'confirmed' ? 'confirmer' : 'refuser';
  if (!confirm(`Voulez-vous ${verb} cette réservation ?`)) return;
  try {
    const result = await api(`/api/admin/reservations/${id}`, { method: 'PATCH', body: JSON.stringify({ status }) });
    toast(result.message, status === 'confirmed' ? 'success' : 'warning');
    await Promise.all([loadStats(), loadReservations(), loadTrips()]);
  } catch (error) {
    toast(error.message, 'danger');
  }
}

async function deactivateTrip(id) {
  if (!confirm('Désactiver ce voyage ? Il ne sera plus réservable.')) return;
  try {
    const result = await api(`/api/admin/trips/${id}`, { method: 'DELETE' });
    toast(result.message);
    await Promise.all([loadStats(), loadTrips(), loadReservations()]);
  } catch (error) {
    toast(error.message, 'danger');
  }
}

function readFile(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve({ name: file.name, data: reader.result });
    reader.onerror = () => reject(new Error(`Lecture impossible : ${file.name}`));
    reader.readAsDataURL(file);
  });
}

async function selectPhotos(event) {
  const files = [...event.target.files];
  event.target.value = '';
  if (!files.length) return;

  const availableSlots = 4 - existingPhotos.length - selectedPhotos.length;
  if (files.length > availableSlots) {
    toast(`Vous pouvez encore ajouter ${availableSlots} photo(s) au maximum.`, 'warning');
    return;
  }
  if (files.some((file) => !['image/jpeg', 'image/png', 'image/webp'].includes(file.type))) {
    toast('Utilisez uniquement des photos JPG, PNG ou WEBP.', 'warning');
    return;
  }
  if (files.some((file) => file.size > 2 * 1024 * 1024)) {
    toast('Chaque photo doit peser au maximum 2 Mo.', 'warning');
    return;
  }

  try {
    const photos = await Promise.all(files.map(readFile));
    selectedPhotos.push(...photos);
    renderPhotoPreview();
  } catch (error) {
    toast(error.message, 'danger');
  }
}

function setMinimumDates() {
  const today = new Date();
  const local = new Date(today.getTime() - today.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  const departureInput = document.querySelector('[name="departureDate"]');
  const returnInput = document.querySelector('[name="returnDate"]');
  departureInput.min = local;
  returnInput.min = departureInput.value || local;
}

function synchronizeReturnDate() {
  const departureInput = document.querySelector('[name="departureDate"]');
  const returnInput = document.querySelector('[name="returnDate"]');
  returnInput.min = departureInput.value || departureInput.min;
  if (departureInput.value && returnInput.value && returnInput.value < departureInput.value) {
    returnInput.value = departureInput.value;
  }
}

function resetTripForm() {
  const form = document.querySelector('#tripForm');
  editingTripId = null;
  existingPhotos = [];
  selectedPhotos = [];
  form.reset();
  document.querySelector('#tripFormEyebrow').textContent = 'Catalogue';
  document.querySelector('#tripFormTitle').textContent = 'Créer un voyage';
  document.querySelector('#tripSubmitButton').innerHTML = '<i class="bi bi-cloud-arrow-up me-2"></i>Publier le voyage';
  document.querySelector('#cancelEditButton').classList.add('d-none');
  setMinimumDates();
  renderPhotoPreview();
}

async function startEditingTrip(id) {
  try {
    const result = await api(`/api/admin/trips/${id}`);
    const trip = result.trip;
    const form = document.querySelector('#tripForm');

    editingTripId = trip.id;
    existingPhotos = Array.isArray(trip.images) ? trip.images : [];
    selectedPhotos = [];
    form.elements.title.value = trip.title;
    form.elements.destination.value = trip.destination;
    form.elements.departureDate.value = String(trip.departure_date).slice(0, 10);
    form.elements.returnDate.value = String(trip.return_date).slice(0, 10);
    form.elements.price.value = Number(trip.price);
    form.elements.capacity.value = trip.capacity;
    form.elements.description.value = trip.description;

    form.elements.departureDate.min = '';
    form.elements.returnDate.min = form.elements.departureDate.value;
    document.querySelector('#tripFormEyebrow').textContent = 'Modification';
    document.querySelector('#tripFormTitle').textContent = `Modifier : ${trip.title}`;
    document.querySelector('#tripSubmitButton').innerHTML = '<i class="bi bi-check2-circle me-2"></i>Enregistrer les modifications';
    document.querySelector('#cancelEditButton').classList.remove('d-none');
    renderPhotoPreview();
    document.querySelector('#createTrip').scrollIntoView({ behavior: 'smooth', block: 'start' });
  } catch (error) {
    toast(error.message, 'danger');
  }
}

async function saveTrip(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const button = form.querySelector('button[type="submit"]');
  const original = button.innerHTML;
  const currentTripId = editingTripId;
  button.disabled = true;
  button.innerHTML = `<span class="spinner-border spinner-border-sm me-2"></span>${currentTripId ? 'Enregistrement' : 'Publication'}`;

  try {
    const values = Object.fromEntries(new FormData(form).entries());
    const payload = {
      ...values,
      price: Number(values.price),
      capacity: Number(values.capacity),
      images: selectedPhotos,
    };
    if (currentTripId) payload.keepImageIds = existingPhotos.map((photo) => photo.id);

    const result = await api(currentTripId ? `/api/admin/trips/${currentTripId}` : '/api/admin/trips', {
      method: currentTripId ? 'PATCH' : 'POST',
      body: JSON.stringify(payload),
    });
    toast(result.message);
    resetTripForm();
    await Promise.all([loadStats(), loadTrips(), loadReservations()]);
    location.hash = '#trips';
  } catch (error) {
    toast(error.message, 'danger');
  } finally {
    button.disabled = false;
    if (editingTripId === currentTripId && currentTripId) {
      button.innerHTML = original;
    } else if (!editingTripId) {
      button.innerHTML = '<i class="bi bi-cloud-arrow-up me-2"></i>Publier le voyage';
    }
  }
}

document.addEventListener('DOMContentLoaded', async () => {
  const user = await requireUser('admin');
  if (!user) return;
  document.querySelector('#adminName').textContent = user.name;
  setMinimumDates();
  document.querySelector('#photoInput').addEventListener('change', selectPhotos);
  document.querySelector('#tripForm').addEventListener('submit', saveTrip);
  document.querySelector('[name="departureDate"]').addEventListener('change', synchronizeReturnDate);
  document.querySelector('#cancelEditButton').addEventListener('click', resetTripForm);
  document.querySelector('#reservationFilter').addEventListener('change', loadReservations);
  document.querySelector('#logoutButton').addEventListener('click', async () => {
    await api('/api/auth/logout', { method: 'POST' });
    location.href = '/';
  });
  try {
    await refreshAll();
  } catch (error) {
    toast(error.message, 'danger');
  }
});
