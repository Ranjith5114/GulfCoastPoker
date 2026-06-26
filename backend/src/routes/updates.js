const express = require('express');
const { body } = require('express-validator');
const router = express.Router({ mergeParams: true }); // inherits :eventId from parent
const updateService = require('../services/updateService');
const eventService  = require('../services/eventService');
const { authenticate, optionalAuth, requireStaff } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const R = require('../utils/apiResponse');

// GET /api/v1/events/:eventId/updates
router.get('/', optionalAuth, async (req, res, next) => {
  try {
    const updates = await updateService.listUpdates(req.params.eventId, { type: req.query.type });
    R.success(res, updates);
  } catch (err) { next(err); }
});

// POST /api/v1/events/:eventId/updates
// Creates the update record. Social posting is handled explicitly by the client
// (POST /social/facebook/post, POST /social/x/tweet), which then calls PATCH /:id/social
// to write the results back. This avoids double-posting.
router.post('/', authenticate, requireStaff, [
  body('type').isIn(['chip_count', 'live_note', 'bustout', 'result', 'schedule']).withMessage('Invalid update type'),
  body('title').trim().notEmpty().withMessage('Title required'),
  body('content').trim().notEmpty().withMessage('Content required'),
  body('channels').isArray({ min: 1 }).withMessage('At least one channel required'),
  body('channels.*').isIn(['website', 'facebook', 'twitter']).withMessage('Invalid channel'),
], validate, async (req, res, next) => {
  try {
    const { eventId } = req.params;
    const event = await eventService.getEvent(eventId);
    if (!event) return R.notFound(res, 'Event');

    const update = await updateService.createUpdate(
      { ...req.body, eventId, authorName: req.user.name, authorRole: req.user.role },
      req.user.id
    );

    R.created(res, { update });
  } catch (err) { next(err); }
});

// PATCH /api/v1/events/:eventId/updates/:id/social
// Called by the client after explicit social posting to record the results.
router.patch('/:id/social', authenticate, requireStaff, [
  body('fbPostId').optional().isString(),
  body('fbPageId').optional().isString(),
  body('fbPostUrl').optional().isURL(),
  body('xPostId').optional().isString(),
  body('xPostUrl').optional().isURL(),
  body('channels').optional().isArray(),
  body('channels.*').optional().isIn(['website', 'facebook', 'twitter']),
], validate, async (req, res, next) => {
  try {
    await updateService.setSocialIds(req.params.id, req.body);
    R.success(res, { recorded: true });
  } catch (err) { next(err); }
});

// PATCH /api/v1/events/:eventId/updates/:id
router.patch('/:id', authenticate, requireStaff, async (req, res, next) => {
  try {
    const update = await updateService.editUpdate(req.params.id, req.body, req.user.id, req.user.role);
    if (!update) return R.notFound(res, 'Update');
    R.success(res, update);
  } catch (err) { next(err); }
});

// DELETE /api/v1/events/:eventId/updates/:id
router.delete('/:id', authenticate, requireStaff, async (req, res, next) => {
  try {
    const deleted = await updateService.deleteUpdate(req.params.id, req.user.id, req.user.role);
    if (!deleted) return R.notFound(res, 'Update');
    R.success(res, { deleted: true });
  } catch (err) { next(err); }
});

module.exports = router;
