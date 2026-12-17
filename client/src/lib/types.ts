export const DIFFICULTIES = ['Beginner', 'Intermediate', 'Advanced'] as const;
export const IMPORTANCES = ['High', 'Medium', 'Low'] as const;
export type Difficulty = (typeof DIFFICULTIES)[number];
export type Importance = (typeof IMPORTANCES)[number];

export interface TechModule {
  id: number;
  name: string;
  slug: string;
  icon: string;
  color: string;
  description: string;
  position: number;
  questionCount: number;
}

export interface Question {
  id: number;
  moduleId: number;
  moduleSlug: string;
  moduleName: string;
  title: string;
  shortAnswer: string;
  detailedAnswer: string;
  category: string;
  difficulty: Difficulty;
  importance: Importance;
  codeExample: string | null;
  codeLanguage: string | null;
  output: string | null;
  tags: string[];
  position: number;
  createdAt: string;
  updatedAt: string;
}

export interface QuestionInput {
  moduleId: number;
  title: string;
  shortAnswer: string;
  detailedAnswer: string;
  category: string;
  difficulty: Difficulty;
  importance: Importance;
  codeExample: string | null;
  codeLanguage: string | null;
  output: string | null;
  tags: string[];
}

export interface ModuleInput {
  name: string;
  icon: string;
  color: string;
  description: string;
}

export interface QuestionQuery {
  module?: string;
  q?: string;
  difficulty?: string[];
  importance?: string[];
  category?: string[];
  tag?: string;
  ids?: number[];
  limit?: number;
}

export interface Progress {
  bookmarked: number[];
  completed: number[];
}

export interface ModuleStat {
  id: number;
  name: string;
  slug: string;
  icon: string;
  color: string;
  total: number;
  completed: number;
  bookmarked: number;
}

export interface Stats {
  totals: { modules: number; questions: number; completed: number; bookmarks: number };
  modules: ModuleStat[];
  byDifficulty: { difficulty: Difficulty; total: number; completed: number }[];
}

export interface ImportResult {
  created: number;
  updated: number;
  skipped: number;
  modulesCreated: number;
  errorCount: number;
  errors: { row: number; message: string }[];
}

export interface AdminUser {
  id: number;
  email: string;
  role: 'admin';
}
