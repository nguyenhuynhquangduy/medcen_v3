const router = require('express').Router();
const authController = require('../controllers/authController');
const logs = require('../utils/log');

router.use(logs);

router.post('/signin', authController.postSignin);
router.get('/logout', authController.logout);
router.post('/logout', authController.logout);

module.exports = router;
