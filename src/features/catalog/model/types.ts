export type Block = {
  type: 'text' | 'code' | 'math' | 'diagram' | 'callout' | 'image' | 'list' | 'table';
  content: string;
  language?: string;
  title?: string;
  variant?: string;
  children?: Block[];
  items?: Block[][];
  rows?: string[][];
  asset?: string;
  start?: number;
};
import type { SubjectAreaId } from './subject-areas';

export type Frame = { id: string; title: string; section: string; line: number; blocks: Block[] };
export type Lesson = {
  id: string;
  title: string;
  subtitle: string;
  institutionId: string;
  subjectId: string;
  topicId: string;
  source: string;
  pdf: string;
  frames: Frame[];
  diagnostics: string[];
  status?: 'draft' | 'published';
  toolsEnabled?: boolean;
  order?: number;
  publishAt?: string | null;
  frameCount?: number;
  revision?: number;
};

export function lessonFrameCount(lesson: Pick<Lesson, 'frames' | 'frameCount'>): number {
  return lesson.frames.length > 0 ? lesson.frames.length : (lesson.frameCount ?? 0);
}
export type Institution = {
  id: string;
  name: string;
  shortName: string;
  city: string;
  color: string;
  logo?: string;
};
export type Subject = {
  id: string;
  institutionId: string;
  name: string;
  code: string;
  description: string;
  icon: SubjectAreaId;
  topics: { id: string; name: string }[];
};
export type SubjectGroup = {
  id: string;
  subjectId: string;
  name: string;
  code?: string;
  startDate?: string | null;
  endDate?: string | null;
  isActive?: boolean;
  createdAt: number;
  memberCount?: number;
};

export type SupportResource = {
  id: string;
  subjectId: string;
  lessonId?: string | null;
  type: 'file' | 'link';
  title: string;
  description?: string;
  url?: string;
  path?: string;
  mime?: string;
  size?: number;
  createdAt: string;
};

export type LearningItemType = 'beamer' | 'markdown' | 'exam';

export type LearningItemSummary = {
  id: string;
  subjectId: string;
  topicId: string;
  title: string;
  subtitle?: string;
  type: LearningItemType;
  order: number;
  status: 'draft' | 'published';
  publishAt?: string | null;
  isLocked?: boolean;
};
export type GroupLessonRelease = {
  groupId: string;
  lessonId: string;
  status: 'inherit' | 'published' | 'draft';
  publishAt?: string | null;
};
export type Catalog = {
  institutions: Institution[];
  subjects: Subject[];
  lessons: Lesson[];
  resources?: SupportResource[];
};
