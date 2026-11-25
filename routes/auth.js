const router = require('express').Router();
const authController = require('../controllers/authController');

router.post('/signin', authController.postSignin);
router.get('/logout', authController.logout);
router.post('/logout', authController.logout);

module.exports = router;
