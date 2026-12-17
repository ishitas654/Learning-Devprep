import { z } from 'zod';

export const DIFFICULTIES = ['Beginner', 'Intermediate', 'Advanced'] as const;
export const IMPORTANCES = ['High', 'Medium', 'Low'] as const;

const optionalText = (max: number) =>
  z
    .string()
    .max(max)
    .nullish()
    .transform((v) => (v && v.trim() ? v : null));

export const tagsSchema = z
  .array(z.string().trim().min(1).max(40))
  .max(15)
  .default([])
  .transform((t) => [...new Set(t.map((x) => x.toLowerCase()))]);

export const questionSchema = z.object({
  moduleId: z.coerce.number().int().positive(),
  title: z.string().trim().min(3, 'Question must be at least 3 characters').max(500),
  shortAnswer: z.string().trim().min(1, 'Short answer is required').max(1500),
  detailedAnswer: z.string().max(30000).default(''),
  category: z.string().trim().min(1).max(100).default('General'),
  difficulty: z.enum(DIFFICULTIES).default('Intermediate'),
  importance: z.enum(IMPORTANCES).default('Medium'),
  codeExample: optionalText(30000),
  codeLanguage: optionalText(30),
  output: optionalText(10000),
  tags: tagsSchema,
});
export type QuestionInput = z.infer<typeof questionSchema>;

export const moduleSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(60),
  icon: z.string().trim().max(40).default('book-open'),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/, 'Color must be a hex value like #6366f1').default('#6366f1'),
  description: z.string().trim().max(300).default(''),
});

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email().max(200),
  password: z.string().min(1).max(200),
});

export const progressSchema = z
  .object({ bookmarked: z.boolean().optional(), completed: z.boolean().optional() })
  .refine((v) => v.bookmarked !== undefined || v.completed !== undefined, 'Nothing to update');

export const moveSchema = z.object({
  ids: z.array(z.coerce.number().int().positive()).min(1).max(500),
  moduleId: z.coerce.number().int().positive(),
});
