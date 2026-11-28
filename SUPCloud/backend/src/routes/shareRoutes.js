const express = require('express');
const router = express.Router();
const shareController = require('../controllers/shareController');
const authMiddleware = require('../middleware/auth');
const validate = require('../middleware/validate');
const schemas = require('../validation/schemas');

// Gestion des liens de partage : réservée à leur propriétaire
router.get('/', authMiddleware, shareController.getShares);
router.get('/lookup', authMiddleware, validate(schemas.lookupShare), shareController.lookupShare);
router.post('/', authMiddleware, validate(schemas.createShare), shareController.createShare);
router.put('/:id', authMiddleware, validate(schemas.updateShare), shareController.updateShare);
router.delete('/:id', authMiddleware, validate(schemas.byId), shareController.deleteShare);

module.exports = router;
