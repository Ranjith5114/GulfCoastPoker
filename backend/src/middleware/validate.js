const { validationResult } = require('express-validator');
const { validationError } = require('../utils/apiResponse');

// Run after express-validator chains — returns 400 if any errors
const validate = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return validationError(res, errors.array());
  }
  next();
};

module.exports = { validate };
