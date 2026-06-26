const express = require('express');
const { body } = require('express-validator');
const router = express.Router();
const mediaService = require('../services/mediaService');
const { authenticate, requireStaff } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const R = require('../utils/apiResponse');

// POST /api/v1/media/presign
// Browser calls this → gets a presigned URL → uploads directly to S3
router.post('/presign', authenticate, requireStaff, [
  body('filename').notEmpty().withMessage('filename required'),
  body('contentType').notEmpty().withMessage('contentType required'),
  body('folder').optional().isIn(['updates', 'events', 'avatars']),
], validate, async (req, res, next) => {
  try {
    const { filename, contentType, folder } = req.body;
    const result = await mediaService.generatePresignedUrl({ filename, contentType, folder });
    R.success(res, result);
  } catch (err) { next(err); }
});

// POST /api/v1/media/confirm
// Called after the browser finishes uploading to S3
router.post('/confirm', authenticate, requireStaff, [
  body('key').notEmpty(),
  body('cdnUrl').notEmpty(),
  body('mediaType').isIn(['image', 'audio', 'video']),
  body('updateId').optional().isUUID(),
  body('eventId').optional().isUUID(),
], validate, async (req, res, next) => {
  try {
    const record = await mediaService.confirmUpload(req.body);
    R.created(res, record);
  } catch (err) { next(err); }
});

// DELETE /api/v1/media/:id — admin or reporter who owns the update
router.delete('/:id', authenticate, requireStaff, async (req, res, next) => {
  try {
    await mediaService.deleteMedia(req.params.id);
    R.success(res, { deleted: true });
  } catch (err) { next(err); }
});

module.exports = router;
