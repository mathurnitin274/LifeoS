import { badRequest } from '../utils/httpError.js';

/**
 * Validates req[source] against a Joi schema, strips unknown keys and
 * replaces the input with the cast value so controllers never see raw strings.
 */
export const validate = (schema, source = 'body') => (req, _res, next) => {
  const { value, error } = schema.validate(req[source], {
    abortEarly: false,
    stripUnknown: true,
    convert: true,
  });
  if (error) {
    return next(badRequest('Please check the highlighted fields', error.details.map((d) => ({
      field: d.path.join('.'),
      message: d.message.replace(/"/g, ''),
    }))));
  }
  if (source === 'query') req.validatedQuery = value;
  else req[source] = value;
  return next();
};
