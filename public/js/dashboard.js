const { api, money, date, escapeHtml, tripImage, statusBadge, toast, requireUser } = VoyageFlow;
let currentTrip = null;
let selectedSeat = null;
let seatModal;
let reservations = [];

function renderSummary() {
  const counts = {
    pending: reservations.filter((item) => item.status === 'pending').length,
    confirmed: reservations.filter((item) => item.status === 'confirmed').length,
    total: reservations.length,
  };
  document.querySelector('#summary').innerHTML = `
    <div class="col-md-4"><div class="card-soft stat-card d-flex align-items-center gap-3"><div class="stat-icon"><i class="bi bi-ticket-perforated"></i></div><div><div class="text-secondary">Total</div><div class="stat-value">${counts.total}</div></div></div></div>
    <div class="col-md-4"><div class="card-soft stat-card d-flex align-items-center gap-3"><div class="stat-icon"><i class="bi bi-hourglass-split"></i></div><div><div class="text-secondary">En attente</div><div class="stat-value">${counts.pending}</div></div></div></div>
    <div class="col-md-4"><div class="card-soft stat-card d-flex align-items-center gap-3"><div class="stat-icon"><i class="bi bi-check2-circle"></i></div><div><div class="text-secondary">Confirmées</div><div class="stat-value">${counts.confirmed}</div></div></div></div>`;
}

function renderTrips(trips) {
  const target = document.querySelector('#tripList');
  if (!trips.length) {
    target.innerHTML = `<div class="col-12"><div class="card-soft empty-state"><i class="bi bi-map"></i><h4>Aucun voyage disponible</h4><p class="mb-0">Revenez après la publication d’une destination.</p></div></div>`;
    return;
  }
  target.innerHTML = trips.map((trip) => `
    <div class="col-md-6 col-xl-4"><article class="card-soft trip-card">${tripImage(trip)}<div class="p-4">
      <span class="badge text-bg-light text-primary mb-2"><i class="bi bi-geo-alt me-1"></i>${escapeHtml(trip.destination)}</span>
      <h3 class="h5 fw-bold">${escapeHtml(trip.title)}</h3>
      <p class="text-secondary">${escapeHtml(trip.description).slice(0, 105)}${trip.description.length > 105 ? '…' : ''}</p>
      <div class="meta-row mb-3"><span><i class="bi bi-calendar-event me-1"></i>${date(trip.departure_date)}</span><span><i class="bi bi-people me-1"></i>${trip.available_seats}/${trip.capacity} libre(s)</span></div>
      <div class="d-flex justify-content-between align-items-center"><span class="price">${money(trip.price)}</span><button class="btn btn-vf reserve-trip" data-trip-id="${trip.id}" ${Number(trip.available_seats) === 0 ? 'disabled' : ''}><i class="bi bi-grid-3x3-gap me-1"></i>Choisir</button></div>
    </div></article></div>`).join('');

  document.querySelectorAll('.reserve-trip').forEach((button) => button.addEventListener('click', () => openSeats(button.dataset.tripId)));
}

function renderReservations() {
  const tbody = document.querySelector('#reservationTable');
  const empty = document.querySelector('#reservationEmpty');
  if (!reservations.length) {
    tbody.innerHTML = '';
    empty.innerHTML = `<div class="empty-state"><i class="bi bi-ticket"></i><h4>Aucune réservation</h4><p class="mb-0">Choisissez un voyage pour envoyer votre première demande.</p></div>`;
    return;
  }
  empty.innerHTML = '';
  tbody.innerHTML = reservations.map((item) => `
    <tr><td><strong>${escapeHtml(item.title)}</strong><div class="small text-secondary"><i class="bi bi-geo-alt me-1"></i>${escapeHtml(item.destination)}</div></td>
    <td>${date(item.departure_date)}<div class="small text-secondary">au ${date(item.return_date)}</div></td>
    <td><span class="badge text-bg-light border">${item.seat_number}</span></td><td>${money(item.price)}</td><td>${statusBadge(item.status)}</td>
    <td class="text-end">${item.status === 'pending' ? `<button class="btn btn-sm btn-outline-danger cancel-reservation" data-id="${item.id}" title="Annuler"><i class="bi bi-x-circle"></i></button>` : ''}</td></tr>`).join('');
  document.querySelectorAll('.cancel-reservation').forEach((button) => button.addEventListener('click', () => cancelReservation(button.dataset.id)));
}

async function loadData() {
  const [tripData, reservationData] = await Promise.all([api('/api/trips'), api('/api/user/reservations')]);
  reservations = reservationData.reservations;
  renderTrips(tripData.trips);
  renderReservations();
  renderSummary();
}

async function openSeats(tripId) {
  try {
    const [tripResult, seatResult] = await Promise.all([api(`/api/trips/${tripId}`), api(`/api/trips/${tripId}/seats`)]);
    currentTrip = tripResult.trip;
    selectedSeat = null;
    document.querySelector('#seatModalTitle').textContent = currentTrip.title;
    document.querySelector('#seatModalMeta').innerHTML = `<i class="bi bi-geo-alt me-1"></i>${escapeHtml(currentTrip.destination)} · ${date(currentTrip.departure_date)} · ${money(currentTrip.price)}`;

    const occupiedMap = new Map(seatResult.occupied.map((seat) => [Number(seat.seat_number), seat.status]));
    document.querySelector('#seatGrid').innerHTML = Array.from({ length: seatResult.capacity }, (_, index) => {
      const number = index + 1;
      const status = occupiedMap.get(number);
      return `<button class="seat ${status || ''}" data-seat="${number}" ${status ? 'disabled' : ''} title="Siège ${number}">${number}</button>`;
    }).join('');
    document.querySelectorAll('.seat:not(:disabled)').forEach((button) => button.addEventListener('click', () => {
      document.querySelectorAll('.seat.selected').forEach((seat) => seat.classList.remove('selected'));
      button.classList.add('selected');
      selectedSeat = Number(button.dataset.seat);
      document.querySelector('#reserveButton').disabled = false;
    }));
    document.querySelector('#reserveButton').disabled = true;
    seatModal.show();
  } catch (error) {
    toast(error.message, 'danger');
  }
}

async function reserve() {
  if (!currentTrip || !selectedSeat) return;
  const button = document.querySelector('#reserveButton');
  button.disabled = true;
  try {
    const result = await api('/api/user/reservations', {
      method: 'POST',
      body: JSON.stringify({ tripId: currentTrip.id, seatNumber: selectedSeat }),
    });
    toast(result.message);
    seatModal.hide();
    await loadData();
  } catch (error) {
    toast(error.message, 'danger');
    await openSeats(currentTrip.id);
  }
}

async function cancelReservation(id) {
  if (!confirm('Annuler cette demande de réservation ?')) return;
  try {
    const result = await api(`/api/user/reservations/${id}`, { method: 'DELETE' });
    toast(result.message);
    await loadData();
  } catch (error) {
    toast(error.message, 'danger');
  }
}

document.addEventListener('DOMContentLoaded', async () => {
  const user = await requireUser('user');
  if (!user) return;
  document.querySelector('#userName').textContent = user.name;
  document.querySelector('#welcomeName').textContent = user.name.split(' ')[0];
  seatModal = new bootstrap.Modal(document.querySelector('#seatModal'));
  document.querySelector('#reserveButton').addEventListener('click', reserve);
  document.querySelector('#logoutButton').addEventListener('click', async () => {
    await api('/api/auth/logout', { method: 'POST' });
    location.href = '/';
  });
  try { await loadData(); } catch (error) { toast(error.message, 'danger'); }
});
