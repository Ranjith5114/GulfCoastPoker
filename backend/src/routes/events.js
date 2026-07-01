const express = require('express');
const { body, query, param } = require('express-validator');
const router = express.Router();
const eventService = require('../services/eventService');
const { authenticate, optionalAuth, requireAdmin } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const { parsePagination } = require('../utils/pagination');
const R = require('../utils/apiResponse');

// GET /api/v1/events
router.get('/', optionalAuth, async (req, res, next) => {
  try {
    const { page, limit } = parsePagination(req.query);
    const { status, featured } = req.query;
    const result = await eventService.listEvents({ status, featured: featured === 'true', page, limit });
    R.paginated(res, result.events, { page, limit, total: result.total });
  } catch (err) { next(err); }
});

// GET /api/v1/events/:id
router.get('/:id', optionalAuth, async (req, res, next) => {
  try {
    const event = await eventService.getEvent(req.params.id);
    if (!event) return R.notFound(res, 'Event');
    R.success(res, event);
  } catch (err) { next(err); }
});

// POST /api/v1/events — admin only
router.post('/', authenticate, requireAdmin, [
  body('title').trim().notEmpty().withMessage('Title required'),
  body('startDate').isISO8601().withMessage('Valid startDate required'),
  body('endDate').isISO8601().withMessage('Valid endDate required'),
  body('buyIn').isInt({ min: 0 }).withMessage('buyIn must be a non-negative integer (cents)'),
  body('guarantee').isInt({ min: 0 }).withMessage('guarantee must be non-negative (cents)'),
  body('venue.name').notEmpty().withMessage('venue.name required'),
  body('thumbnailUrl').optional().isURL().withMessage('thumbnailUrl must be a valid URL'),
  body('description').optional().isString().withMessage('description must be a string'),
], validate, async (req, res, next) => {
  try {
    const event = await eventService.createEvent(req.body, req.user.id);
    R.created(res, event);
  } catch (err) { next(err); }
});

// PATCH /api/v1/events/:id — admin only
router.patch('/:id', authenticate, requireAdmin, async (req, res, next) => {
  try {
    const event = await eventService.updateEvent(req.params.id, req.body);
    if (!event) return R.notFound(res, 'Event');
    R.success(res, event);
  } catch (err) { next(err); }
});

module.exports = router;
