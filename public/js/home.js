const { api, money, date, escapeHtml, tripImage, renderNav } = VoyageFlow;
let trips = [];

function renderTrips(items) {
  const target = document.querySelector('#tripList');
  if (!items.length) {
    target.innerHTML = `<div class="col-12"><div class="card-soft empty-state"><i class="bi bi-map"></i><h4>Aucun voyage disponible</h4><p class="mb-0">L’administrateur n’a pas encore publié de destination.</p></div></div>`;
    return;
  }
  target.innerHTML = items.map((trip) => `
    <div class="col-md-6 col-xl-4">
      <article class="card-soft trip-card">
        ${tripImage(trip)}
        <div class="p-4">
          <div class="d-flex justify-content-between gap-3 align-items-start">
            <div><span class="badge text-bg-light text-primary mb-2"><i class="bi bi-geo-alt me-1"></i>${escapeHtml(trip.destination)}</span><h3 class="h5 fw-bold">${escapeHtml(trip.title)}</h3></div>
            <span class="badge ${Number(trip.available_seats) ? 'text-bg-success' : 'text-bg-secondary'}">${trip.available_seats} place(s)</span>
          </div>
          <p class="text-secondary">${escapeHtml(trip.description).slice(0, 125)}${trip.description.length > 125 ? '…' : ''}</p>
          <div class="meta-row mb-3"><span><i class="bi bi-calendar3 me-1"></i>${date(trip.departure_date)}</span><span><i class="bi bi-arrow-return-right me-1"></i>${date(trip.return_date)}</span></div>
          <div class="d-flex align-items-center justify-content-between"><span class="price">${money(trip.price)}</span><a class="btn btn-vf" href="/dashboard"><i class="bi bi-ticket-perforated me-1"></i>Réserver</a></div>
        </div>
      </article>
    </div>`).join('');
}

document.addEventListener('DOMContentLoaded', async () => {
  await renderNav();
  try {
    const result = await api('/api/trips');
    trips = result.trips;
    renderTrips(trips);
  } catch (error) {
    document.querySelector('#tripList').innerHTML = `<div class="alert alert-danger">${escapeHtml(error.message)}</div>`;
  }

  document.querySelector('#tripSearch').addEventListener('input', (event) => {
    const query = event.target.value.trim().toLowerCase();
    renderTrips(trips.filter((trip) => `${trip.title} ${trip.destination} ${trip.description}`.toLowerCase().includes(query)));
  });
});
