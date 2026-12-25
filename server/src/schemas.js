import { z } from 'zod';
import { STATUSES } from './models/Application.js';

export const registerSchema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(80),
  email: z.string().trim().toLowerCase().email('Enter a valid email'),
  password: z.string().min(8, 'Password must be at least 8 characters').max(100),
});

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email('Enter a valid email'),
  password: z.string().min(1, 'Password is required'),
});

// An empty date field from the form arrives as "", which means "no date".
const optionalDate = z
  .union([z.literal(''), z.null(), z.coerce.date({ invalid_type_error: 'Enter a valid date' })])
  .optional()
  .transform((value) => (value === '' ? null : value));

const optionalUrl = z
  .union([z.literal(''), z.string().trim().url('Enter a full link starting with http:// or https://')])
  .optional();

export const applicationSchema = z.object({
  company: z.string().trim().min(1, 'Company is required').max(100),
  role: z.string().trim().min(1, 'Role is required').max(100),
  location: z.string().trim().max(100).optional(),
  status: z.enum(STATUSES).optional(),
  appliedOn: optionalDate,
  deadline: optionalDate,
  link: optionalUrl,
  stipend: z.string().trim().max(50).optional(),
  notes: z.string().trim().max(2000).optional(),
});

// For PATCH, every field is optional, but at least one must be sent.
export const applicationUpdateSchema = applicationSchema
  .partial()
  .refine((value) => Object.keys(value).length > 0, { message: 'Nothing to update' });

export const SORTS = {
  newest: { createdAt: -1 },
  oldest: { createdAt: 1 },
  deadline: { deadline: 1, createdAt: -1 },
  company: { company: 1 },
};

export const listQuerySchema = z.object({
  q: z.string().trim().max(100).optional(),
  status: z.enum(STATUSES).optional(),
  sort: z.enum(Object.keys(SORTS)).default('newest'),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});
