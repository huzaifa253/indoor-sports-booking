const jwt = require('jsonwebtoken');
const { httpError } = require('../utils/http');

function authenticate(req, _res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return next(httpError(401, 'Please log in to continue.'));
  try {
    req.user = jwt.verify(token, process.env.JWT_SECRET || 'development_only_change_this_secret');
    next();
  } catch (_error) {
    next(httpError(401, 'Your session is invalid or has expired.'));
  }
}
function adminOnly(req, _res, next) {
  if (req.user?.role !== 'admin') return next(httpError(403, 'Administrator access required.'));
  next();
}
module.exports = { authenticate, adminOnly };
