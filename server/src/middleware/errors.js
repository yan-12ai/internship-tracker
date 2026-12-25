// An error with an HTTP status, so route code can write: throw new HttpError(404, 'Not found')
export class HttpError extends Error {
  constructor(status, message, details) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

export function notFound(req, _res, next) {
  next(new HttpError(404, `No route for ${req.method} ${req.originalUrl}`));
}

// Express 5 passes errors from async handlers here automatically.
// Every error response has the same shape: { error, details? }
// eslint-disable-next-line no-unused-vars
export function errorHandler(err, _req, res, _next) {
  // A malformed id such as /api/applications/abc
  if (err.name === 'CastError') {
    return res.status(400).json({ error: 'Invalid id' });
  }
  // A JSON body that cannot be parsed
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Request body is not valid JSON' });
  }
  // A unique index was violated, such as registering an email twice
  if (err.code === 11000) {
    return res.status(409).json({ error: 'That email is already registered' });
  }
  const status = err.status || 500;
  if (status >= 500) console.error(err);
  res.status(status).json({
    error: status >= 500 ? 'Something went wrong on the server' : err.message,
    ...(err.details ? { details: err.details } : {}),
  });
}
