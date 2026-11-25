const router = require('express').Router();
const profileController = require('../controllers/profileController');
const { ensureAuthenticated } = require('../middleware/auth');

router.get('/', ensureAuthenticated, profileController.getProfile);

module.exports = router;
