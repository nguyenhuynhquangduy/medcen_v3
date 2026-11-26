const router = require('express').Router();
const homeController = require('../controllers/homeController');
const { ensureGuest } = require('../middleware/auth');
const logs = require('../utils/log');


router.get('/', ensureGuest, logs, homeController.getIndex);
router.get('/show', logs, homeController.showInfo);

module.exports = router;
