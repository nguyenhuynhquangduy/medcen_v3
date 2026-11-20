
const router = require('express').Router();
const homeController = require('../controllers/homeController');

router.get('/', homeController.getIndex);
router.get('/show', homeController.showInfo);






module.exports = router;