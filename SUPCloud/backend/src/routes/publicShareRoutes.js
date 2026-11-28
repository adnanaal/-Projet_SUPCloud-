const express = require('express');
const router = express.Router();
const publicShareController = require('../controllers/publicShareController');
const validate = require('../middleware/validate');
const schemas = require('../validation/schemas');

// Consultation d'un lien de partage : publique, le secret du lien fait office d'autorisation
router.get('/:token', validate(schemas.publicShare), publicShareController.getShare);
router.get('/:token/files/:fileId/content', validate(schemas.publicShareFile), publicShareController.getFileContent);
router.get('/:token/files/:fileId/download', validate(schemas.publicShareFile), publicShareController.downloadSharedFile);
router.get('/:token/folders/:folderId/download', validate(schemas.publicShareFolder), publicShareController.downloadSharedFolder);

module.exports = router;
