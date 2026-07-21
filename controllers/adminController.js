const Trip = require('../models/Trip');
const Reservation = require('../models/Reservation');
const User = require('../models/User');

function parseImages(rawImages) {
  if (!Array.isArray(rawImages)) return [];
  if (rawImages.length > 4) {
    const error = new Error('Vous pouvez importer au maximum 4 photos.');
    error.status = 400;
    throw error;
  }

  return rawImages.map((image) => {
    const match = String(image.data || '').match(/^data:(image\/(?:jpeg|png|webp));base64,(.+)$/);
    if (!match) {
      const error = new Error('Format de photo invalide. Utilisez JPG, PNG ou WEBP.');
      error.status = 400;
      throw error;
    }

    const buffer = Buffer.from(match[2], 'base64');
    if (buffer.length > 2 * 1024 * 1024) {
      const error = new Error('Chaque photo doit peser au maximum 2 Mo.');
      error.status = 400;
      throw error;
    }

    return {
      fileName: String(image.name || 'destination').slice(0, 255),
      mimeType: match[1],
      buffer,
    };
  });
}

function parseTripData(body) {
  const title = String(body.title || '').trim();
  const destination = String(body.destination || '').trim();
  const description = String(body.description || '').trim();
  const departureDate = String(body.departureDate || '');
  const returnDate = String(body.returnDate || '');
  const price = Number(body.price);
  const capacity = Number(body.capacity);

  if (!title || !destination || description.length < 10) {
    const error = new Error('Le titre, la destination et une description détaillée sont obligatoires.');
    error.status = 400;
    throw error;
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(departureDate) || !/^\d{4}-\d{2}-\d{2}$/.test(returnDate)) {
    const error = new Error('Dates invalides.');
    error.status = 400;
    throw error;
  }
  if (returnDate < departureDate) {
    const error = new Error('La date de retour doit être postérieure au départ.');
    error.status = 400;
    throw error;
  }
  if (!Number.isFinite(price) || price < 0 || !Number.isInteger(capacity) || capacity < 1 || capacity > 120) {
    const error = new Error('Prix ou capacité invalide.');
    error.status = 400;
    throw error;
  }

  return { title, destination, description, departureDate, returnDate, price, capacity };
}

function parseKeptImageIds(rawIds) {
  if (rawIds === undefined) return null;
  if (!Array.isArray(rawIds)) {
    const error = new Error('La liste des photos conservées est invalide.');
    error.status = 400;
    throw error;
  }

  const ids = rawIds.map(Number);
  if (ids.some((id) => !Number.isInteger(id) || id < 1) || new Set(ids).size !== ids.length) {
    const error = new Error('La liste des photos conservées est invalide.');
    error.status = 400;
    throw error;
  }
  return ids;
}

exports.stats = async (req, res, next) => {
  try {
    res.json({ stats: await Reservation.stats() });
  } catch (error) {
    next(error);
  }
};

exports.listTrips = async (req, res, next) => {
  try {
    res.json({ trips: await Trip.listAll() });
  } catch (error) {
    next(error);
  }
};

exports.getTrip = async (req, res, next) => {
  try {
    const trip = await Trip.findById(req.params.id);
    if (!trip) return res.status(404).json({ message: 'Voyage introuvable.' });
    res.json({ trip });
  } catch (error) {
    next(error);
  }
};

exports.createTrip = async (req, res, next) => {
  try {
    const tripData = parseTripData(req.body);
    const images = parseImages(req.body.images);

    const trip = await Trip.create(tripData, images, req.session.user.id);
    res.status(201).json({ message: 'Voyage créé avec succès.', trip });
  } catch (error) {
    next(error);
  }
};

exports.updateTrip = async (req, res, next) => {
  try {
    const tripData = parseTripData(req.body);
    const images = parseImages(req.body.images);
    const keptImageIds = parseKeptImageIds(req.body.keepImageIds);

    const trip = await Trip.update(req.params.id, tripData, images, keptImageIds);
    if (!trip) return res.status(404).json({ message: 'Voyage introuvable.' });

    res.json({ message: 'Voyage modifié avec succès.', trip });
  } catch (error) {
    next(error);
  }
};

exports.deactivateTrip = async (req, res, next) => {
  try {
    const trip = await Trip.deactivate(req.params.id);
    if (!trip) return res.status(404).json({ message: 'Voyage introuvable.' });
    res.json({ message: 'Voyage désactivé.' });
  } catch (error) {
    next(error);
  }
};

exports.listReservations = async (req, res, next) => {
  try {
    const allowed = ['pending', 'confirmed', 'rejected', 'cancelled'];
    const status = allowed.includes(req.query.status) ? req.query.status : null;
    res.json({ reservations: await Reservation.listForAdmin(status) });
  } catch (error) {
    next(error);
  }
};

exports.updateReservation = async (req, res, next) => {
  try {
    const status = String(req.body.status || '');
    const adminNote = String(req.body.adminNote || '').trim().slice(0, 500) || null;
    if (!['confirmed', 'rejected'].includes(status)) {
      return res.status(400).json({ message: 'Statut invalide.' });
    }

    const reservation = await Reservation.updateStatus(req.params.id, status, adminNote);
    if (!reservation) {
      return res.status(404).json({ message: 'Réservation introuvable ou déjà traitée.' });
    }
    res.json({
      message: status === 'confirmed' ? 'Réservation confirmée.' : 'Réservation rejetée.',
      reservation,
    });
  } catch (error) {
    next(error);
  }
};

exports.listUsers = async (req, res, next) => {
  try {
    res.json({ users: await User.listAll() });
  } catch (error) {
    next(error);
  }
};
