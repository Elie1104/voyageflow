const express = require('express');
const controller = require('../controllers/userController');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();
router.use(requireAuth);
router.get('/reservations', controller.listReservations);
router.post('/reservations', controller.createReservation);
router.delete('/reservations/:id', controller.cancelReservation);

module.exports = router;
