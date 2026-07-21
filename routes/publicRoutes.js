const express = require('express');
const controller = require('../controllers/publicController');

const router = express.Router();
router.get('/trips', controller.listTrips);
router.get('/trips/:id', controller.getTrip);
router.get('/trips/:id/seats', controller.getSeats);
router.get('/images/:imageId', controller.getImage);

module.exports = router;
