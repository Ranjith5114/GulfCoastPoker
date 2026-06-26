const parsePagination = (query) => {
  const page = Math.max(1, parseInt(query.page || '1', 10));
  const limit = Math.min(100, Math.max(1, parseInt(query.limit || '20', 10)));
  const offset = (page - 1) * limit;
  return { page, limit, offset };
};

const buildOrderClause = (query, allowedFields, defaultField = 'created_at', defaultDir = 'DESC') => {
  const field = allowedFields.includes(query.sortBy) ? query.sortBy : defaultField;
  const dir = query.sortDir?.toUpperCase() === 'ASC' ? 'ASC' : defaultDir;
  return `ORDER BY ${field} ${dir}`;
};

module.exports = { parsePagination, buildOrderClause };
