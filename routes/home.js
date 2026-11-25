const router = require('express').Router();
const homeController = require('../controllers/homeController');
const { ensureGuest } = require('../middleware/auth');

router.get('/', ensureGuest, homeController.getIndex);
router.get('/show', homeController.showInfo);

module.exports = router;
