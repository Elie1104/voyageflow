const Trip = require('../models/Trip');
const Reservation = require('../models/Reservation');

exports.listReservations = async (req, res, next) => {
  try {
    res.json({ reservations: await Reservation.listByUser(req.session.user.id) });
  } catch (error) {
    next(error);
  }
};

exports.createReservation = async (req, res, next) => {
  try {
    const tripId = Number(req.body.tripId);
    const seatNumber = Number(req.body.seatNumber);
    const trip = await Trip.findById(tripId);

    if (!trip || trip.status !== 'active') {
      return res.status(404).json({ message: 'Voyage introuvable ou indisponible.' });
    }
    if (!Number.isInteger(seatNumber) || seatNumber < 1 || seatNumber > trip.capacity) {
      return res.status(400).json({ message: 'Numéro de siège invalide.' });
    }
    if (new Date(`${trip.departure_date}T23:59:59`) < new Date()) {
      return res.status(400).json({ message: 'Ce voyage est déjà parti.' });
    }

    const reservation = await Reservation.create({
      userId: req.session.user.id,
      tripId,
      seatNumber,
    });

    return res.status(201).json({
      message: 'Votre demande a été envoyée. Elle doit maintenant être validée par l’administrateur.',
      reservation,
    });
  } catch (error) {
    if (error.code === '23505') {
      return res.status(409).json({
        message: 'Ce siège vient d’être réservé, ou vous avez déjà une demande active pour ce voyage.',
      });
    }
    next(error);
  }
};

exports.cancelReservation = async (req, res, next) => {
  try {
    const reservation = await Reservation.cancelByUser(req.params.id, req.session.user.id);
    if (!reservation) {
      return res.status(404).json({ message: 'Seule une réservation en attente peut être annulée.' });
    }
    res.json({ message: 'Réservation annulée.' });
  } catch (error) {
    next(error);
  }
};
