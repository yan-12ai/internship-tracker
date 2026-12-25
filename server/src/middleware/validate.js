import { HttpError } from './errors.js';

// Checks req.body (or req.query) against a zod schema.
// On failure it responds 400 with one message per field, which the client shows under each input.
// On success the cleaned values are stored on req.valid, so routes never use unchecked input.
export function validate(schema, source = 'body') {
  return (req, _res, next) => {
    const result = schema.safeParse(req[source] ?? {});
    if (!result.success) {
      const details = result.error.issues.map((issue) => ({
        field: issue.path.join('.') || source,
        message: issue.message,
      }));
      throw new HttpError(400, 'Please check the highlighted fields', details);
    }
    req.valid = { ...req.valid, [source]: result.data };
    next();
  };
}
