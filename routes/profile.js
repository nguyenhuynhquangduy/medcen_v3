const router = require('express').Router();
const profileController = require('../controllers/profileController');
const { ensureAuthenticated } = require('../middleware/auth');
const logs = require('../utils/log');

router.use(logs);

router.get('/', ensureAuthenticated, profileController.getProfile);
module.exports = router;
