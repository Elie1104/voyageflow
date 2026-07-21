const Trip = require('../models/Trip');
const Reservation = require('../models/Reservation');

exports.listTrips = async (req, res, next) => {
  try {
    res.json({ trips: await Trip.listActive() });
  } catch (error) {
    next(error);
  }
};

exports.getTrip = async (req, res, next) => {
  try {
    const trip = await Trip.findById(req.params.id);
    if (!trip || trip.status !== 'active') {
      return res.status(404).json({ message: 'Voyage introuvable.' });
    }
    res.json({ trip });
  } catch (error) {
    next(error);
  }
};

exports.getSeats = async (req, res, next) => {
  try {
    const trip = await Trip.findById(req.params.id);
    if (!trip || trip.status !== 'active') {
      return res.status(404).json({ message: 'Voyage introuvable.' });
    }
    const occupied = await Reservation.occupiedSeats(req.params.id);
    res.json({ capacity: trip.capacity, occupied });
  } catch (error) {
    next(error);
  }
};

exports.getImage = async (req, res, next) => {
  try {
    const image = await Trip.getImage(req.params.imageId);
    if (!image) return res.status(404).end();
    res.setHeader('Content-Type', image.mime_type);
    res.setHeader('Cache-Control', 'public, max-age=86400');
    res.setHeader('Content-Disposition', `inline; filename="${encodeURIComponent(image.file_name)}"`);
    res.send(image.image_data);
  } catch (error) {
    next(error);
  }
};
