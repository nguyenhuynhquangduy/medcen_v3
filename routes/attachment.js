const router = require('express').Router();
const attachmentController = require('../controllers/attachmentController');
const { ensureAuthenticated } = require('../middleware/auth');
const logs = require('../utils/log');

router.use(ensureAuthenticated);
router.use(logs);

router.get('/:id', attachmentController.downloadOrPreview);
router.delete('/:id', attachmentController.destroy);
router.post('/:id/delete', attachmentController.destroy);

module.exports = router;
