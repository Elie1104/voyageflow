const express = require('express');
const controller = require('../controllers/adminController');
const { requireAdmin } = require('../middleware/auth');

const router = express.Router();
router.use(requireAdmin);
router.get('/stats', controller.stats);
router.get('/trips', controller.listTrips);
router.get('/trips/:id', controller.getTrip);
router.post('/trips', controller.createTrip);
router.patch('/trips/:id', controller.updateTrip);
router.delete('/trips/:id', controller.deactivateTrip);
router.get('/reservations', controller.listReservations);
router.patch('/reservations/:id', controller.updateReservation);
router.get('/users', controller.listUsers);

module.exports = router;
