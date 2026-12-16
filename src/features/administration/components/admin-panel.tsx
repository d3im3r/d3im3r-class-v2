'use client';
import { useEffect, useState, type FormEvent } from 'react';
import JSZip from 'jszip';
import {
  Building2,
  BookOpen,
  Layers3,
  Users,
  Plus,
  Upload,
  Eye,
  CheckCircle2,
  Globe,
  Pencil,
  Save,
  ArrowRight,
  AlertTriangle,
  GripVertical,
  ChevronUp,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Search,
  Filter,
  FolderOpen,
  Ban,
  ShieldAlert,
  ShieldCheck,
  Link as LinkIcon,
  Copy,
  Check,
  Clock,
  Calendar,
  KeyRound,
  GraduationCap,
  Shield,
  Trash2,
  Edit3,
  Sparkles,
  Download,
  FileJson,
  RotateCcw,
  Image as ImageIcon,
  X,
} from 'lucide-react';
import { toast } from '@/components/ui/sonner';
import { Button } from '@/components/ui/button';
import type {
  Institution,
  Subject,
  Frame,
  SubjectGroup,
  GroupLessonRelease,
} from '@/features/catalog/model/types';
import {
  INSTITUTION_COLORS,
  normalizeInstitutionColor,
  type InstitutionColorId,
} from '@/features/catalog/model/institution-colors';
import {
  SUBJECT_AREAS,
  normalizeSubjectArea,
  getSubjectAreaMeta,
  type SubjectAreaId,
} from '@/features/catalog/model/subject-areas';
import { SubjectAreaIcon } from '@/features/catalog/components/subject-area-icon';
import {
  filterStudents,
  groupStudents,
  paginateItems,
  type StudentGroupBy,
} from '@/features/administration/lib/student-filters';
import { institutionLogo } from '@/features/catalog/model/institution-logo';
import { StudentImport } from './student-import';
import { LessonEditorModal } from './lesson-editor-modal';
import type { User } from '@/features/auth/types';
type LessonInfo = {
  id: string;
  title: string;
  subtitle: string;
  subjectId: string;
  topicId: string;
  status: string;
  revision: number;
  reviewed: number;
  frames: number;
  diagnostics: string[];
  order?: number;
  publishAt?: string | null;
};
type Snapshot = {
  institutions: Institution[];
  subjects: Subject[];
  lessons: LessonInfo[];
  users: User[];
  enrollments: { userId: string; subjectId: string }[];
  institutionMembers?: { userId: string; institutionId: string }[];
  bans?: { userId: string; subjectId: string; reason?: string; bannedAt: string }[];
  invites?: {
    subjectId: string;
    token: string;
    topicId?: string | null;
    groupId?: string | null;
  }[];
  joinRequests?: {
    id: string;
    subjectId: string;
    userId: string;
    topicId?: string | null;
    groupId?: string | null;
    status: string;
    createdAt: string;
    userName: string;
    username: string;
    institutionId: string;
  }[];
  topicEnrollments?: { userId: string; subjectId: string; topicId: string }[];
  groups?: SubjectGroup[];
  groupMembers?: { groupId: string; userId: string; subjectId: string }[];
  groupLessonReleases?: GroupLessonRelease[];
};
function toLocalDateTimeInput(iso?: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

async function parseJson<T = any>(response: Response): Promise<T> {
  const text = await response.text();
  let data: any;
  try {
    data = JSON.parse(text);
  } catch {
    if (!response.ok) {
      throw new Error(
        `Error del servidor (${response.status}): ${text.slice(0, 150) || response.statusText || 'Error desconocido'}`
      );
    }
    throw new Error('Respuesta inválida del servidor.');
  }
  if (!response.ok) throw new Error(data?.error || `Error del servidor (${response.status})`);
  return data;
}

export function AdminPanel({
  onCatalogChange: reloadCampus,
  user: currentUser,
  onPreviewLesson,
}: {
  onCatalogChange: () => Promise<void>;
  user?: User;
  onPreviewLesson?: (lessonId: string) => void;
}) {
  const [data, setData] = useState<Snapshot | null>(null),
    [tab, setTab] = useState('institutions'),
    [busy, setBusy] = useState(false),
    [message, setMessage] = useState(''),
    [error, setError] = useState(''),
    [editInstitution, setEditInstitution] = useState<Institution | null>(null),
    [instColor, setInstColor] = useState<InstitutionColorId>('blue'),
    [instLogoFile, setInstLogoFile] = useState<File | null>(null),
    [instLogoPreview, setInstLogoPreview] = useState<string | null>(null),
    [editSubject, setEditSubject] = useState<Subject | null>(null),
    [subjectIcon, setSubjectIcon] = useState<SubjectAreaId>('code'),
    [selectedInstitution, setSelectedInstitution] = useState(''),
    [selectedSubject, setSelectedSubject] = useState(''),
    [selectedTopic, setSelectedTopic] = useState(''),
    [replace, setReplace] = useState(''),
    [student, setStudent] = useState(''),
    [assigned, setAssigned] = useState<string[]>([]),
    [review, setReview] = useState<Record<string, boolean>>({}),
    [banSubject, setBanSubject] = useState(''),
    [banReason, setBanReason] = useState(''),
    [copiedSubject, setCopiedSubject] = useState(''),
    [resetUserId, setResetUserId] = useState(''),
    [newPassword, setNewPassword] = useState(''),
    [selectedStudentIds, setSelectedStudentIds] = useState<string[]>([]),
    [studentSearch, setStudentSearch] = useState(''),
    [studentFilterInst, setStudentFilterInst] = useState(''),
    [studentFilterSubject, setStudentFilterSubject] = useState(''),
    [studentFilterGroup, setStudentFilterGroup] = useState(''),
    [studentGroupBy, setStudentGroupBy] = useState<StudentGroupBy>('subject'),
    [collapsedBuckets, setCollapsedBuckets] = useState<Record<string, boolean>>({}),
    [bucketPages, setBucketPages] = useState<Record<string, number>>({}),
    [selectedRequestIds, setSelectedRequestIds] = useState<string[]>([]),
    [bulkAssignOpen, setBulkAssignOpen] = useState(false),
    [bulkSubjectIds, setBulkSubjectIds] = useState<string[]>([]),
    [bulkTopicId, setBulkTopicId] = useState(''),
    [studentTopics, setStudentTopics] = useState<Record<string, string[]>>({}),
    [bulkAssignMode, setBulkAssignMode] = useState<'add' | 'replace'>('add'),
    [schedulingLessonId, setSchedulingLessonId] = useState<string | null>(null),
    [scheduleDate, setScheduleDate] = useState(''),
    [teacherInstitution, setTeacherInstitution] = useState(''),
    [teacherSubjectIds, setTeacherSubjectIds] = useState<string[]>([]),
    [selectedTeacherForAssign, setSelectedTeacherForAssign] = useState(''),
    [teacherEditingSubjectIds, setTeacherEditingSubjectIds] = useState<string[]>([]),
    [newStudentInstitution, setNewStudentInstitution] = useState(''),
    [newStudentSubjectIds, setNewStudentSubjectIds] = useState<string[]>([]),
    [editingLesson, setEditingLesson] = useState<{
      lessonId?: string;
      title: string;
      subtitle: string;
      frames: Frame[];
      subjectId: string;
      topicId: string;
      topicName?: string;
    } | null>(null),
    [draggedLessonId, setDraggedLessonId] = useState<string | null>(null),
    [dragOverLessonId, setDragOverLessonId] = useState<string | null>(null),
    [selectedGroupFilter, setSelectedGroupFilter] = useState(''),
    [newGroupName, setNewGroupName] = useState(''),
    [editingGroupId, setEditingGroupId] = useState<string | null>(null),
    [editingGroupName, setEditingGroupName] = useState(''),
    [schedulingGroupRelease, setSchedulingGroupRelease] = useState<{
      groupId: string;
      lessonId: string;
    } | null>(null),
    [groupScheduleDate, setGroupScheduleDate] = useState('');
  async function onCatalogChange() {
    try {
      sessionStorage.setItem(
        'aula-admin-state',
        JSON.stringify({
          tab,
          selectedInstitution,
          selectedSubject,
          selectedTopic,
          selectedGroupFilter,
        })
      );
    } catch {}
    await reloadCampus();
  }
  async function refresh() {
    const response = await fetch('/api/admin', { cache: 'no-store' });
    const result = await parseJson<Snapshot>(response);
    setData(result);
    if (currentUser?.role !== 'admin' && result.institutions.length === 1) {
      setSelectedInstitution((prev) => prev || result.institutions[0].id);
      setTab((prev) => (prev === 'institutions' ? 'subjects' : prev));
    }
  }
  useEffect(() => {
    try {
      const raw = sessionStorage.getItem('aula-admin-state');
      if (raw) {
        const saved = JSON.parse(raw);
        if (saved.selectedInstitution) setSelectedInstitution(saved.selectedInstitution);
        if (saved.selectedSubject) setSelectedSubject(saved.selectedSubject);
        if (saved.selectedTopic) setSelectedTopic(saved.selectedTopic);
        if (
          saved.tab &&
          ['institutions', 'subjects', 'topics', 'lessons', 'students'].includes(saved.tab)
        )
          setTab(saved.tab);
        sessionStorage.removeItem('aula-admin-state');
      }
    } catch {}
    refresh().catch((e) => setError(e.message));
  }, []);
  async function mutate(input: Record<string, unknown>, success: string) {
    setBusy(true);
    setError('');
    setMessage('');
    try {
      const response = await fetch('/api/admin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      });
      const result = await parseJson<Snapshot>(response);
      setData(result);
      await onCatalogChange();
      setMessage(success);
      toast.success(success);
      return true;
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'No se pudo guardar.';
      setError(msg);
      toast.error(msg);
      return false;
    } finally {
      setBusy(false);
    }
  }
  function form(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    return Object.fromEntries(new FormData(event.currentTarget));
  }
  useEffect(() => {
    setInstColor(normalizeInstitutionColor(editInstitution?.color));
    setInstLogoFile(null);
    setInstLogoPreview(editInstitution ? institutionLogo(editInstitution) : null);
  }, [editInstitution]);

  useEffect(() => {
    setSubjectIcon(normalizeSubjectArea(editSubject?.icon));
  }, [editSubject]);

  useEffect(() => {
    if (!instLogoFile) return;
    const url = URL.createObjectURL(instLogoFile);
    setInstLogoPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [instLogoFile]);

  async function uploadLogoFileForInstitution(institutionId: string, file: File): Promise<boolean> {
    const fd = new FormData();
    fd.append('id', institutionId);
    fd.append('logo', file);
    const response = await fetch('/api/admin/logo', {
      method: 'POST',
      body: fd,
    });
    await parseJson(response);
    await Promise.all([refresh(), onCatalogChange()]);
    return true;
  }

  if (!data)
    return (
      <main className="admin-page">
        <h1>Gestión docente</h1>
        {error ? (
          <p role="alert" className="form-error">
            {error}
          </p>
        ) : (
          <p>Cargando tu campus…</p>
        )}
      </main>
    );
  const isAdmin = currentUser?.role === 'admin';
  const showInstitutionsTab = isAdmin || data.institutions.length > 1;
  const currentInstitution =
    data.institutions.find((i) => i.id === selectedInstitution) ?? data.institutions[0] ?? null;
  const institutionSubjects = currentInstitution
    ? data.subjects.filter((s) => s.institutionId === currentInstitution.id)
    : [];
  const currentSubject = institutionSubjects.find((s) => s.id === selectedSubject) ?? null;
  const subjectTopics = currentSubject ? currentSubject.topics : [];
  const currentTopic = subjectTopics.find((t) => t.id === selectedTopic) ?? null;
  const topicLessons =
    currentSubject && currentTopic
      ? data.lessons
          .filter((l) => l.subjectId === currentSubject.id && l.topicId === currentTopic.id)
          .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
      : [];
  const students = data.users.filter((u) => u.role === 'student');
  const studentFilterCtx = {
    students,
    institutions: data.institutions,
    subjects: data.subjects,
    enrollments: data.enrollments,
    institutionMembers: data.institutionMembers,
    groups: data.groups,
    groupMembers: data.groupMembers,
  };
  const studentFilterCriteria = {
    query: studentSearch,
    institutionId: studentFilterInst,
    subjectId: studentFilterSubject,
    groupId: studentFilterGroup,
  };
  const filteredStudents = filterStudents(studentFilterCtx, studentFilterCriteria);
  const studentBuckets = groupStudents(
    filteredStudents,
    studentFilterCtx,
    studentFilterCriteria,
    studentGroupBy
  );
  const availableFilterSubjects = studentFilterInst
    ? data.subjects.filter((s) => s.institutionId === studentFilterInst)
    : data.subjects;
  const availableFilterGroups = (data.groups ?? []).filter((g) => {
    if (studentFilterSubject && studentFilterSubject !== '__unassigned__') {
      return g.subjectId === studentFilterSubject;
    }
    if (studentFilterInst) {
      const subj = data.subjects.find((s) => s.id === g.subjectId);
      return subj?.institutionId === studentFilterInst;
    }
    return true;
  });
  const hasActiveStudentFilters = Boolean(
    studentSearch.trim() || studentFilterInst || studentFilterSubject || studentFilterGroup
  );
  const STUDENTS_PER_PAGE = 20;
  const teachers = data.users.filter((u) => u.role === 'teacher');
  const admins = data.users.filter((u) => u.role === 'admin');
  const pendingRequests = data.joinRequests ?? [];
  const activeTab = (() => {
    let t = tab;
    if (!showInstitutionsTab && t === 'institutions' && currentInstitution) {
      t = 'subjects';
    }
    return t;
  })();
  function goTab(next: string) {
    if (
      (next === 'subjects' || next === 'topics' || next === 'lessons') &&
      !selectedInstitution &&
      currentInstitution
    ) {
      setSelectedInstitution(currentInstitution.id);
    }
    if (next === 'topics') {
      if (!selectedSubject && institutionSubjects.length > 0) {
        const first = institutionSubjects[0];
        setSelectedSubject(first.id);
        if (first.topics[0]) setSelectedTopic(first.topics[0].id);
      }
    } else if (next === 'lessons') {
      const activeSub = currentSubject || institutionSubjects[0];
      if (activeSub) {
        if (!selectedSubject) setSelectedSubject(activeSub.id);
        if (!selectedTopic && activeSub.topics.length > 0) {
          setSelectedTopic(activeSub.topics[0].id);
        }
      }
    }
    setTab(next);
    setError('');
    setMessage('');
  }

  async function copyInviteLink(subjectId: string, topicId?: string, groupId?: string) {
    try {
      let token = (data?.invites ?? []).find(
        (i) =>
          i.subjectId === subjectId &&
          (groupId
            ? i.groupId === groupId
            : topicId
              ? i.topicId === topicId
              : !i.topicId && !i.groupId)
      )?.token;
      if (!token) {
        await mutate(
          { action: 'getOrCreateInvite', subjectId, topicId, groupId },
          groupId
            ? 'Enlace de la cohorte generado.'
            : topicId
              ? 'Enlace del tema generado.'
              : 'Enlace de inscripción generado.'
        );
        const ref = await fetch('/api/admin', { cache: 'no-store' });
        const snap = await ref.json();
        token = snap.invites?.find(
          (i: {
            subjectId: string;
            token: string;
            topicId?: string | null;
            groupId?: string | null;
          }) =>
            i.subjectId === subjectId &&
            (groupId
              ? i.groupId === groupId
              : topicId
                ? i.topicId === topicId
                : !i.topicId && !i.groupId)
        )?.token;
      }
      if (token) {
        const url = `${window.location.origin}/join/${token}`;
        await navigator.clipboard.writeText(url);
        const copyKey = groupId
          ? `${subjectId}-g-${groupId}`
          : topicId
            ? `${subjectId}-${topicId}`
            : subjectId;
        setCopiedSubject(copyKey);
        setTimeout(() => setCopiedSubject(''), 2500);
        const msg = groupId
          ? 'Enlace de inscripción copiado. Los alumnos que se unan quedarán inscritos directamente a este grupo.'
          : topicId
            ? 'Enlace copiado al portapapeles.'
            : 'Enlace de inscripción copiado al portapapeles. Compártelo con tus alumnos.';
        setMessage(msg);
        toast.success(msg);
      }
    } catch (e) {
      setError('No se pudo copiar el enlace de inscripción.');
      toast.error('No se pudo copiar el enlace de inscripción.');
    }
  }
  return (
    <main className="admin-page">
      <div className="admin-heading">
        <div>
          <div className="eyebrow">{isAdmin ? 'PANEL DE ADMINISTRACIÓN' : 'ESPACIO DOCENTE'}</div>
          <h1>Construye tu campus.</h1>
          <p>
            {showInstitutionsTab
              ? 'Selecciona una institución, entra a una materia y su tema para gestionar únicamente sus clases.'
              : `Gestiona las materias, temas y clases de ${currentInstitution?.name ?? 'tu campus'}.`}
          </p>
        </div>
        <span className="admin-role">
          <CheckCircle2 size={16} />
          {isAdmin ? 'Super Administrador' : 'Docente'}
        </span>
      </div>
      {/* Barra de navegación y selección rápida de contexto */}
      <div className="admin-context-bar flex flex-wrap items-center justify-between gap-3 p-3 mb-4 rounded-xl border bg-card/60 backdrop-blur shadow-xs">
        <div className="flex flex-wrap items-center gap-3 text-xs">
          <span className="font-semibold text-muted-foreground flex items-center gap-1.5 uppercase tracking-wider text-[11px]">
            <Sparkles size={13} className="text-amber-500 shrink-0" />
            Navegación rápida:
          </span>

          {showInstitutionsTab && (
            <div className="flex items-center gap-1.5">
              <label htmlFor="context-inst-select" className="text-muted-foreground font-medium">
                Institución:
              </label>
              <select
                id="context-inst-select"
                value={currentInstitution?.id ?? ''}
                onChange={(e) => {
                  const newId = e.target.value;
                  setSelectedInstitution(newId);
                  const subs = data.subjects.filter((s) => s.institutionId === newId);
                  const firstSub = subs[0];
                  setSelectedSubject(firstSub ? firstSub.id : '');
                  setSelectedTopic(firstSub && firstSub.topics[0] ? firstSub.topics[0].id : '');
                }}
                className="text-xs py-1 px-2.5 rounded-md border bg-background font-medium focus:outline-none focus:ring-1 focus:ring-primary"
              >
                {data.institutions.length === 0 ? (
                  <option value="">(Sin instituciones)</option>
                ) : (
                  data.institutions.map((i) => (
                    <option key={i.id} value={i.id}>
                      {i.shortName}
                    </option>
                  ))
                )}
              </select>
            </div>
          )}

          <div className="flex items-center gap-1.5">
            <label htmlFor="context-subj-select" className="text-muted-foreground font-medium">
              Materia:
            </label>
            <select
              id="context-subj-select"
              value={currentSubject?.id ?? ''}
              onChange={(e) => {
                const newId = e.target.value;
                setSelectedSubject(newId);
                const sub = data.subjects.find((s) => s.id === newId);
                setSelectedTopic(sub && sub.topics[0] ? sub.topics[0].id : '');
              }}
              className="text-xs py-1 px-2.5 rounded-md border bg-background font-medium focus:outline-none focus:ring-1 focus:ring-primary max-w-[220px] truncate"
            >
              {institutionSubjects.length === 0 ? (
                <option value="">(Sin materias)</option>
              ) : (
                institutionSubjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.code})
                  </option>
                ))
              )}
            </select>
          </div>

          <div className="flex items-center gap-1.5">
            <label htmlFor="context-topic-select" className="text-muted-foreground font-medium">
              Tema:
            </label>
            <select
              id="context-topic-select"
              value={currentTopic?.id ?? ''}
              disabled={!currentSubject || subjectTopics.length === 0}
              onChange={(e) => setSelectedTopic(e.target.value)}
              className="text-xs py-1 px-2.5 rounded-md border bg-background font-medium focus:outline-none focus:ring-1 focus:ring-primary max-w-[220px] truncate disabled:opacity-50"
            >
              {subjectTopics.length === 0 ? (
                <option value="">(Sin temas en esta materia)</option>
              ) : (
                subjectTopics.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))
              )}
            </select>
          </div>
        </div>

        {currentSubject && (
          <div className="flex items-center gap-2 ml-auto">
            <Button
              variant="outline"
              size="sm"
              className="text-xs h-7 gap-1.5"
              onClick={() => copyInviteLink(currentSubject.id)}
              title="Copiar enlace de inscripción de la materia actual"
            >
              {copiedSubject === currentSubject.id ? (
                <Check size={12} className="text-emerald-500" />
              ) : (
                <LinkIcon size={12} />
              )}
              <span>Inscripción</span>
            </Button>
          </div>
        )}
      </div>

      {/* Pestañas fijas y limpias */}
      <nav className="admin-tabs" aria-label="Gestión docente">
        {showInstitutionsTab && (
          <button
            className={activeTab === 'institutions' ? 'selected' : ''}
            onClick={() => goTab('institutions')}
          >
            <Building2 size={16} />
            Instituciones<span>{data.institutions.length}</span>
          </button>
        )}
        <button
          className={activeTab === 'subjects' ? 'selected' : ''}
          onClick={() => goTab('subjects')}
        >
          <BookOpen size={16} />
          Materias
          <span>{institutionSubjects.length}</span>
        </button>
        <button
          className={activeTab === 'topics' ? 'selected' : ''}
          onClick={() => goTab('topics')}
        >
          <FolderOpen size={16} />
          Temas
          <span>{subjectTopics.length}</span>
        </button>
        <button
          className={activeTab === 'lessons' ? 'selected' : ''}
          onClick={() => goTab('lessons')}
        >
          <Layers3 size={16} />
          Clases
          <span>{topicLessons.length}</span>
        </button>
        <button
          className={activeTab === 'students' ? 'selected' : ''}
          onClick={() => goTab('students')}
        >
          <Users size={16} />
          Alumnos
          <span>
            {students.length}
            {pendingRequests.length > 0 ? ` (${pendingRequests.length} pend.)` : ''}
          </span>
        </button>
        {isAdmin && (
          <button
            className={activeTab === 'teachers' ? 'selected' : ''}
            onClick={() => goTab('teachers')}
          >
            <GraduationCap size={16} />
            Docentes<span>{teachers.length}</span>
          </button>
        )}
      </nav>
      {message && (
        <div className="form-success" role="status">
          <CheckCircle2 size={17} />
          {message}
        </div>
      )}
      {error && (
        <div className="form-error" role="alert">
          {error}
        </div>
      )}
      {activeTab === 'institutions' && (
        <div className="admin-two-columns">
          <section className="admin-card admin-established">
            <div className="admin-card-header">
              <div>
                <span className="eyebrow">ESTRUCTURA ESTABLECIDA</span>
                <h2>
                  <Building2 size={20} />
                  Instituciones del campus
                </h2>
              </div>
              <span className="admin-count-badge">
                {data.institutions.length}{' '}
                {data.institutions.length === 1 ? 'institución' : 'instituciones'}
              </span>
            </div>
            <p className="admin-help">
              Selecciona una institución para entrar y gestionar únicamente sus materias.
            </p>
            <div className="admin-list">
              {data.institutions.map((i) => {
                const count = data.subjects.filter((s) => s.institutionId === i.id).length;
                const logoSrc = institutionLogo(i);
                return (
                  <div key={i.id} className={selectedInstitution === i.id ? 'is-active' : ''}>
                    {logoSrc ? (
                      <img
                        src={logoSrc}
                        alt={i.shortName}
                        className="h-9 w-9 shrink-0 rounded-lg border border-border bg-white object-contain p-1"
                      />
                    ) : (
                      <span className={`institution-dot ${i.color}`} />
                    )}
                    <div>
                      <strong className="flex items-center gap-2">
                        {logoSrc && <span className={`institution-dot ${i.color}`} />}
                        <span>{i.name}</span>
                      </strong>
                      <p>
                        {i.shortName} · {i.city} · {count} {count === 1 ? 'materia' : 'materias'}
                      </p>
                    </div>
                    {isAdmin && (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setEditInstitution(i)}
                        aria-label={`Editar ${i.shortName}`}
                      >
                        <Pencil size={15} />
                      </Button>
                    )}
                    <Button
                      size="sm"
                      onClick={() => {
                        setSelectedInstitution(i.id);
                        setSelectedSubject('');
                        setSelectedTopic('');
                        setEditSubject(null);
                        goTab('subjects');
                      }}
                    >
                      Ver materias
                      <ArrowRight size={14} />
                    </Button>
                  </div>
                );
              })}
            </div>
          </section>
          <section className="admin-card admin-create">
            <div className="admin-card-header">
              <div>
                <span className="eyebrow">
                  {editInstitution ? 'MODO EDICIÓN' : isAdmin ? 'AÑADIR AL CAMPUS' : 'ROL DOCENTE'}
                </span>
                <h2>
                  <Plus size={19} />
                  {editInstitution
                    ? 'Editar institución'
                    : isAdmin
                      ? 'Nueva institución'
                      : 'Instituciones del campus'}
                </h2>
              </div>
            </div>
            {isAdmin ? (
              <form
                key={editInstitution?.id ?? 'new'}
                onSubmit={async (e) => {
                  const input = form(e);
                  const targetId =
                    editInstitution?.id ??
                    (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
                      ? crypto.randomUUID()
                      : `inst-${Date.now()}`);
                  const logoToUpload = instLogoFile;
                  const saved = await mutate(
                    {
                      ...input,
                      color: instColor,
                      action: 'institution',
                      id: targetId,
                    },
                    logoToUpload ? 'Institución guardada. Subiendo logo…' : 'Institución guardada.'
                  );
                  if (saved) {
                    if (logoToUpload) {
                      setBusy(true);
                      try {
                        await uploadLogoFileForInstitution(targetId, logoToUpload);
                        toast.success('Logo institucional guardado.');
                      } catch (err) {
                        toast.error(
                          err instanceof Error
                            ? err.message
                            : 'La institución se guardó, pero falló la subida del logo.'
                        );
                      } finally {
                        setBusy(false);
                      }
                    }
                    setEditInstitution(null);
                    setInstLogoFile(null);
                    setInstLogoPreview(null);
                    setInstColor('blue');
                  }
                }}
              >
                <label>
                  Nombre completo
                  <input
                    name="name"
                    required
                    maxLength={150}
                    defaultValue={editInstitution?.name}
                    placeholder="Nombre de la institución"
                  />
                </label>
                <div className="form-grid">
                  <label>
                    Nombre corto
                    <input
                      name="shortName"
                      required
                      maxLength={35}
                      defaultValue={editInstitution?.shortName}
                      placeholder="Sigla o nombre corto"
                    />
                  </label>
                  <label>
                    Ciudad
                    <input
                      name="city"
                      required
                      maxLength={100}
                      defaultValue={editInstitution?.city}
                      placeholder="Ciudad, país"
                    />
                  </label>
                </div>

                {/* Selector visual ampliado de 12 identificadores institucionales */}
                <div className="space-y-2">
                  <span className="block text-xs font-semibold text-muted-foreground">
                    Identificador visual ({INSTITUTION_COLORS.length} colores)
                  </span>
                  <input type="hidden" name="color" value={instColor} />
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                    {INSTITUTION_COLORS.map((c) => {
                      const active = instColor === c.id;
                      return (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => setInstColor(c.id)}
                          aria-pressed={active}
                          className={`flex items-center gap-2 rounded-lg border px-2.5 py-2 text-left text-xs font-medium transition-all ${
                            active
                              ? 'border-primary bg-primary/15 text-foreground ring-2 ring-primary/40'
                              : 'border-border bg-background/60 text-muted-foreground hover:border-primary/40 hover:text-foreground'
                          }`}
                        >
                          <span
                            className="h-3.5 w-3.5 shrink-0 rounded-full ring-2 ring-white/20"
                            style={{ backgroundColor: c.hex }}
                          />
                          <span className="truncate">{c.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Carga de logo institucional directamente en creación y edición */}
                <div className="space-y-2 rounded-xl border border-dashed border-border bg-background/40 p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
                      <ImageIcon size={14} className="text-primary" />
                      Logo institucional (opcional)
                    </span>
                    {instLogoFile && (
                      <button
                        type="button"
                        onClick={() => {
                          setInstLogoFile(null);
                          setInstLogoPreview(
                            editInstitution ? institutionLogo(editInstitution) : null
                          );
                        }}
                        className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] text-muted-foreground hover:bg-muted hover:text-foreground"
                      >
                        <X size={12} />
                        Quitar archivo
                      </button>
                    )}
                  </div>

                  <div className="flex flex-col items-start gap-3 sm:flex-row sm:items-center">
                    <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-border bg-white p-1.5">
                      {instLogoPreview ? (
                        <img
                          src={instLogoPreview}
                          alt="Vista previa del logo"
                          className="h-full w-full object-contain"
                        />
                      ) : (
                        <Building2 size={22} className="text-slate-400" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1 space-y-1">
                      <input
                        type="file"
                        accept=".png,.jpg,.jpeg,.webp,.svg,image/png,image/jpeg,image/webp,image/svg+xml"
                        onChange={(e) => {
                          const f = e.target.files?.[0] ?? null;
                          if (f && f.size > 2 * 1024 * 1024) {
                            toast.error('El logo debe pesar máximo 2 MB.');
                            e.target.value = '';
                            return;
                          }
                          setInstLogoFile(f);
                        }}
                        className="block w-full text-xs text-muted-foreground file:mr-3 file:rounded-lg file:border-0 file:bg-primary/15 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-primary hover:file:bg-primary/25"
                      />
                      <p className="text-[11px] text-muted-foreground">
                        PNG, JPG, WebP o SVG · hasta 2 MB. Se guardará automáticamente junto con la
                        institución.
                      </p>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <Button disabled={busy}>
                    <Save size={15} />
                    {editInstitution ? 'Actualizar institución' : 'Guardar institución'}
                  </Button>
                  {editInstitution && (
                    <Button type="button" variant="ghost" onClick={() => setEditInstitution(null)}>
                      Cancelar edición
                    </Button>
                  )}
                </div>
              </form>
            ) : (
              <p className="admin-help">
                Tu rol docente te permite gestionar las materias y clases de las instituciones
                existentes. La creación y edición de instituciones está reservada al Administrador.
              </p>
            )}
          </section>
        </div>
      )}
      {activeTab === 'subjects' && (
        <>
          {showInstitutionsTab && (
            <button type="button" className="back-link" onClick={() => goTab('institutions')}>
              <ChevronLeft size={15} />
              Volver a instituciones
            </button>
          )}
          {!currentInstitution ? (
            <div className="admin-card p-8 text-center max-w-lg mx-auto my-8">
              <Building2 size={36} className="mx-auto mb-3 text-muted-foreground opacity-60" />
              <h3 className="text-base font-semibold mb-1">Crea primero una institución</h3>
              <p className="text-xs text-muted-foreground mb-4">
                Las materias se organizan dentro de una institución. Registra una en la pestaña
                Instituciones para comenzar a crear materias.
              </p>
              <Button onClick={() => goTab('institutions')}>
                <Building2 size={14} />
                Ir a Instituciones
              </Button>
            </div>
          ) : (
            <div className="admin-two-columns">
              <section className="admin-card admin-established">
                <div className="admin-card-header">
                  <div>
                    <span className="eyebrow">
                      MATERIAS ESTABLECIDAS · {currentInstitution.shortName}
                    </span>
                    <h2>
                      <BookOpen size={20} />
                      Materias de {currentInstitution.shortName}
                    </h2>
                  </div>
                  <span className="admin-count-badge">
                    {institutionSubjects.length}{' '}
                    {institutionSubjects.length === 1 ? 'materia' : 'materias'}
                  </span>
                </div>
                <p className="admin-help">
                  Selecciona una materia para gestionar únicamente sus temas y clases.
                </p>
                {institutionSubjects.length ? (
                  <div className="admin-list">
                    {institutionSubjects.map((s) => {
                      const lessonCount = data.lessons.filter((l) => l.subjectId === s.id).length;
                      const areaMeta = getSubjectAreaMeta(s.icon);
                      return (
                        <div key={s.id} className={selectedSubject === s.id ? 'is-active' : ''}>
                          <span
                            className="stat-icon"
                            style={{ backgroundColor: areaMeta.softBg, color: areaMeta.accent }}
                            title={areaMeta.label}
                          >
                            <SubjectAreaIcon area={s.icon} size={17} />
                          </span>
                          <div>
                            <strong>{s.name}</strong>
                            <p>
                              {s.code} · {areaMeta.badge} · {s.topics.length}{' '}
                              {s.topics.length === 1 ? 'tema' : 'temas'} · {lessonCount}{' '}
                              {lessonCount === 1 ? 'clase' : 'clases'}
                            </p>
                          </div>
                          <Button variant="outline" size="sm" onClick={() => copyInviteLink(s.id)}>
                            {copiedSubject === s.id ? (
                              <>
                                <Check size={14} />
                                Copiado
                              </>
                            ) : (
                              <>
                                <LinkIcon size={14} />
                                Inscripción
                              </>
                            )}
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setEditSubject(s)}
                            aria-label={`Editar ${s.name}`}
                          >
                            <Pencil size={15} />
                          </Button>
                          {isAdmin && (
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              className="btn-danger-action"
                              aria-label={`Eliminar materia ${s.name}`}
                              title="Eliminar materia y todo su contenido"
                              disabled={busy}
                              onClick={async () => {
                                const msg =
                                  lessonCount > 0
                                    ? `¿Eliminar la materia "${s.name}" (${s.code}) con sus ${s.topics.length} temas y ${lessonCount} clases? Esta acción no se puede deshacer.`
                                    : `¿Eliminar la materia "${s.name}" (${s.code})?`;
                                if (!window.confirm(msg)) return;
                                if (selectedSubject === s.id) {
                                  setSelectedSubject('');
                                  setSelectedTopic('');
                                }
                                if (editSubject?.id === s.id) setEditSubject(null);
                                await mutate(
                                  {
                                    action: 'deleteSubject',
                                    subjectId: s.id,
                                  },
                                  'Materia eliminada.'
                                );
                                await onCatalogChange();
                              }}
                            >
                              <Trash2 size={14} />
                            </Button>
                          )}
                          <Button
                            size="sm"
                            onClick={() => {
                              setSelectedSubject(s.id);
                              setSelectedTopic('');
                              goTab('topics');
                            }}
                          >
                            Ver temas
                            <ArrowRight size={14} />
                          </Button>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <p className="admin-help">
                    Aún no hay materias registradas en {currentInstitution.shortName}. Añade la
                    primera desde el panel derecho.
                  </p>
                )}
              </section>
              <section className="admin-card admin-create">
                <div className="admin-card-header">
                  <div>
                    <span className="eyebrow">
                      {editSubject ? 'MODO EDICIÓN' : 'AÑADIR A ' + currentInstitution.shortName}
                    </span>
                    <h2>
                      <Plus size={19} />
                      {editSubject ? `Editar materia` : `Nueva materia`}
                    </h2>
                  </div>
                </div>
                <form
                  key={editSubject?.id ?? `new-${currentInstitution.id}`}
                  onSubmit={async (e) => {
                    const node = e.currentTarget,
                      input = form(e);
                    if (
                      await mutate(
                        {
                          ...input,
                          action: 'subject',
                          institutionId: currentInstitution.id,
                          id: editSubject?.id,
                        },
                        'Materia guardada. Entra a sus temas para organizar sus clases.'
                      )
                    ) {
                      setEditSubject(null);
                      setSubjectIcon('code');
                      node.reset();
                    }
                  }}
                >
                  <input type="hidden" name="institutionId" value={currentInstitution.id} />
                  <div className="form-grid">
                    <label>
                      Nombre de la materia
                      <input
                        name="name"
                        required
                        maxLength={120}
                        defaultValue={editSubject?.name}
                        placeholder="Ej. Programación en Python"
                      />
                    </label>
                    <label>
                      Código
                      <input
                        name="code"
                        required
                        maxLength={40}
                        defaultValue={editSubject?.code}
                        placeholder="Ej. PROG-01"
                      />
                    </label>
                  </div>

                  {/* Selector visual de 14 áreas temáticas para las materias */}
                  <div className="space-y-2">
                    <span className="block text-xs font-semibold text-muted-foreground">
                      Área visual ({SUBJECT_AREAS.length} áreas)
                    </span>
                    <input type="hidden" name="icon" value={subjectIcon} />
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      {SUBJECT_AREAS.map((area) => {
                        const active = subjectIcon === area.id;
                        return (
                          <button
                            key={area.id}
                            type="button"
                            onClick={() => setSubjectIcon(area.id)}
                            aria-pressed={active}
                            className={`flex items-center gap-2.5 rounded-lg border px-2.5 py-2 text-left text-xs font-medium transition-all ${
                              active
                                ? 'border-primary bg-primary/15 text-foreground ring-2 ring-primary/40'
                                : 'border-border bg-background/60 text-muted-foreground hover:border-primary/40 hover:text-foreground'
                            }`}
                          >
                            <span
                              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md"
                              style={{ backgroundColor: area.softBg, color: area.accent }}
                            >
                              <SubjectAreaIcon area={area.id} size={15} />
                            </span>
                            <span className="truncate">{area.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                  <label>
                    Descripción (opcional)
                    <textarea
                      name="description"
                      maxLength={600}
                      rows={2}
                      defaultValue={editSubject?.description}
                      placeholder="Opcional · qué aprenderán los alumnos en esta materia"
                    />
                  </label>
                  <Button disabled={busy}>
                    <Save size={15} />
                    Guardar materia
                  </Button>
                  {editSubject && (
                    <Button type="button" variant="ghost" onClick={() => setEditSubject(null)}>
                      Cancelar edición
                    </Button>
                  )}
                </form>
              </section>
            </div>
          )}
        </>
      )}
      {activeTab === 'topics' && (
        <>
          {currentInstitution && (
            <button type="button" className="back-link" onClick={() => goTab('subjects')}>
              <ChevronLeft size={15} />
              Volver a materias de {currentInstitution.shortName}
            </button>
          )}
          {!currentSubject ? (
            <div className="admin-card p-8 text-center max-w-lg mx-auto my-8">
              <FolderOpen size={36} className="mx-auto mb-3 text-muted-foreground opacity-60" />
              <h3 className="text-base font-semibold mb-1">Selecciona una materia</h3>
              <p className="text-xs text-muted-foreground mb-4">
                Elige una materia en el selector rápido superior para ver y gestionar sus temas.
              </p>
              <Button onClick={() => goTab('subjects')}>
                <BookOpen size={14} />
                Ir a Materias
              </Button>
            </div>
          ) : (
            <>
              <div className="admin-two-columns">
                <section className="admin-card admin-established admin-topic-manager">
                  <div className="admin-card-header">
                    <div>
                      <span className="eyebrow">TEMAS ESTABLECIDOS · {currentSubject.code}</span>
                      <h2>
                        <FolderOpen size={20} />
                        Temas de {currentSubject.name}
                      </h2>
                    </div>
                    <span className="admin-count-badge">
                      {subjectTopics.length} {subjectTopics.length === 1 ? 'tema' : 'temas'}
                    </span>
                  </div>
                  <p className="admin-help">
                    Selecciona un tema para ver o importar únicamente las clases que pertenecen a
                    ese tema.
                  </p>
                  {subjectTopics.length ? (
                    <div className="topic-chips">
                      {subjectTopics.map((t, i) => {
                        const count = data.lessons.filter(
                          (l) => l.subjectId === currentSubject.id && l.topicId === t.id
                        ).length;
                        return (
                          <form
                            key={t.id}
                            className={`topic-edit ${selectedTopic === t.id ? 'is-active' : ''}`}
                            onSubmit={async (e) => {
                              const input = form(e);
                              await mutate(
                                {
                                  ...input,
                                  action: 'topic',
                                  subjectId: currentSubject.id,
                                  id: t.id,
                                },
                                'Tema actualizado.'
                              );
                            }}
                          >
                            <div className="topic-edit-main">
                              <span className="topic-badge">{String(i + 1).padStart(2, '0')}</span>
                              <input
                                aria-label={`Nombre del tema ${i + 1}`}
                                name="name"
                                required
                                maxLength={120}
                                defaultValue={t.name}
                                className="topic-name-input"
                              />
                              <Button size="sm" variant="outline" disabled={busy}>
                                Guardar
                              </Button>
                            </div>
                            <div className="topic-edit-actions">
                              <div className="topic-reorder-buttons">
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="ghost"
                                  aria-label={`Subir tema ${i + 1}`}
                                  disabled={busy || i === 0}
                                  onClick={() =>
                                    mutate(
                                      {
                                        action: 'moveTopic',
                                        subjectId: currentSubject.id,
                                        topicId: t.id,
                                        direction: 'up',
                                      },
                                      'Orden actualizado.'
                                    )
                                  }
                                >
                                  <ChevronUp size={14} />
                                </Button>
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="ghost"
                                  aria-label={`Bajar tema ${i + 1}`}
                                  disabled={busy || i === subjectTopics.length - 1}
                                  onClick={() =>
                                    mutate(
                                      {
                                        action: 'moveTopic',
                                        subjectId: currentSubject.id,
                                        topicId: t.id,
                                        direction: 'down',
                                      },
                                      'Orden actualizado.'
                                    )
                                  }
                                >
                                  <ChevronDown size={14} />
                                </Button>
                              </div>
                              <Button
                                type="button"
                                size="sm"
                                onClick={() => {
                                  setSelectedTopic(t.id);
                                  setReplace('');
                                  goTab('lessons');
                                }}
                              >
                                Ver clases ({count})<ArrowRight size={14} />
                              </Button>
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                title="Copiar enlace de invitación para este grupo"
                                onClick={() => copyInviteLink(currentSubject.id, t.id)}
                              >
                                {copiedSubject === `${currentSubject.id}-${t.id}` ? (
                                  <>
                                    <Check size={14} className="text-emerald-500" />
                                    <span>Copiado</span>
                                  </>
                                ) : (
                                  <>
                                    <LinkIcon size={14} />
                                    <span>Link del grupo</span>
                                  </>
                                )}
                              </Button>
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                className="btn-danger-action"
                                aria-label={`Eliminar tema ${t.name}`}
                                title="Eliminar tema y sus clases asociadas"
                                disabled={busy}
                                onClick={async () => {
                                  const msg =
                                    count > 0
                                      ? `¿Eliminar el tema "${t.name}" y sus ${count} clase(s) asociada(s)? Esta acción no se puede deshacer.`
                                      : `¿Eliminar el tema "${t.name}"?`;
                                  if (!window.confirm(msg)) return;
                                  if (selectedTopic === t.id) setSelectedTopic('');
                                  await mutate(
                                    {
                                      action: 'deleteTopic',
                                      subjectId: currentSubject.id,
                                      topicId: t.id,
                                    },
                                    'Tema eliminado.'
                                  );
                                  await onCatalogChange();
                                }}
                              >
                                <Trash2 size={14} />
                              </Button>
                            </div>
                          </form>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="admin-help">
                      Esta materia aún no tiene temas. Añade el primer tema desde el panel derecho.
                    </p>
                  )}
                </section>
                <section className="admin-card admin-create">
                  <div className="admin-card-header">
                    <div>
                      <span className="eyebrow">AÑADIR A {currentSubject.code}</span>
                      <h2>
                        <Plus size={19} />
                        Nuevo tema
                      </h2>
                    </div>
                  </div>
                  <p className="admin-help">
                    Organiza las unidades o módulos temáticos de {currentSubject.name}.
                  </p>
                  <form
                    onSubmit={async (e) => {
                      const node = e.currentTarget,
                        input = form(e);
                      if (
                        await mutate(
                          { ...input, action: 'topic', subjectId: currentSubject.id },
                          'Tema creado.'
                        )
                      )
                        node.reset();
                    }}
                  >
                    <label>
                      Nombre del tema
                      <input
                        name="name"
                        required
                        maxLength={120}
                        placeholder="Ej. Funciones y estructuras de datos"
                      />
                    </label>
                    <Button disabled={busy}>
                      <Plus size={15} />
                      Añadir tema
                    </Button>
                  </form>
                </section>
              </div>
              <section className="admin-card mt-6">
                <div className="admin-card-header">
                  <div>
                    <span className="eyebrow">COHORTES Y TURNOS · {currentSubject.code}</span>
                    <h2>
                      <Users size={20} />
                      Grupos de {currentSubject.name}
                    </h2>
                  </div>
                  <span className="admin-count-badge">
                    {(data?.groups ?? []).filter((g) => g.subjectId === currentSubject.id).length}{' '}
                    {(data?.groups ?? []).filter((g) => g.subjectId === currentSubject.id)
                      .length === 1
                      ? 'grupo'
                      : 'grupos'}
                  </span>
                </div>
                <p className="admin-help">
                  Crea diferentes grupos o turnos para una misma materia. Podrás liberar contenidos
                  a ritmos diferentes y compartir enlaces de inscripción directos para cada grupo
                  sin duplicar clases.
                </p>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
                  {(data?.groups ?? [])
                    .filter((g) => g.subjectId === currentSubject.id)
                    .map((grp) => {
                      const isEditing = editingGroupId === grp.id;
                      return (
                        <div
                          key={grp.id}
                          className="p-3.5 rounded-lg border bg-card text-card-foreground flex flex-col justify-between gap-3 shadow-xs"
                        >
                          <div className="flex items-center justify-between gap-2">
                            {isEditing ? (
                              <form
                                className="flex items-center gap-2 flex-1"
                                onSubmit={async (e) => {
                                  e.preventDefault();
                                  if (!editingGroupName.trim()) return;
                                  await mutate(
                                    {
                                      action: 'renameGroup',
                                      groupId: grp.id,
                                      name: editingGroupName.trim(),
                                    },
                                    'Grupo renombrado.'
                                  );
                                  setEditingGroupId(null);
                                }}
                              >
                                <input
                                  autoFocus
                                  value={editingGroupName}
                                  onChange={(e) => setEditingGroupName(e.target.value)}
                                  className="text-xs p-1.5 rounded border flex-1"
                                />
                                <Button size="sm" type="submit" disabled={busy}>
                                  Guardar
                                </Button>
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  type="button"
                                  onClick={() => setEditingGroupId(null)}
                                >
                                  Cancelar
                                </Button>
                              </form>
                            ) : (
                              <div className="flex items-center gap-2">
                                <span className="font-semibold text-sm">{grp.name}</span>
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  className="h-6 w-6 p-0 text-muted-foreground hover:text-foreground"
                                  onClick={() => {
                                    setEditingGroupId(grp.id);
                                    setEditingGroupName(grp.name);
                                  }}
                                  title="Renombrar grupo"
                                >
                                  <Edit3 size={12} />
                                </Button>
                              </div>
                            )}
                            <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-primary/10 text-primary">
                              {grp.memberCount ?? 0} {grp.memberCount === 1 ? 'alumno' : 'alumnos'}
                            </span>
                          </div>

                          <div className="flex items-center justify-between pt-2 border-t text-xs gap-2">
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              className="gap-1.5 text-xs h-7"
                              onClick={() => copyInviteLink(currentSubject.id, undefined, grp.id)}
                              title="Copiar enlace de inscripción directo a este grupo"
                            >
                              {copiedSubject === `${currentSubject.id}-g-${grp.id}` ? (
                                <>
                                  <Check size={12} className="text-emerald-500" />
                                  <span>Copiado</span>
                                </>
                              ) : (
                                <>
                                  <LinkIcon size={12} />
                                  <span>Link de este grupo</span>
                                </>
                              )}
                            </Button>
                            <Button
                              type="button"
                              size="sm"
                              variant="ghost"
                              className="h-7 text-xs text-destructive hover:bg-destructive/10"
                              disabled={busy}
                              onClick={async () => {
                                if (
                                  !window.confirm(
                                    `¿Eliminar el grupo «${grp.name}»? Los alumnos inscritos volverán al estado general de la materia.`
                                  )
                                )
                                  return;
                                await mutate(
                                  { action: 'deleteGroup', groupId: grp.id },
                                  'Grupo eliminado.'
                                );
                                if (selectedGroupFilter === grp.id) setSelectedGroupFilter('');
                              }}
                              title="Eliminar grupo"
                            >
                              <Trash2 size={13} />
                            </Button>
                          </div>
                        </div>
                      );
                    })}
                </div>

                <form
                  className="flex items-center gap-3 max-w-md"
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (!newGroupName.trim()) return;
                    await mutate(
                      {
                        action: 'createGroup',
                        subjectId: currentSubject.id,
                        name: newGroupName.trim(),
                      },
                      'Grupo creado.'
                    );
                    setNewGroupName('');
                  }}
                >
                  <input
                    value={newGroupName}
                    onChange={(e) => setNewGroupName(e.target.value)}
                    placeholder="Nuevo grupo (ej. Grupo 01 - Diurno)"
                    className="text-xs p-2 rounded border flex-1"
                    required
                  />
                  <Button size="sm" type="submit" disabled={busy || !newGroupName.trim()}>
                    <Plus size={14} /> Crear grupo
                  </Button>
                </form>
              </section>
            </>
          )}
        </>
      )}
      {activeTab === 'lessons' && (
        <>
          {currentSubject && (
            <button type="button" className="back-link" onClick={() => goTab('topics')}>
              <ChevronLeft size={15} />
              Volver a temas de {currentSubject.name}
            </button>
          )}
          {!currentSubject || !currentTopic ? (
            <div className="admin-card p-8 text-center max-w-lg mx-auto my-8">
              <Layers3 size={36} className="mx-auto mb-3 text-muted-foreground opacity-60" />
              <h3 className="text-base font-semibold mb-1">
                {!currentSubject ? 'Selecciona una materia' : 'Materia sin temas'}
              </h3>
              <p className="text-xs text-muted-foreground mb-4">
                {!currentSubject
                  ? 'Elige una materia en el selector rápido superior para ver y gestionar sus clases.'
                  : `La materia «${currentSubject.name}» aún no tiene temas creados. Añade un tema primero para poder registrar clases.`}
              </p>
              <Button onClick={() => goTab(!currentSubject ? 'subjects' : 'topics')}>
                {!currentSubject ? <BookOpen size={14} /> : <FolderOpen size={14} />}
                {!currentSubject ? 'Ir a Materias' : 'Crear un tema'}
              </Button>
            </div>
          ) : (
            <div className="admin-two-columns">
              <section className="admin-card admin-established">
                <div className="admin-card-header">
                  <div>
                    <span className="eyebrow">
                      {currentInstitution?.shortName} · {currentSubject.code}
                    </span>
                    <h2>
                      <Layers3 size={20} />
                      Clases de «{currentTopic.name}»
                    </h2>
                  </div>
                  <span className="admin-count-badge">
                    {topicLessons.length} {topicLessons.length === 1 ? 'clase' : 'clases'}
                  </span>
                </div>
                <p className="admin-help">
                  Revisa la vista previa, reprocesa recursos o publica las clases construidas en
                  este tema. Puedes programar liberaciones asíncronas seleccionando una cohorte o
                  grupo.
                </p>

                {/* Barra de selección de Cohorte / Grupo para liberación asíncrona */}
                {(() => {
                  const subjectGroups = (data?.groups ?? []).filter(
                    (g) => g.subjectId === currentSubject.id
                  );
                  if (subjectGroups.length === 0) return null;
                  return (
                    <div className="flex items-center gap-2 flex-wrap mb-4 p-2 bg-muted/40 rounded-lg border">
                      <span className="text-xs font-semibold text-muted-foreground mr-1 flex items-center gap-1.5">
                        <Users size={14} /> Cohorte / Grupo:
                      </span>
                      <button
                        type="button"
                        onClick={() => setSelectedGroupFilter('')}
                        className={`px-3 py-1 text-xs rounded-md font-medium transition-colors cursor-pointer ${
                          selectedGroupFilter === ''
                            ? 'bg-primary text-primary-foreground shadow-sm'
                            : 'hover:bg-muted text-muted-foreground'
                        }`}
                      >
                        Vista General (Todos)
                      </button>
                      {subjectGroups.map((g) => (
                        <button
                          key={g.id}
                          type="button"
                          onClick={() => setSelectedGroupFilter(g.id)}
                          className={`px-3 py-1 text-xs rounded-md font-medium transition-colors cursor-pointer ${
                            selectedGroupFilter === g.id
                              ? 'bg-primary text-primary-foreground shadow-sm'
                              : 'hover:bg-muted text-muted-foreground'
                          }`}
                        >
                          {g.name} ({g.memberCount ?? 0})
                        </button>
                      ))}
                    </div>
                  );
                })()}

                {topicLessons.length ? (
                  <div className="admin-lesson-list">
                    {topicLessons.map((l, index) => {
                      const subjectGroups = (data?.groups ?? []).filter(
                        (g) => g.subjectId === currentSubject.id
                      );
                      const activeGroup = subjectGroups.find((g) => g.id === selectedGroupFilter);
                      const groupRelease = selectedGroupFilter
                        ? (data?.groupLessonReleases ?? []).find(
                            (r) => r.groupId === selectedGroupFilter && r.lessonId === l.id
                          )
                        : null;
                      const isCustomGroup = Boolean(
                        groupRelease &&
                        (groupRelease.status !== 'inherit' || groupRelease.publishAt)
                      );
                      const effectiveStatus =
                        groupRelease && groupRelease.status !== 'inherit'
                          ? groupRelease.status
                          : l.status;
                      const effectivePublishAt =
                        groupRelease?.publishAt !== undefined
                          ? groupRelease.publishAt
                          : l.publishAt;
                      const isScheduled =
                        Boolean(effectivePublishAt) &&
                        new Date(effectivePublishAt!).getTime() > Date.now();

                      const isDragging = draggedLessonId === l.id;
                      const isDragOver = dragOverLessonId === l.id;
                      return (
                        <article
                          key={l.id}
                          draggable={!busy}
                          onDragStart={(e) => {
                            e.dataTransfer.setData('text/plain', l.id);
                            e.dataTransfer.effectAllowed = 'move';
                            setDraggedLessonId(l.id);
                          }}
                          onDragOver={(e) => {
                            e.preventDefault();
                            e.dataTransfer.dropEffect = 'move';
                            if (dragOverLessonId !== l.id) {
                              setDragOverLessonId(l.id);
                            }
                          }}
                          onDragLeave={() => {
                            if (dragOverLessonId === l.id) {
                              setDragOverLessonId(null);
                            }
                          }}
                          onDrop={async (e) => {
                            e.preventDefault();
                            setDragOverLessonId(null);
                            setDraggedLessonId(null);
                            const sourceId =
                              e.dataTransfer.getData('text/plain') || draggedLessonId;
                            if (!sourceId || sourceId === l.id) return;
                            const sourceIdx = topicLessons.findIndex((x) => x.id === sourceId);
                            const targetIdx = topicLessons.findIndex((x) => x.id === l.id);
                            if (sourceIdx === -1 || targetIdx === -1 || sourceIdx === targetIdx)
                              return;
                            const reordered = [...topicLessons];
                            const [moved] = reordered.splice(sourceIdx, 1);
                            reordered.splice(targetIdx, 0, moved);
                            await mutate(
                              {
                                action: 'reorderLessons',
                                lessonIds: reordered.map((item) => item.id),
                              },
                              'Orden de clases actualizado.'
                            );
                          }}
                          onDragEnd={() => {
                            setDraggedLessonId(null);
                            setDragOverLessonId(null);
                          }}
                          style={{
                            opacity: isDragging ? 0.4 : 1,
                            borderTop: isDragOver ? '3px solid #2563eb' : undefined,
                            transition: 'opacity 0.15s ease, border-color 0.15s ease',
                          }}
                        >
                          <div className="admin-lesson-heading">
                            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                              <div
                                style={{
                                  cursor: 'grab',
                                  color: 'var(--muted)',
                                  display: 'flex',
                                  alignItems: 'center',
                                  padding: '4px 2px',
                                  flexShrink: 0,
                                }}
                                title="Arrastra para reordenar esta clase"
                              >
                                <GripVertical size={18} />
                              </div>
                              <div>
                                <div className="flex items-center gap-2 flex-wrap mb-1">
                                  {selectedGroupFilter && activeGroup ? (
                                    <>
                                      <span
                                        className={`status-badge ${effectiveStatus} ${
                                          isScheduled
                                            ? 'bg-amber-100 text-amber-900 border-amber-300'
                                            : ''
                                        }`}
                                      >
                                        <Users size={11} className="inline mr-1" />
                                        {activeGroup.name}:{' '}
                                        {isScheduled
                                          ? `Programada (${new Date(
                                              effectivePublishAt!
                                            ).toLocaleDateString('es-ES', {
                                              day: 'numeric',
                                              month: 'short',
                                              hour: '2-digit',
                                              minute: '2-digit',
                                            })})`
                                          : effectiveStatus === 'published'
                                            ? 'Publicada'
                                            : 'Borrador'}
                                      </span>
                                      {!isCustomGroup && (
                                        <span className="text-[11px] text-muted-foreground italic">
                                          (Hereda regla general)
                                        </span>
                                      )}
                                    </>
                                  ) : isScheduled ? (
                                    <span className="status-badge draft bg-amber-100 text-amber-900 dark:bg-amber-950/40 dark:text-amber-300 border border-amber-300 dark:border-amber-800">
                                      <Clock size={12} className="inline mr-1" />
                                      Programada:{' '}
                                      {new Date(l.publishAt!).toLocaleDateString('es-ES', {
                                        day: 'numeric',
                                        month: 'short',
                                        hour: '2-digit',
                                        minute: '2-digit',
                                      })}
                                    </span>
                                  ) : (
                                    <span className={`status-badge ${l.status}`}>
                                      {l.status === 'published' ? 'Publicada' : 'Borrador'}
                                    </span>
                                  )}
                                </div>
                                <h3>{l.title}</h3>
                                <p>
                                  {l.subtitle ? `${l.subtitle} · ` : ''}
                                  {l.frames} bloques · Versión {l.revision}
                                </p>
                              </div>
                            </div>
                            <div
                              style={{
                                display: 'flex',
                                gap: '6px',
                                flexWrap: 'wrap',
                                alignItems: 'center',
                              }}
                            >
                              <div className="flex items-center border rounded bg-background p-0.5 mr-1">
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="sm"
                                  disabled={busy || index === 0}
                                  onClick={() =>
                                    mutate(
                                      { action: 'moveLesson', lessonId: l.id, direction: 'up' },
                                      'Clase movida hacia arriba.'
                                    )
                                  }
                                  title="Subir clase"
                                  className="h-7 w-7 p-0"
                                >
                                  <ChevronUp size={14} />
                                </Button>
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="sm"
                                  disabled={busy || index === topicLessons.length - 1}
                                  onClick={() =>
                                    mutate(
                                      { action: 'moveLesson', lessonId: l.id, direction: 'down' },
                                      'Clase movida hacia abajo.'
                                    )
                                  }
                                  title="Bajar clase"
                                  className="h-7 w-7 p-0"
                                >
                                  <ChevronDown size={14} />
                                </Button>
                              </div>
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => {
                                  if (onPreviewLesson) {
                                    onPreviewLesson(l.id);
                                  } else {
                                    window.location.href = `/?class=${l.id}`;
                                  }
                                }}
                                title="Previsualizar clase en esta pestaña"
                              >
                                <Eye size={14} />
                                Vista previa
                              </Button>
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={async () => {
                                  try {
                                    setBusy(true);
                                    const res = await fetch(
                                      `/api/catalog/lessons/${encodeURIComponent(l.id)}`,
                                      { cache: 'no-store' }
                                    );
                                    if (!res.ok) {
                                      throw new Error(
                                        'No se pudo cargar el contenido de la clase.'
                                      );
                                    }
                                    const full = await res.json();
                                    setEditingLesson({
                                      lessonId: l.id,
                                      title: full.title,
                                      subtitle: full.subtitle || '',
                                      frames: full.frames || [],
                                      subjectId: currentSubject.id,
                                      topicId: currentTopic.id,
                                      topicName: currentTopic.name,
                                    });
                                  } catch (err) {
                                    toast.error(
                                      err instanceof Error
                                        ? err.message
                                        : 'Error al cargar la clase para edición.'
                                    );
                                  } finally {
                                    setBusy(false);
                                  }
                                }}
                                title="Editar diapositivas, textos y diagramas en vivo"
                              >
                                <Edit3 size={14} />
                                Editar
                              </Button>
                            </div>
                          </div>
                          {l.diagnostics.length > 0 && (
                            <details className="review-warnings">
                              <summary>
                                <AlertTriangle size={14} />
                                {l.diagnostics.length} avisos de importación
                              </summary>
                              {l.diagnostics.map((d, i) => (
                                <p key={i}>{d}</p>
                              ))}
                            </details>
                          )}
                          <div className="publication-actions">
                            {selectedGroupFilter && activeGroup ? (
                              <>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  disabled={busy}
                                  onClick={() => {
                                    if (
                                      schedulingGroupRelease?.lessonId === l.id &&
                                      schedulingGroupRelease?.groupId === selectedGroupFilter
                                    ) {
                                      setSchedulingGroupRelease(null);
                                    } else {
                                      setSchedulingGroupRelease({
                                        groupId: selectedGroupFilter,
                                        lessonId: l.id,
                                      });
                                      setGroupScheduleDate(
                                        effectivePublishAt
                                          ? toLocalDateTimeInput(effectivePublishAt)
                                          : new Date(Date.now() + 86400000)
                                              .toISOString()
                                              .slice(0, 16)
                                      );
                                    }
                                  }}
                                  title={`Programar fecha de publicación solo para ${activeGroup.name}`}
                                >
                                  <Calendar size={14} />
                                  {effectivePublishAt ? 'Cambiar fecha grupo' : 'Programar fecha'}
                                </Button>
                                {effectiveStatus === 'published' ? (
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    disabled={busy}
                                    onClick={() =>
                                      mutate(
                                        {
                                          action: 'setGroupLessonRelease',
                                          groupId: selectedGroupFilter,
                                          lessonId: l.id,
                                          status: 'draft',
                                          publishAt: null,
                                        },
                                        `Clase retenida en borrador para ${activeGroup.name}.`
                                      )
                                    }
                                  >
                                    Borrador para {activeGroup.name}
                                  </Button>
                                ) : (
                                  <Button
                                    size="sm"
                                    disabled={busy}
                                    onClick={() =>
                                      mutate(
                                        {
                                          action: 'setGroupLessonRelease',
                                          groupId: selectedGroupFilter,
                                          lessonId: l.id,
                                          status: 'published',
                                          publishAt: null,
                                        },
                                        `Clase liberada y publicada para ${activeGroup.name}.`
                                      )
                                    }
                                  >
                                    <Globe size={14} />
                                    Publicar para {activeGroup.name}
                                  </Button>
                                )}
                                {isCustomGroup && (
                                  <Button
                                    size="sm"
                                    variant="ghost"
                                    disabled={busy}
                                    onClick={() =>
                                      mutate(
                                        {
                                          action: 'setGroupLessonRelease',
                                          groupId: selectedGroupFilter,
                                          lessonId: l.id,
                                          status: 'inherit',
                                          publishAt: null,
                                        },
                                        'Regla de grupo restablecida a la general.'
                                      )
                                    }
                                    title="Quitar regla personalizada de este grupo y seguir la regla general de la clase"
                                  >
                                    <RotateCcw size={13} />
                                    Heredar regla general
                                  </Button>
                                )}
                              </>
                            ) : (
                              <>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  disabled={busy}
                                  onClick={() => {
                                    if (schedulingLessonId === l.id) {
                                      setSchedulingLessonId(null);
                                    } else {
                                      setSchedulingLessonId(l.id);
                                      setScheduleDate(
                                        l.publishAt
                                          ? toLocalDateTimeInput(l.publishAt)
                                          : new Date(Date.now() + 86400000)
                                              .toISOString()
                                              .slice(0, 16)
                                      );
                                    }
                                  }}
                                  title="Programar fecha y hora para publicación automática general"
                                >
                                  <Calendar size={14} />
                                  {l.publishAt ? 'Cambiar fecha' : 'Programar fecha'}
                                </Button>
                                {l.reviewed !== l.revision ? (
                                  <>
                                    <label className="checkbox-label">
                                      <input
                                        type="checkbox"
                                        checked={!!review[l.id]}
                                        onChange={(e) =>
                                          setReview((v) => ({ ...v, [l.id]: e.target.checked }))
                                        }
                                      />
                                      He revisado la vista previa y los avisos
                                    </label>
                                    <Button
                                      size="sm"
                                      variant="outline"
                                      disabled={busy || !review[l.id]}
                                      onClick={() =>
                                        mutate(
                                          {
                                            action: 'review',
                                            lessonId: l.id,
                                            acknowledged: review[l.id],
                                          },
                                          'Revisión completada. Ya puedes publicar la clase.'
                                        )
                                      }
                                    >
                                      <CheckCircle2 size={14} />
                                      Completar revisión
                                    </Button>
                                  </>
                                ) : (
                                  <span className="reviewed-label">
                                    <CheckCircle2 size={14} />
                                    Versión revisada
                                  </span>
                                )}
                                {l.status === 'published' ? (
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    disabled={busy}
                                    onClick={() =>
                                      mutate(
                                        { action: 'unpublish', lessonId: l.id },
                                        'Clase retirada de la vista del alumno.'
                                      )
                                    }
                                  >
                                    Volver a borrador
                                  </Button>
                                ) : (
                                  <Button
                                    size="sm"
                                    disabled={busy || l.reviewed !== l.revision}
                                    onClick={() =>
                                      mutate(
                                        { action: 'publish', lessonId: l.id },
                                        'Clase publicada para los alumnos asignados a la materia.'
                                      )
                                    }
                                  >
                                    <Globe size={14} />
                                    Publicar clase
                                  </Button>
                                )}
                              </>
                            )}
                            <Button
                              size="sm"
                              variant="outline"
                              className="btn-danger-action"
                              disabled={busy}
                              onClick={() => {
                                if (
                                  window.confirm(
                                    `¿Seguro que deseas eliminar la clase «${l.title}»? Esta acción no se puede deshacer.`
                                  )
                                ) {
                                  mutate(
                                    { action: 'deleteLesson', lessonId: l.id },
                                    'Clase eliminada correctamente.'
                                  );
                                }
                              }}
                            >
                              <Trash2 size={14} />
                              Eliminar clase
                            </Button>
                          </div>
                          {selectedGroupFilter &&
                            schedulingGroupRelease?.lessonId === l.id &&
                            schedulingGroupRelease?.groupId === selectedGroupFilter && (
                              <div className="schedule-panel mt-3 p-3 bg-muted/40 rounded border flex items-center gap-3 flex-wrap">
                                <span className="text-xs font-semibold">
                                  Fecha y hora de liberación para {activeGroup?.name}:
                                </span>
                                <input
                                  type="datetime-local"
                                  value={groupScheduleDate}
                                  onChange={(e) => setGroupScheduleDate(e.target.value)}
                                  className="text-xs p-1.5 rounded border bg-background"
                                />
                                <Button
                                  size="sm"
                                  disabled={busy || !groupScheduleDate}
                                  onClick={async () => {
                                    await mutate(
                                      {
                                        action: 'setGroupLessonRelease',
                                        groupId: selectedGroupFilter,
                                        lessonId: l.id,
                                        status: 'published',
                                        publishAt: new Date(groupScheduleDate).toISOString(),
                                      },
                                      `Clase programada para ${activeGroup?.name}.`
                                    );
                                    setSchedulingGroupRelease(null);
                                  }}
                                >
                                  Guardar programación de grupo
                                </Button>
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  onClick={() => setSchedulingGroupRelease(null)}
                                >
                                  Cancelar
                                </Button>
                              </div>
                            )}
                          {schedulingLessonId === l.id && (
                            <div className="mt-3 p-3 rounded bg-stone-50 dark:bg-stone-900 border border-stone-200 dark:border-stone-800 text-xs flex flex-wrap items-center gap-2">
                              <span className="font-semibold flex items-center gap-1.5 text-foreground">
                                <Calendar size={14} className="text-primary" />
                                Publicar automáticamente el:
                              </span>
                              <input
                                type="datetime-local"
                                className="p-1.5 text-xs rounded border bg-background"
                                value={scheduleDate}
                                onChange={(e) => setScheduleDate(e.target.value)}
                              />
                              <Button
                                size="sm"
                                disabled={busy || !scheduleDate}
                                onClick={async () => {
                                  const ok = await mutate(
                                    {
                                      action: 'setLessonPublishDate',
                                      lessonId: l.id,
                                      publishAt: new Date(scheduleDate).toISOString(),
                                    },
                                    'Fecha de publicación programada guardada con éxito.'
                                  );
                                  if (ok) setSchedulingLessonId(null);
                                }}
                              >
                                Guardar fecha
                              </Button>
                              {l.publishAt && (
                                <Button
                                  size="sm"
                                  variant="outline"
                                  disabled={busy}
                                  onClick={async () => {
                                    const ok = await mutate(
                                      {
                                        action: 'setLessonPublishDate',
                                        lessonId: l.id,
                                        publishAt: null,
                                      },
                                      'Programación por fecha cancelada.'
                                    );
                                    if (ok) setSchedulingLessonId(null);
                                  }}
                                >
                                  Quitar fecha
                                </Button>
                              )}
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => setSchedulingLessonId(null)}
                              >
                                Cancelar
                              </Button>
                            </div>
                          )}
                        </article>
                      );
                    })}
                  </div>
                ) : (
                  <p className="admin-help">
                    Aún no hay clases en este tema. Importa un archivo .tex desde el panel derecho
                    para crear la primera clase.
                  </p>
                )}
              </section>
              <section className="admin-card admin-create">
                <div className="admin-card-header">
                  <div>
                    <span className="eyebrow">
                      AÑADIR O ACTUALIZAR EN «{currentTopic.name.toUpperCase()}»
                    </span>
                    <h2>
                      <Upload size={19} />
                      Gestión de clase
                    </h2>
                  </div>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                  <div
                    style={{
                      background: 'rgba(37, 99, 235, 0.08)',
                      border: '1px solid rgba(37, 99, 235, 0.25)',
                      borderRadius: '8px',
                      padding: '12px 14px',
                      fontSize: '11px',
                      lineHeight: 1.6,
                    }}
                  >
                    <strong
                      style={{
                        color: '#60a5fa',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '5px',
                        marginBottom: '4px',
                      }}
                    >
                      <Sparkles size={14} /> Flujo sin errores de diagramas ni rutas:
                    </strong>
                    <ol style={{ margin: '4px 0 10px 16px', padding: 0 }}>
                      <li>
                        Exporta tu .tex localmente con el script de Python (convierte TikZ a SVG
                        nativo).
                      </li>
                      <li>
                        Sube aquí el <strong>clase.json</strong> generado para previsualizarlo y
                        retocarlo en vivo.
                      </li>
                    </ol>
                    <a
                      href="/tools/export_lesson.py"
                      download="export_lesson.py"
                      className="ui-button"
                      data-variant="outline"
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '6px',
                        padding: '6px 12px',
                        fontSize: '11px',
                        fontWeight: 600,
                        textDecoration: 'none',
                      }}
                    >
                      <Download size={13} /> Descargar exportador local (export_lesson.py)
                    </a>
                  </div>

                  {topicLessons.length > 0 && (
                    <label>
                      Destino de la clase
                      <select
                        name="lessonId"
                        value={replace}
                        onChange={(e) => setReplace(e.target.value)}
                      >
                        <option value="">Crear nueva clase en este tema</option>
                        {topicLessons.map((l) => (
                          <option key={l.id} value={l.id}>
                            Actualizar: {l.title}
                          </option>
                        ))}
                      </select>
                    </label>
                  )}

                  <label>
                    Subir archivo clase.json o paquete .zip
                    <input
                      type="file"
                      accept=".json,.zip,application/zip"
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        try {
                          let jsonContent = '';
                          if (file.name.endsWith('.zip')) {
                            const zip = await JSZip.loadAsync(file);
                            const claseFile =
                              zip.file('clase.json') || zip.file(/(?:^|\/)clase\.json$/)[0];
                            const docFile =
                              zip.file('document.json') || zip.file(/(?:^|\/)document\.json$/)[0];
                            if (claseFile) {
                              jsonContent = await claseFile.async('text');
                            } else if (docFile) {
                              jsonContent = await docFile.async('text');
                            } else {
                              throw new Error(
                                'El archivo ZIP no contiene "clase.json" ni "document.json".'
                              );
                            }
                          } else {
                            jsonContent = await file.text();
                          }
                          const json = JSON.parse(jsonContent);
                          let frames = json.frames;
                          if (
                            (!frames || !Array.isArray(frames)) &&
                            Array.isArray(json.structure)
                          ) {
                            // Compatibilidad nativa con d3im3r-class v2 (document.json)
                            frames = [];
                            const inlineToText = (inlines: any[]): string =>
                              inlines
                                .map((node) => {
                                  if (node.type === 'text') return node.value || '';
                                  if (node.type === 'code_inline')
                                    return `\`${node.children ? inlineToText(node.children) : node.value || ''}\``;
                                  if (node.type === 'strong') {
                                    const inner = inlineToText(node.children || []).trim();
                                    return inner ? `**${inner}**` : '';
                                  }
                                  if (node.type === 'emphasis') {
                                    const inner = inlineToText(node.children || []).trim();
                                    return inner ? `*${inner}*` : '';
                                  }
                                  if (node.type === 'math_inline') return `$${node.latex || ''}$`;
                                  if (node.type === 'line_break') return '\n';
                                  return node.value || '';
                                })
                                .join('');

                            const convertBlock = (b: any): any => {
                              if (b.type === 'paragraph')
                                return { type: 'text', content: inlineToText(b.children || []) };
                              if (b.type === 'code')
                                return {
                                  type: 'code',
                                  language: b.language || 'text',
                                  content: b.value || '',
                                };
                              if (b.type === 'math')
                                return { type: 'math', content: b.latex || '' };
                              if (b.type === 'academic_block')
                                return {
                                  type: 'callout',
                                  variant: b.variant || 'idea',
                                  title: b.title || '',
                                  children: (b.children || []).map(convertBlock).filter(Boolean),
                                };
                              if (b.type === 'figure')
                                return {
                                  type: 'diagram',
                                  asset: b.assetId ? `assets/${b.assetId}.svg` : '',
                                  content: '',
                                };
                              if (b.type === 'list')
                                return {
                                  type: 'list',
                                  variant: b.variant || 'itemize',
                                  items: (b.items || []).map((it: any) =>
                                    (it.blocks || []).map(convertBlock).filter(Boolean)
                                  ),
                                };
                              if (b.type === 'table')
                                return {
                                  type: 'table',
                                  rows: (b.rows || []).map((row: any[]) =>
                                    row.map((cell: any) =>
                                      (cell.children || [])
                                        .map((c: any) => inlineToText(c.children || []))
                                        .join(' ')
                                    )
                                  ),
                                };
                              return null;
                            };

                            for (const sec of json.structure) {
                              const secTitle = sec.title || 'General';
                              const processChild = (child: any, parentTitle: string) => {
                                if (child.type === 'frame') {
                                  frames.push({
                                    id: child.id || `frame-${frames.length + 1}`,
                                    title: child.title || '',
                                    section: parentTitle,
                                    line: child.sourceLine || 1,
                                    blocks: (child.blocks || []).map(convertBlock).filter(Boolean),
                                  });
                                } else if (
                                  child.type === 'subsection' &&
                                  Array.isArray(child.children)
                                ) {
                                  for (const sub of child.children) {
                                    processChild(sub, child.title || parentTitle);
                                  }
                                }
                              };
                              if (Array.isArray(sec.children)) {
                                for (const child of sec.children) {
                                  processChild(child, secTitle);
                                }
                              }
                            }
                          }

                          if (!frames || !Array.isArray(frames)) {
                            throw new Error(
                              'El archivo JSON no tiene una estructura de clase válida (se esperaba arreglo "frames" o "structure").'
                            );
                          }
                          setEditingLesson({
                            lessonId: replace || undefined,
                            title: json.title || 'Nueva clase',
                            subtitle: json.subtitle || json.metadata?.subtitle || '',
                            frames: frames,
                            subjectId: currentSubject.id,
                            topicId: currentTopic.id,
                            topicName: currentTopic.name,
                          });
                          toast.success(
                            `Clase cargada: ${frames.length} diapositivas listas para previsualizar y editar.`
                          );
                          e.target.value = '';
                        } catch (err) {
                          toast.error(
                            err instanceof Error ? err.message : 'Error al procesar el archivo.'
                          );
                        }
                      }}
                    />
                    <small>
                      Se abrirá de inmediato la ventana de edición y previsualización en vivo.
                    </small>
                  </label>

                  <div
                    style={{
                      textAlign: 'center',
                      margin: '4px 0',
                      fontSize: '11px',
                      color: 'var(--muted)',
                    }}
                  >
                    — o —
                  </div>

                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      setEditingLesson({
                        lessonId: replace || undefined,
                        title: 'Nueva clase interactiva',
                        subtitle: '',
                        frames: [
                          {
                            id: 'frame-1',
                            title: 'Introducción',
                            section: currentTopic.name,
                            line: 1,
                            blocks: [
                              {
                                type: 'text',
                                content: 'Escribe aquí el contenido introductorio de la clase...',
                              },
                            ],
                          },
                        ],
                        subjectId: currentSubject.id,
                        topicId: currentTopic.id,
                        topicName: currentTopic.name,
                      });
                    }}
                    style={{ gap: '6px' }}
                  >
                    <Plus size={14} />
                    Crear clase desde cero en el editor
                  </Button>
                </div>
              </section>
            </div>
          )}
        </>
      )}
      {activeTab === 'students' && (
        <div className="admin-two-columns">
          <section className="admin-card admin-established">
            <div className="admin-card-header">
              <div>
                <span className="eyebrow">COMUNIDAD ESTABLECIDA</span>
                <h2>
                  <Users size={20} />
                  Alumnos y asignaciones
                </h2>
              </div>
              <span className="admin-count-badge">
                {hasActiveStudentFilters
                  ? `${filteredStudents.length} de ${students.length}`
                  : `${students.length} ${students.length === 1 ? 'alumno' : 'alumnos'}`}
              </span>
            </div>

            {/* Barra de discretización y filtros para evitar listados largos */}
            <div className="mb-4 rounded-xl border border-border bg-background/50 p-3.5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-foreground">
                  <Filter size={13} className="text-primary" />
                  Filtrar y organizar alumnos
                </span>
                <div className="flex items-center gap-2">
                  {studentBuckets.length > 1 && (
                    <button
                      type="button"
                      onClick={() => {
                        const allCollapsed = studentBuckets.every((b) => collapsedBuckets[b.id]);
                        if (allCollapsed) {
                          setCollapsedBuckets({});
                        } else {
                          const next: Record<string, boolean> = {};
                          for (const b of studentBuckets) next[b.id] = true;
                          setCollapsedBuckets(next);
                        }
                      }}
                      className="text-[11px] font-medium text-muted-foreground hover:text-foreground underline-offset-2 hover:underline"
                    >
                      {studentBuckets.every((b) => collapsedBuckets[b.id])
                        ? 'Expandir secciones'
                        : 'Colapsar secciones'}
                    </button>
                  )}
                  {hasActiveStudentFilters && (
                    <button
                      type="button"
                      onClick={() => {
                        setStudentSearch('');
                        setStudentFilterInst('');
                        setStudentFilterSubject('');
                        setStudentFilterGroup('');
                        setBucketPages({});
                      }}
                      className="inline-flex items-center gap-1 rounded-md border border-border px-2 py-0.5 text-[11px] font-medium text-muted-foreground hover:bg-muted hover:text-foreground"
                    >
                      <X size={11} />
                      Limpiar filtros
                    </button>
                  )}
                </div>
              </div>

              <div className="relative">
                <Search
                  size={14}
                  className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
                />
                <input
                  type="search"
                  value={studentSearch}
                  onChange={(e) => {
                    setStudentSearch(e.target.value);
                    setBucketPages({});
                  }}
                  placeholder="Buscar alumno por nombre, usuario o correo..."
                  className="w-full rounded-lg border border-border bg-background py-2 pl-9 pr-3 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                />
              </div>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
                {data.institutions.length > 1 && (
                  <label className="text-[11px] font-medium text-muted-foreground">
                    Institución
                    <select
                      value={studentFilterInst}
                      onChange={(e) => {
                        setStudentFilterInst(e.target.value);
                        setStudentFilterSubject('');
                        setStudentFilterGroup('');
                        setBucketPages({});
                      }}
                      className="mt-1 w-full rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs text-foreground"
                    >
                      <option value="">Todas ({data.institutions.length})</option>
                      {data.institutions.map((i) => (
                        <option key={i.id} value={i.id}>
                          {i.shortName}
                        </option>
                      ))}
                    </select>
                  </label>
                )}

                <label className="text-[11px] font-medium text-muted-foreground">
                  Materia
                  <select
                    value={studentFilterSubject}
                    onChange={(e) => {
                      setStudentFilterSubject(e.target.value);
                      setStudentFilterGroup('');
                      setBucketPages({});
                    }}
                    className="mt-1 w-full rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs text-foreground"
                  >
                    <option value="">Todas las materias</option>
                    <option value="__unassigned__">Sin materias asignadas</option>
                    {availableFilterSubjects.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name} ({s.code})
                      </option>
                    ))}
                  </select>
                </label>

                <label className="text-[11px] font-medium text-muted-foreground">
                  Cohorte / Grupo
                  <select
                    value={studentFilterGroup}
                    onChange={(e) => {
                      setStudentFilterGroup(e.target.value);
                      setBucketPages({});
                    }}
                    className="mt-1 w-full rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs text-foreground"
                  >
                    <option value="">Todos los grupos</option>
                    <option value="__no_group__">Sin cohorte asignada</option>
                    {availableFilterGroups.map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.name}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="text-[11px] font-medium text-muted-foreground">
                  Organizar lista
                  <select
                    value={studentGroupBy}
                    onChange={(e) => {
                      setStudentGroupBy(e.target.value as StudentGroupBy);
                      setCollapsedBuckets({});
                      setBucketPages({});
                    }}
                    className="mt-1 w-full rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs text-foreground"
                  >
                    <option value="subject">Agrupar por materia</option>
                    <option value="group">Agrupar por cohorte / grupo</option>
                    <option value="none">Lista plana (paginada)</option>
                  </select>
                </label>
              </div>
            </div>

            {pendingRequests.length > 0 && (
              <div className="mb-6 p-4 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-300 dark:border-amber-800">
                <div className="flex flex-wrap items-center justify-between gap-3 mb-2">
                  <div className="flex items-center gap-2 font-semibold text-sm text-amber-900 dark:text-amber-200">
                    <Clock size={16} /> Solicitudes de inscripción a asignaturas (
                    {pendingRequests.length})
                  </div>
                  <div className="flex items-center gap-2">
                    {selectedRequestIds.length > 0 ? (
                      <>
                        <Button
                          size="sm"
                          className="bg-emerald-600 hover:bg-emerald-700 text-white font-medium"
                          disabled={busy}
                          onClick={async () => {
                            if (
                              await mutate(
                                { action: 'approveJoinRequests', requestIds: selectedRequestIds },
                                `${selectedRequestIds.length} solicitudes aprobadas.`
                              )
                            ) {
                              setSelectedRequestIds([]);
                            }
                          }}
                        >
                          <CheckCircle2 size={13} />
                          Aprobar seleccionadas ({selectedRequestIds.length})
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={busy}
                          onClick={async () => {
                            if (
                              await mutate(
                                { action: 'rejectJoinRequests', requestIds: selectedRequestIds },
                                `${selectedRequestIds.length} solicitudes rechazadas.`
                              )
                            ) {
                              setSelectedRequestIds([]);
                            }
                          }}
                        >
                          Rechazar ({selectedRequestIds.length})
                        </Button>
                      </>
                    ) : (
                      <Button
                        size="sm"
                        className="bg-emerald-600 hover:bg-emerald-700 text-white font-medium"
                        disabled={busy}
                        onClick={async () => {
                          if (
                            await mutate(
                              { action: 'approveAllJoinRequests' },
                              `Todas las solicitudes (${pendingRequests.length}) han sido aprobadas.`
                            )
                          ) {
                            setSelectedRequestIds([]);
                          }
                        }}
                      >
                        <CheckCircle2 size={13} />
                        Aprobar todas ({pendingRequests.length})
                      </Button>
                    )}
                  </div>
                </div>
                <div className="flex items-center justify-between text-xs text-amber-800 dark:text-amber-300 mb-3">
                  <span>Alumnos que solicitaron acceso mediante enlace de invitación:</span>
                  <label className="flex items-center gap-1.5 cursor-pointer font-medium select-none ml-2">
                    <input
                      type="checkbox"
                      checked={
                        pendingRequests.length > 0 &&
                        selectedRequestIds.length === pendingRequests.length
                      }
                      onChange={(e) => {
                        if (e.target.checked)
                          setSelectedRequestIds(pendingRequests.map((r) => r.id));
                        else setSelectedRequestIds([]);
                      }}
                      className="rounded border w-3.5 h-3.5 accent-primary cursor-pointer"
                    />
                    <span>Seleccionar todas</span>
                  </label>
                </div>
                <div className="grid gap-2">
                  {pendingRequests.map((req) => {
                    const subj = data.subjects.find((s) => s.id === req.subjectId);
                    const isSelected = selectedRequestIds.includes(req.id);
                    return (
                      <div
                        key={req.id}
                        className={`flex items-center justify-between p-2.5 rounded bg-white dark:bg-stone-900 border text-xs transition-colors ${
                          isSelected
                            ? 'ring-1 ring-emerald-500 border-emerald-400 bg-emerald-50/20'
                            : ''
                        }`}
                      >
                        <div className="flex items-center gap-2.5">
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={(e) => {
                              if (e.target.checked)
                                setSelectedRequestIds((prev) => [...prev, req.id]);
                              else
                                setSelectedRequestIds((prev) => prev.filter((id) => id !== req.id));
                            }}
                            className="rounded border w-3.5 h-3.5 accent-primary cursor-pointer"
                          />
                          <div>
                            <strong>{req.userName}</strong>{' '}
                            <span className="text-muted-foreground">({req.username})</span>
                            <p className="text-muted-foreground mt-0.5 flex flex-wrap items-center gap-2">
                              <span>
                                Asignatura:{' '}
                                <span className="font-medium text-foreground">
                                  {subj?.name ?? req.subjectId}
                                </span>{' '}
                                ({subj?.code})
                              </span>
                              {req.groupId &&
                                (() => {
                                  const grp = (data.groups ?? []).find((g) => g.id === req.groupId);
                                  return (
                                    <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300">
                                      Cohorte: {grp?.name ?? req.groupId}
                                    </span>
                                  );
                                })()}
                              {req.topicId &&
                                (() => {
                                  const topic = subj?.topics?.find((t) => t.id === req.topicId);
                                  return (
                                    <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-300">
                                      Tema: {topic?.name ?? req.topicId}
                                    </span>
                                  );
                                })()}
                            </p>
                          </div>
                        </div>
                        <div className="flex gap-1.5">
                          <Button
                            size="sm"
                            disabled={busy}
                            onClick={() =>
                              mutate(
                                { action: 'approveJoinRequest', requestId: req.id },
                                `Inscripción aceptada para ${req.userName}.`
                              )
                            }
                          >
                            <CheckCircle2 size={13} />
                            Aceptar
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={busy}
                            onClick={() =>
                              mutate(
                                { action: 'rejectJoinRequest', requestId: req.id },
                                'Solicitud rechazada.'
                              )
                            }
                          >
                            Rechazar
                          </Button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            <label>
              Alumno
              <select
                value={student}
                onChange={(e) => {
                  const sId = e.target.value;
                  setStudent(sId);
                  setAssigned(
                    data.enrollments.filter((a) => a.userId === sId).map((a) => a.subjectId)
                  );
                  const stMap: Record<string, string[]> = {};
                  (data.topicEnrollments ?? [])
                    .filter((te) => te.userId === sId)
                    .forEach((te) => {
                      if (!stMap[te.subjectId]) stMap[te.subjectId] = [];
                      stMap[te.subjectId].push(te.topicId);
                    });
                  setStudentTopics(stMap);
                }}
              >
                <option value="">
                  Seleccionar alumno ({filteredStudents.length}{' '}
                  {hasActiveStudentFilters ? 'filtrados' : 'disponibles'})
                </option>
                {(() => {
                  const selectedOutsideFilter =
                    student && !filteredStudents.some((u) => u.id === student)
                      ? students.find((u) => u.id === student)
                      : null;
                  return (
                    <>
                      {selectedOutsideFilter && (
                        <option key={selectedOutsideFilter.id} value={selectedOutsideFilter.id}>
                          {selectedOutsideFilter.name} · {selectedOutsideFilter.username}
                        </option>
                      )}
                      {filteredStudents.map((u) => (
                        <option key={u.id} value={u.id}>
                          {u.name} · {u.username}
                        </option>
                      ))}
                    </>
                  );
                })()}
              </select>
            </label>
            {student ? (
              <>
                <div className="assignment-list">
                  {data.subjects.map((s) => {
                    const isBanned = (data.bans ?? []).some(
                      (b) => b.userId === student && b.subjectId === s.id
                    );
                    return (
                      <div key={s.id} className={`assignment-row ${isBanned ? 'is-banned' : ''}`}>
                        <label className="checkbox-label">
                          <input
                            type="checkbox"
                            checked={assigned.includes(s.id)}
                            onChange={(e) =>
                              setAssigned((ids) =>
                                e.target.checked ? [...ids, s.id] : ids.filter((id) => id !== s.id)
                              )
                            }
                          />
                          <span>
                            <strong>{s.name}</strong>
                            <small>
                              {data.institutions.find((i) => i.id === s.institutionId)?.shortName} ·{' '}
                              {s.code}
                            </small>
                          </span>
                        </label>
                        {assigned.includes(s.id) && (
                          <div className="ml-6 mt-1 flex flex-col gap-2 text-xs">
                            {(() => {
                              const sGroups = (data.groups ?? []).filter(
                                (g) => g.subjectId === s.id
                              );
                              if (sGroups.length === 0) return null;
                              const currentMembership = (data.groupMembers ?? []).find(
                                (gm) => gm.userId === student && gm.subjectId === s.id
                              );
                              return (
                                <div className="flex items-center gap-2">
                                  <span className="text-muted-foreground font-medium">
                                    Cohorte / Grupo:
                                  </span>
                                  <select
                                    value={currentMembership?.groupId ?? ''}
                                    onChange={(e) => {
                                      const newGroupId = e.target.value || null;
                                      mutate(
                                        {
                                          action: 'assignStudentGroup',
                                          userId: student,
                                          subjectId: s.id,
                                          groupId: newGroupId,
                                        },
                                        'Cohorte del alumno actualizada.'
                                      );
                                    }}
                                    className="h-7 text-xs rounded border border-border bg-background px-2 py-0.5 text-foreground"
                                  >
                                    <option value="">Sin cohorte (regla general)</option>
                                    {sGroups.map((g) => (
                                      <option key={g.id} value={g.id}>
                                        {g.name}
                                      </option>
                                    ))}
                                  </select>
                                </div>
                              );
                            })()}

                            {s.topics && s.topics.length > 0 && (
                              <div className="flex flex-wrap gap-2 items-center">
                                <span className="text-muted-foreground font-medium">
                                  Temas asignados:
                                </span>
                                {s.topics.map((t) => {
                                  const isChecked = (studentTopics[s.id] ?? []).includes(t.id);
                                  return (
                                    <label
                                      key={t.id}
                                      className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-muted/60 hover:bg-muted cursor-pointer text-xs"
                                    >
                                      <input
                                        type="checkbox"
                                        checked={isChecked}
                                        onChange={(ev) => {
                                          const current = studentTopics[s.id] ?? [];
                                          const updated = ev.target.checked
                                            ? [...current, t.id]
                                            : current.filter((id) => id !== t.id);
                                          setStudentTopics((prev) => ({
                                            ...prev,
                                            [s.id]: updated,
                                          }));
                                        }}
                                        className="rounded border w-3 h-3 accent-primary cursor-pointer"
                                      />
                                      <span>{t.name}</span>
                                    </label>
                                  );
                                })}
                                {(!studentTopics[s.id] || studentTopics[s.id].length === 0) && (
                                  <span className="text-muted-foreground text-[11px] italic">
                                    (Acceso a todos los temas)
                                  </span>
                                )}
                              </div>
                            )}
                          </div>
                        )}
                        {isBanned && (
                          <span className="status-badge draft">
                            <ShieldAlert size={12} />
                            Baneado en esta materia
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
                <Button
                  disabled={busy}
                  onClick={async () => {
                    const ok = await mutate(
                      { action: 'assign', userId: student, subjectIds: assigned },
                      'Asignaciones guardadas. El alumno verá únicamente estas materias.'
                    );
                    if (ok) {
                      for (const sId of assigned) {
                        await mutate(
                          {
                            action: 'setStudentTopics',
                            userId: student,
                            subjectId: sId,
                            topicIds: studentTopics[sId] ?? [],
                          },
                          'Grupos actualizados.'
                        );
                      }
                    }
                  }}
                >
                  <Save size={15} />
                  Guardar asignaciones
                </Button>
              </>
            ) : (
              <p className="admin-help">
                Selecciona un alumno para definir qué materias puede consultar.
              </p>
            )}
            <div className="flex flex-wrap items-center justify-between gap-3 py-2 px-1 border-b text-xs mb-2 mt-4">
              <label className="flex items-center gap-2 cursor-pointer font-medium select-none">
                <input
                  type="checkbox"
                  checked={
                    filteredStudents.length > 0 &&
                    filteredStudents.every((s) => selectedStudentIds.includes(s.id))
                  }
                  onChange={(e) => {
                    const visibleIds = filteredStudents.map((s) => s.id);
                    if (e.target.checked) {
                      setSelectedStudentIds((prev) =>
                        Array.from(new Set([...prev, ...visibleIds]))
                      );
                    } else {
                      const visibleSet = new Set(visibleIds);
                      setSelectedStudentIds((prev) => prev.filter((id) => !visibleSet.has(id)));
                    }
                  }}
                  className="rounded border w-3.5 h-3.5 accent-primary cursor-pointer"
                />
                <span>
                  {hasActiveStudentFilters
                    ? `Seleccionar filtrados (${filteredStudents.length})`
                    : `Seleccionar todos (${filteredStudents.length})`}
                </span>
              </label>
              <div className="flex items-center gap-2">
                {selectedStudentIds.length > 0 && (
                  <>
                    <span className="text-muted-foreground">
                      {selectedStudentIds.length} seleccionados
                    </span>
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={busy}
                      className="border-emerald-600 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/30"
                      onClick={() => {
                        setBulkAssignOpen((prev) => !prev);
                        setBulkSubjectIds([]);
                        setBulkAssignMode('add');
                      }}
                    >
                      <BookOpen size={13} />
                      Asignar a materias ({selectedStudentIds.length})
                    </Button>
                    <Button
                      variant="default"
                      className="bg-red-600 hover:bg-red-700 text-white"
                      size="sm"
                      disabled={busy}
                      onClick={async () => {
                        if (
                          !window.confirm(
                            `¿Estás seguro de eliminar a los ${selectedStudentIds.length} alumnos seleccionados? Esta acción borrará permanentemente sus cuentas, progresos y asignaciones.`
                          )
                        )
                          return;
                        if (
                          await mutate(
                            { action: 'deleteStudents', userIds: selectedStudentIds },
                            `${selectedStudentIds.length} alumnos eliminados correctamente.`
                          )
                        ) {
                          setSelectedStudentIds([]);
                          if (selectedStudentIds.includes(student)) setStudent('');
                        }
                      }}
                    >
                      <Trash2 size={13} />
                      Eliminar ({selectedStudentIds.length})
                    </Button>
                  </>
                )}
                {currentUser?.role === 'admin' && students.length > 0 && (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="text-red-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 text-xs"
                    disabled={busy}
                    onClick={async () => {
                      if (
                        !window.confirm(
                          '¿RESTABLECER TODOS LOS ALUMNOS? Esta acción eliminará a TODOS los alumnos del aula, dejándola limpia para un nuevo periodo académico. Las materias, docentes y clases se mantendrán intactos.'
                        )
                      )
                        return;
                      if (
                        await mutate(
                          { action: 'cleanAllStudents' },
                          'Base de alumnos restablecida exitosamente.'
                        )
                      ) {
                        setSelectedStudentIds([]);
                        setStudent('');
                      }
                    }}
                  >
                    <Trash2 size={13} />
                    Limpiar todos los alumnos
                  </Button>
                )}
              </div>
            </div>
            {bulkAssignOpen && selectedStudentIds.length > 0 && (
              <div className="mb-4 p-4 rounded-lg bg-emerald-50/40 dark:bg-emerald-950/20 border border-emerald-300 dark:border-emerald-800 space-y-3">
                <div className="flex items-center justify-between border-b border-emerald-200 dark:border-emerald-900 pb-2">
                  <div className="font-semibold text-sm flex items-center gap-2 text-emerald-900 dark:text-emerald-200">
                    <BookOpen size={16} />
                    Asignación masiva a {selectedStudentIds.length}{' '}
                    {selectedStudentIds.length === 1 ? 'alumno' : 'alumnos seleccionados'}
                  </div>
                  <Button variant="ghost" size="sm" onClick={() => setBulkAssignOpen(false)}>
                    Cerrar
                  </Button>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground mb-2">
                    Marca las asignaturas a las que deseas asignar a estos{' '}
                    {selectedStudentIds.length} alumnos:
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-48 overflow-y-auto p-2 border rounded bg-background">
                    {data.subjects.map((s) => (
                      <label
                        key={s.id}
                        className="flex items-center gap-2 p-1.5 rounded hover:bg-stone-100 dark:hover:bg-stone-800 cursor-pointer text-xs"
                      >
                        <input
                          type="checkbox"
                          checked={bulkSubjectIds.includes(s.id)}
                          onChange={(e) => {
                            setBulkSubjectIds((prev) =>
                              e.target.checked ? [...prev, s.id] : prev.filter((id) => id !== s.id)
                            );
                            setBulkTopicId('');
                          }}
                          className="rounded border w-3.5 h-3.5 accent-primary cursor-pointer"
                        />
                        <span className="truncate">
                          <strong>{s.name}</strong>{' '}
                          <span className="text-muted-foreground">({s.code})</span>
                        </span>
                      </label>
                    ))}
                  </div>
                  {bulkSubjectIds.length === 1 &&
                    (() => {
                      const selSub = data.subjects.find((s) => s.id === bulkSubjectIds[0]);
                      if (!selSub || !selSub.topics || selSub.topics.length === 0) return null;
                      return (
                        <div className="pt-2">
                          <label className="text-xs text-muted-foreground block mb-1">
                            Grupo / Tema específico (opcional):
                          </label>
                          <select
                            className="text-xs p-1.5 rounded border bg-background w-full sm:w-auto"
                            value={bulkTopicId}
                            onChange={(e) => setBulkTopicId(e.target.value)}
                          >
                            <option value="">Todos los grupos (sin restricción)</option>
                            {selSub.topics.map((t) => (
                              <option key={t.id} value={t.id}>
                                Grupo: {t.name}
                              </option>
                            ))}
                          </select>
                        </div>
                      );
                    })()}
                </div>
                <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-emerald-200/50 dark:border-emerald-900/50">
                  <div className="flex flex-wrap items-center gap-4 text-xs">
                    <label className="flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="radio"
                        name="bulkAssignMode"
                        checked={bulkAssignMode === 'add'}
                        onChange={() => setBulkAssignMode('add')}
                        className="accent-primary"
                      />
                      <span>Añadir a materias actuales (conservar existentes)</span>
                    </label>
                    <label className="flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="radio"
                        name="bulkAssignMode"
                        checked={bulkAssignMode === 'replace'}
                        onChange={() => setBulkAssignMode('replace')}
                        className="accent-primary"
                      />
                      <span>Reemplazar materias existentes</span>
                    </label>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button variant="outline" size="sm" onClick={() => setBulkAssignOpen(false)}>
                      Cancelar
                    </Button>
                    <Button
                      size="sm"
                      className="bg-emerald-600 hover:bg-emerald-700 text-white"
                      disabled={busy || bulkSubjectIds.length === 0}
                      onClick={async () => {
                        const ok = await mutate(
                          {
                            action: 'bulkAssignStudents',
                            userIds: selectedStudentIds,
                            subjectIds: bulkSubjectIds,
                            topicId: bulkTopicId || undefined,
                            mode: bulkAssignMode,
                          },
                          `Materias asignadas correctamente a ${selectedStudentIds.length} alumnos.`
                        );
                        if (ok) {
                          setBulkAssignOpen(false);
                          setSelectedStudentIds([]);
                          setBulkTopicId('');
                        }
                      }}
                    >
                      <Save size={13} />
                      Guardar asignaciones masivas
                    </Button>
                  </div>
                </div>
              </div>
            )}
            {studentBuckets.length === 0 ? (
              <div className="rounded-xl border border-dashed border-border p-8 text-center">
                <Users size={28} className="mx-auto mb-2 text-muted-foreground opacity-60" />
                <p className="text-sm font-medium text-foreground">
                  {students.length === 0
                    ? 'Aún no hay alumnos registrados'
                    : 'Ningún alumno coincide con los filtros actuales'}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {students.length === 0
                    ? 'Crea una cuenta individual o importa un listado desde Excel/CSV en el panel derecho.'
                    : 'Prueba cambiando la materia, el grupo o limpiando la búsqueda.'}
                </p>
                {hasActiveStudentFilters && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="mt-3"
                    onClick={() => {
                      setStudentSearch('');
                      setStudentFilterInst('');
                      setStudentFilterSubject('');
                      setStudentFilterGroup('');
                      setBucketPages({});
                    }}
                  >
                    Limpiar filtros
                  </Button>
                )}
              </div>
            ) : (
              <div className="space-y-3">
                {studentBuckets.map((bucket) => {
                  const isCollapsed = Boolean(collapsedBuckets[bucket.id]);
                  const bucketIds = bucket.students.map((u) => u.id);
                  const allBucketSelected =
                    bucketIds.length > 0 &&
                    bucketIds.every((id) => selectedStudentIds.includes(id));
                  const paged = paginateItems(
                    bucket.students,
                    bucketPages[bucket.id] ?? 1,
                    STUDENTS_PER_PAGE
                  );
                  const showBucketHeader = studentGroupBy !== 'none';

                  return (
                    <div
                      key={bucket.id}
                      className="rounded-xl border border-border/80 bg-background/30 overflow-hidden"
                    >
                      {showBucketHeader && (
                        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/60 bg-muted/30 px-3 py-2.5">
                          <div className="flex items-center gap-2 min-w-0">
                            <input
                              type="checkbox"
                              checked={allBucketSelected}
                              aria-label={`Seleccionar alumnos de ${bucket.title}`}
                              onChange={(e) => {
                                if (e.target.checked) {
                                  setSelectedStudentIds((prev) =>
                                    Array.from(new Set([...prev, ...bucketIds]))
                                  );
                                } else {
                                  const bSet = new Set(bucketIds);
                                  setSelectedStudentIds((prev) =>
                                    prev.filter((id) => !bSet.has(id))
                                  );
                                }
                              }}
                              className="rounded border w-3.5 h-3.5 accent-primary cursor-pointer"
                            />
                            <button
                              type="button"
                              onClick={() =>
                                setCollapsedBuckets((prev) => ({
                                  ...prev,
                                  [bucket.id]: !prev[bucket.id],
                                }))
                              }
                              className="flex items-center gap-2 text-left min-w-0"
                            >
                              {isCollapsed ? (
                                <ChevronRight
                                  size={15}
                                  className="shrink-0 text-muted-foreground"
                                />
                              ) : (
                                <ChevronDown size={15} className="shrink-0 text-muted-foreground" />
                              )}
                              <span className="block min-w-0">
                                <span className="flex flex-wrap items-center gap-1.5">
                                  <strong className="text-xs font-semibold text-foreground truncate">
                                    {bucket.title}
                                  </strong>
                                  {bucket.badge && (
                                    <span className="rounded bg-primary/15 px-1.5 py-0.5 text-[10px] font-semibold text-primary">
                                      {bucket.badge}
                                    </span>
                                  )}
                                </span>
                                {bucket.subtitle && (
                                  <span className="block text-[11px] text-muted-foreground truncate">
                                    {bucket.subtitle}
                                  </span>
                                )}
                              </span>
                            </button>
                          </div>
                          <span className="rounded-full bg-background px-2.5 py-0.5 text-[11px] font-semibold text-muted-foreground border border-border">
                            {bucket.students.length}{' '}
                            {bucket.students.length === 1 ? 'alumno' : 'alumnos'}
                          </span>
                        </div>
                      )}

                      {!isCollapsed && (
                        <div className="p-2">
                          <div className="admin-list student-list">
                            {paged.items.map((u) => {
                              const userBans = (data.bans ?? []).filter((b) => b.userId === u.id);
                              return (
                                <div
                                  key={`${bucket.id}-${u.id}`}
                                  className={student === u.id ? 'is-active' : ''}
                                >
                                  <input
                                    type="checkbox"
                                    checked={selectedStudentIds.includes(u.id)}
                                    onChange={(e) => {
                                      if (e.target.checked)
                                        setSelectedStudentIds((prev) =>
                                          Array.from(new Set([...prev, u.id]))
                                        );
                                      else
                                        setSelectedStudentIds((prev) =>
                                          prev.filter((id) => id !== u.id)
                                        );
                                    }}
                                    className="rounded border w-3.5 h-3.5 accent-primary cursor-pointer mr-1"
                                  />
                                  <span className="stat-icon sage">
                                    <Users size={16} />
                                  </span>
                                  <div>
                                    <strong>{u.name}</strong>
                                    <div className="flex flex-wrap items-center gap-1.5 mt-0.5 text-xs text-muted-foreground">
                                      <span>
                                        {u.username} ·{' '}
                                        {data.enrollments.filter((a) => a.userId === u.id).length}{' '}
                                        materias
                                      </span>
                                      {(() => {
                                        const memberships = (data.groupMembers ?? []).filter(
                                          (gm) => gm.userId === u.id
                                        );
                                        if (memberships.length === 0) return null;
                                        return memberships.map((gm) => {
                                          const grp = (data.groups ?? []).find(
                                            (g) => g.id === gm.groupId
                                          );
                                          if (!grp) return null;
                                          return (
                                            <span
                                              key={gm.groupId}
                                              className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-semibold bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300"
                                            >
                                              {grp.name}
                                            </span>
                                          );
                                        });
                                      })()}
                                      {userBans.length > 0 && (
                                        <span className="text-red-500 font-semibold">
                                          ({userBans.length} baneos)
                                        </span>
                                      )}
                                    </div>
                                  </div>
                                  <div className="flex gap-1.5">
                                    <Button
                                      variant="outline"
                                      size="sm"
                                      onClick={() => {
                                        setStudent(u.id);
                                        setAssigned(
                                          data.enrollments
                                            .filter((a) => a.userId === u.id)
                                            .map((a) => a.subjectId)
                                        );
                                        const stMap: Record<string, string[]> = {};
                                        (data.topicEnrollments ?? [])
                                          .filter((te) => te.userId === u.id)
                                          .forEach((te) => {
                                            if (!stMap[te.subjectId]) stMap[te.subjectId] = [];
                                            stMap[te.subjectId].push(te.topicId);
                                          });
                                        setStudentTopics(stMap);
                                        setBanSubject('');
                                        setBanReason('');
                                      }}
                                    >
                                      Gestionar
                                    </Button>
                                    <Button
                                      variant="ghost"
                                      size="sm"
                                      onClick={() => {
                                        setResetUserId(u.id);
                                        setNewPassword('');
                                      }}
                                      title="Restablecer contraseña"
                                    >
                                      <KeyRound size={14} />
                                      Clave
                                    </Button>
                                    <Button
                                      variant="ghost"
                                      size="sm"
                                      className="text-red-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30"
                                      disabled={busy}
                                      onClick={async () => {
                                        if (
                                          !window.confirm(
                                            `¿Eliminar al alumno "${u.name}" (${u.username})? Se borrará su progreso y accesos.`
                                          )
                                        )
                                          return;
                                        if (
                                          await mutate(
                                            { action: 'deleteStudent', userId: u.id },
                                            `Alumno "${u.name}" eliminado correctamente.`
                                          )
                                        ) {
                                          setSelectedStudentIds((prev) =>
                                            prev.filter((id) => id !== u.id)
                                          );
                                          if (student === u.id) setStudent('');
                                        }
                                      }}
                                      title="Eliminar alumno"
                                    >
                                      <Trash2 size={14} />
                                    </Button>
                                  </div>
                                </div>
                              );
                            })}
                          </div>

                          {paged.totalPages > 1 && (
                            <div className="mt-2 flex items-center justify-between border-t border-border/60 pt-2 px-1 text-xs text-muted-foreground">
                              <span>
                                Mostrando {paged.startIndex + 1}–{paged.endIndex} de{' '}
                                {bucket.students.length}
                              </span>
                              <div className="flex items-center gap-1.5">
                                <Button
                                  type="button"
                                  variant="outline"
                                  size="sm"
                                  disabled={paged.page <= 1}
                                  onClick={() =>
                                    setBucketPages((prev) => ({
                                      ...prev,
                                      [bucket.id]: Math.max(1, paged.page - 1),
                                    }))
                                  }
                                >
                                  <ChevronLeft size={13} />
                                  Anterior
                                </Button>
                                <span className="px-1.5 font-medium text-foreground">
                                  {paged.page} / {paged.totalPages}
                                </span>
                                <Button
                                  type="button"
                                  variant="outline"
                                  size="sm"
                                  disabled={paged.page >= paged.totalPages}
                                  onClick={() =>
                                    setBucketPages((prev) => ({
                                      ...prev,
                                      [bucket.id]: Math.min(paged.totalPages, paged.page + 1),
                                    }))
                                  }
                                >
                                  Siguiente
                                  <ChevronRight size={13} />
                                </Button>
                              </div>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
            {resetUserId &&
              students.some((s) => s.id === resetUserId) &&
              (() => {
                const targetUser = students.find((s) => s.id === resetUserId);
                return (
                  <div className="mt-4 p-4 rounded-lg border bg-stone-50 dark:bg-stone-900 flex flex-col gap-2">
                    <strong className="text-xs font-semibold">
                      Restablecer contraseña para el alumno {targetUser?.name}:
                    </strong>
                    <div className="flex gap-2">
                      <input
                        type="password"
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        placeholder="Nueva contraseña (mínimo 6 caracteres)"
                        className="text-xs p-2 border rounded flex-1 bg-background"
                        minLength={6}
                      />
                      <Button
                        size="sm"
                        disabled={busy || newPassword.length < 6}
                        onClick={async () => {
                          if (
                            await mutate(
                              {
                                action: 'resetPassword',
                                userId: resetUserId,
                                password: newPassword,
                              },
                              `Contraseña restablecida para el alumno ${targetUser?.name}.`
                            )
                          ) {
                            setResetUserId('');
                            setNewPassword('');
                          }
                        }}
                      >
                        <Save size={14} />
                        Guardar clave
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => {
                          setResetUserId('');
                          setNewPassword('');
                        }}
                      >
                        Cancelar
                      </Button>
                    </div>
                  </div>
                );
              })()}
          </section>
          <div className="admin-create-stack">
            {student && (
              <section className="admin-card admin-moderation">
                <div className="admin-card-header">
                  <div>
                    <span className="eyebrow">CONTROL DE ACCESO POR MATERIA (RBAC)</span>
                    <h2>
                      <Ban size={19} />
                      Moderar alumno: {students.find((u) => u.id === student)?.name}
                    </h2>
                  </div>
                </div>
                <p className="admin-help">
                  Aplica un baneo temporal o disciplinario restringiendo el acceso del alumno a una
                  materia específica sin revocar su matrícula.
                </p>
                <div className="moderation-ban-form">
                  <div className="form-grid">
                    <label>
                      Materia a moderar
                      <select value={banSubject} onChange={(e) => setBanSubject(e.target.value)}>
                        <option value="">Seleccionar materia</option>
                        {data.subjects
                          .filter((s) => assigned.includes(s.id))
                          .map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.name} ({s.code})
                            </option>
                          ))}
                      </select>
                    </label>
                    <label>
                      Motivo del baneo (opcional)
                      <input
                        value={banReason}
                        onChange={(e) => setBanReason(e.target.value)}
                        placeholder="Ej. Falta de entrega, conducta o sanción"
                        maxLength={200}
                      />
                    </label>
                  </div>
                  <div className="flex gap-2 mt-2">
                    <Button
                      disabled={busy || !banSubject}
                      onClick={async () => {
                        if (
                          await mutate(
                            {
                              action: 'banStudent',
                              userId: student,
                              subjectId: banSubject,
                              reason: banReason,
                            },
                            'Alumno baneado de la materia.'
                          )
                        ) {
                          setBanReason('');
                          setBanSubject('');
                        }
                      }}
                    >
                      <ShieldAlert size={14} />
                      Banear de la materia
                    </Button>
                  </div>
                </div>
                {(() => {
                  const studentBans = (data.bans ?? []).filter((b) => b.userId === student);
                  return studentBans.length > 0 ? (
                    <div className="mt-4 border-t pt-3">
                      <strong className="text-xs font-semibold block mb-2">
                        Materias bloqueadas actualmente para este alumno:
                      </strong>
                      <div className="admin-list">
                        {studentBans.map((b) => {
                          const subj = data.subjects.find((s) => s.id === b.subjectId);
                          return (
                            <div
                              key={b.subjectId}
                              className="flex items-center justify-between py-2 border-b"
                            >
                              <div>
                                <strong>{subj?.name ?? b.subjectId}</strong>
                                <p className="text-xs text-muted-foreground">
                                  {b.reason ? `Motivo: ${b.reason} · ` : ''}Fecha:{' '}
                                  {new Date(b.bannedAt).toLocaleDateString()}
                                </p>
                              </div>
                              <Button
                                size="sm"
                                variant="outline"
                                disabled={busy}
                                onClick={() =>
                                  mutate(
                                    {
                                      action: 'unbanStudent',
                                      userId: student,
                                      subjectId: b.subjectId,
                                    },
                                    'Baneo removido con éxito.'
                                  )
                                }
                              >
                                <ShieldCheck size={14} />
                                Levantar baneo
                              </Button>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ) : null;
                })()}
              </section>
            )}
            <section className="admin-card admin-create">
              <div className="admin-card-header">
                <div>
                  <span className="eyebrow">AÑADIR INDIVIDUALMENTE</span>
                  <h2>
                    <Plus size={19} />
                    Crear cuenta de alumno
                  </h2>
                </div>
              </div>
              <p className="admin-help">
                Asigna obligatoriamente una institución y al menos una materia (Principio de mínimo
                privilegio).
              </p>
              <form
                onSubmit={async (e) => {
                  const node = e.currentTarget,
                    input = form(e);
                  const instId =
                    newStudentInstitution ||
                    (data.institutions.length === 1 ? data.institutions[0].id : '');
                  if (!instId && newStudentSubjectIds.length === 0) {
                    setError('Debes asignar al alumno a una institución o al menos a una materia.');
                    return;
                  }
                  if (newStudentSubjectIds.length === 0) {
                    setError('Debes seleccionar al menos una materia para matricular al alumno.');
                    return;
                  }
                  if (
                    await mutate(
                      {
                        ...input,
                        action: 'student',
                        institutionId: instId,
                        subjectIds: newStudentSubjectIds,
                      },
                      'Cuenta de alumno creada y matriculada correctamente.'
                    )
                  ) {
                    node.reset();
                    setNewStudentSubjectIds([]);
                  }
                }}
              >
                <label>
                  Nombre completo
                  <input
                    name="name"
                    required
                    maxLength={100}
                    autoComplete="off"
                    placeholder="Ej. Carlos Mendoza"
                  />
                </label>
                <label>
                  Usuario o correo
                  <input
                    name="username"
                    required
                    minLength={3}
                    maxLength={100}
                    autoComplete="off"
                    placeholder="carlos.mendoza@correo.com"
                  />
                </label>
                <label>
                  Contraseña inicial
                  <input
                    name="password"
                    type="password"
                    required
                    minLength={6}
                    maxLength={256}
                    autoComplete="new-password"
                    placeholder="Mínimo 6 caracteres (ej. documento de identidad)"
                  />
                  <small>
                    Mínimo 6 caracteres (ej. documento de identidad). Comunica las credenciales al
                    alumno por tu canal habitual.
                  </small>
                </label>
                <label>
                  Institución asignada
                  <select
                    value={
                      newStudentInstitution ||
                      (data.institutions.length === 1 ? data.institutions[0].id : '')
                    }
                    onChange={(e) => {
                      setNewStudentInstitution(e.target.value);
                      setNewStudentSubjectIds([]);
                    }}
                    required
                  >
                    {data.institutions.length > 1 && (
                      <option value="">Seleccionar institución</option>
                    )}
                    {data.institutions.map((i) => (
                      <option key={i.id} value={i.id}>
                        {i.name} ({i.shortName})
                      </option>
                    ))}
                  </select>
                </label>
                {(() => {
                  const currentTargetInst =
                    newStudentInstitution ||
                    (data.institutions.length === 1 ? data.institutions[0].id : '');
                  const availSubs = currentTargetInst
                    ? data.subjects.filter((s) => s.institutionId === currentTargetInst)
                    : data.subjects;
                  return (
                    <fieldset className="mt-2 p-3 border rounded-lg bg-stone-50 dark:bg-stone-900/40">
                      <legend className="text-xs font-semibold px-1">
                        Materias a matricular (mínimo 1 requerida)
                      </legend>
                      {availSubs.length > 0 ? (
                        <div className="grid gap-2 mt-1">
                          {availSubs.map((s) => (
                            <label
                              key={s.id}
                              className="checkbox-label text-xs flex items-center gap-2 cursor-pointer"
                            >
                              <input
                                type="checkbox"
                                checked={newStudentSubjectIds.includes(s.id)}
                                onChange={(ev) =>
                                  setNewStudentSubjectIds((ids) =>
                                    ev.target.checked
                                      ? [...ids, s.id]
                                      : ids.filter((x) => x !== s.id)
                                  )
                                }
                              />
                              <span>
                                <strong>{s.name}</strong>{' '}
                                <span className="text-muted-foreground">({s.code})</span>
                              </span>
                            </label>
                          ))}
                        </div>
                      ) : (
                        <p className="text-xs text-muted-foreground">
                          Esta institución no tiene materias registradas.
                        </p>
                      )}
                    </fieldset>
                  );
                })()}
                <Button disabled={busy}>
                  <Plus size={15} />
                  Crear alumno
                </Button>
              </form>
            </section>
            <StudentImport
              subjects={data.subjects}
              onImported={async () => {
                await Promise.all([refresh(), onCatalogChange()]);
                setStudent('');
                setAssigned([]);
              }}
            />
          </div>
        </div>
      )}
      {activeTab === 'teachers' && isAdmin && (
        <div className="admin-two-columns">
          <section className="admin-card admin-established">
            <div className="admin-card-header">
              <div>
                <span className="eyebrow">EQUIPO DEL CAMPUS</span>
                <h2>
                  <GraduationCap size={20} />
                  Profesores y Administradores
                </h2>
              </div>
              <span className="admin-count-badge">{teachers.length + admins.length} usuarios</span>
            </div>
            <p className="admin-help">
              Docentes autorizados para impartir y gestionar clases en el campus.
            </p>
            <div className="admin-list">
              {admins.map((a) => (
                <div key={a.id} className="is-active">
                  <span className="stat-icon sand">
                    <Shield size={16} />
                  </span>
                  <div>
                    <strong>{a.name}</strong>
                    <p>
                      {a.username} ·{' '}
                      <span className="font-semibold text-primary">
                        Super Administrador (Acceso global)
                      </span>
                    </p>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setResetUserId(a.id);
                      setNewPassword('');
                    }}
                  >
                    <KeyRound size={14} />
                    Clave
                  </Button>
                </div>
              ))}
              {teachers.map((t) => {
                const userInsts = (data.institutionMembers ?? [])
                  .filter((im) => im.userId === t.id)
                  .map((im) => data.institutions.find((i) => i.id === im.institutionId)?.shortName)
                  .filter(Boolean);
                const userSubs = data.enrollments.filter((e) => e.userId === t.id).length;
                const instLabel =
                  userInsts.length > 0 ? userInsts.join(', ') : 'Sin institución asignada';
                return (
                  <div key={t.id}>
                    <span className="stat-icon sage">
                      <GraduationCap size={16} />
                    </span>
                    <div>
                      <strong>{t.name}</strong>
                      <p>
                        {t.username} · Docente ·{' '}
                        <span className="font-medium text-foreground">{instLabel}</span>{' '}
                        {userSubs > 0
                          ? `(${userSubs} ${userSubs === 1 ? 'materia' : 'materias'})`
                          : ''}
                      </p>
                    </div>
                    <div style={{ display: 'flex', gap: '6px' }}>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          if (selectedTeacherForAssign === t.id) {
                            setSelectedTeacherForAssign('');
                            setTeacherEditingSubjectIds([]);
                          } else {
                            setSelectedTeacherForAssign(t.id);
                            setTeacherEditingSubjectIds(
                              data.enrollments
                                .filter((e) => e.userId === t.id)
                                .map((e) => e.subjectId)
                            );
                            setResetUserId('');
                          }
                        }}
                      >
                        <BookOpen size={14} />
                        Materias
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setResetUserId(t.id);
                          setNewPassword('');
                          setSelectedTeacherForAssign('');
                        }}
                      >
                        <KeyRound size={14} />
                        Clave
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
            {selectedTeacherForAssign &&
              teachers.some((t) => t.id === selectedTeacherForAssign) &&
              (() => {
                const targetTeacher = data.users.find((u) => u.id === selectedTeacherForAssign);
                return (
                  <div className="mt-4 p-4 rounded-lg border bg-stone-50 dark:bg-stone-900 flex flex-col gap-3">
                    <div className="flex justify-between items-center">
                      <div>
                        <strong className="text-xs font-semibold">
                          Asignar materias a {targetTeacher?.name}:
                        </strong>
                        <p className="text-[11px] text-muted-foreground mt-0.5">
                          Selecciona las materias que este docente tendrá permiso de impartir,
                          editar y gestionar.
                        </p>
                      </div>
                      <span className="text-[11px] font-semibold px-2 py-0.5 bg-primary/10 text-primary rounded">
                        {teacherEditingSubjectIds.length} seleccionada
                        {teacherEditingSubjectIds.length === 1 ? '' : 's'}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 my-1 max-h-60 overflow-y-auto pr-1">
                      {data.subjects.map((sub) => {
                        const inst = data.institutions.find((i) => i.id === sub.institutionId);
                        const isChecked = teacherEditingSubjectIds.includes(sub.id);
                        return (
                          <label
                            key={sub.id}
                            className={`flex items-start gap-2 p-2 rounded border cursor-pointer transition-colors text-xs ${
                              isChecked
                                ? 'bg-primary/5 border-primary/40 font-medium'
                                : 'bg-background hover:bg-stone-100 dark:hover:bg-stone-800 border-border'
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={isChecked}
                              onChange={(e) => {
                                if (e.target.checked) {
                                  setTeacherEditingSubjectIds((prev) => [...prev, sub.id]);
                                } else {
                                  setTeacherEditingSubjectIds((prev) =>
                                    prev.filter((id) => id !== sub.id)
                                  );
                                }
                              }}
                              className="mt-0.5 rounded text-primary focus:ring-primary"
                            />
                            <div className="min-w-0">
                              <span className="block truncate">{sub.name}</span>
                              <span className="text-[10px] text-muted-foreground block">
                                {inst?.shortName ?? 'Campus'} · {sub.code}
                              </span>
                            </div>
                          </label>
                        );
                      })}
                    </div>

                    <div className="flex gap-2 justify-end pt-2 border-t border-border">
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => {
                          setSelectedTeacherForAssign('');
                          setTeacherEditingSubjectIds([]);
                        }}
                      >
                        Cancelar
                      </Button>
                      <Button
                        size="sm"
                        disabled={busy}
                        onClick={async () => {
                          if (
                            await mutate(
                              {
                                action: 'assignTeacher',
                                teacherId: selectedTeacherForAssign,
                                subjectIds: teacherEditingSubjectIds,
                              },
                              `Materias asignadas con éxito a ${targetTeacher?.name}.`
                            )
                          ) {
                            setSelectedTeacherForAssign('');
                            setTeacherEditingSubjectIds([]);
                          }
                        }}
                      >
                        <Save size={14} />
                        Guardar asignaciones
                      </Button>
                    </div>
                  </div>
                );
              })()}
            {resetUserId &&
              (teachers.some((t) => t.id === resetUserId) ||
                admins.some((a) => a.id === resetUserId)) &&
              (() => {
                const targetUser = data.users.find((u) => u.id === resetUserId);
                return (
                  <div className="mt-4 p-4 rounded-lg border bg-stone-50 dark:bg-stone-900 flex flex-col gap-2">
                    <strong className="text-xs font-semibold">
                      Restablecer contraseña para {targetUser?.name}:
                    </strong>
                    <div className="flex gap-2">
                      <input
                        type="password"
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        placeholder="Nueva contraseña (mínimo 6 caracteres)"
                        className="text-xs p-2 border rounded flex-1 bg-background"
                        minLength={6}
                      />
                      <Button
                        size="sm"
                        disabled={busy || newPassword.length < 6}
                        onClick={async () => {
                          if (
                            await mutate(
                              {
                                action: 'resetPassword',
                                userId: resetUserId,
                                password: newPassword,
                              },
                              `Contraseña actualizada para ${targetUser?.name}.`
                            )
                          ) {
                            setResetUserId('');
                            setNewPassword('');
                          }
                        }}
                      >
                        <Save size={14} />
                        Guardar clave
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => {
                          setResetUserId('');
                          setNewPassword('');
                        }}
                      >
                        Cancelar
                      </Button>
                    </div>
                  </div>
                );
              })()}
          </section>
          <section className="admin-card admin-create">
            <div className="admin-card-header">
              <div>
                <span className="eyebrow">NUEVO INTEGRANTE</span>
                <h2>
                  <Plus size={19} />
                  Registrar nuevo profesor
                </h2>
              </div>
            </div>
            <p className="admin-help">
              Crea una cuenta docente asignándole una institución o materias específicas (Principio
              de mínimo privilegio: solo tendrá acceso a su institución asignada).
            </p>
            <form
              onSubmit={async (e) => {
                const node = e.currentTarget,
                  input = form(e);
                if (!teacherInstitution && teacherSubjectIds.length === 0) {
                  setError('Debes asignar al docente a una institución o al menos a una materia.');
                  return;
                }
                if (
                  await mutate(
                    {
                      ...input,
                      action: 'teacher',
                      institutionId: teacherInstitution,
                      subjectIds: teacherSubjectIds,
                    },
                    'Profesor registrado y asignado con éxito.'
                  )
                ) {
                  node.reset();
                  setTeacherInstitution('');
                  setTeacherSubjectIds([]);
                }
              }}
            >
              <label>
                Nombre completo
                <input
                  name="name"
                  required
                  maxLength={100}
                  placeholder="Ej. Prof. Andrea Gómez"
                  autoComplete="off"
                />
              </label>
              <label>
                Correo o usuario docente
                <input
                  name="username"
                  required
                  minLength={3}
                  maxLength={100}
                  placeholder="andrea.gomez@campus.edu"
                  autoComplete="off"
                />
              </label>
              <label>
                Contraseña inicial
                <input
                  name="password"
                  type="password"
                  required
                  minLength={10}
                  maxLength={256}
                  placeholder="Mínimo 10 caracteres"
                  autoComplete="new-password"
                />
                <small>
                  Mínimo 10 caracteres. Entrega las credenciales al docente para su primer ingreso.
                </small>
              </label>
              <label>
                Institución asignada
                <select
                  value={teacherInstitution}
                  onChange={(e) => {
                    setTeacherInstitution(e.target.value);
                    setTeacherSubjectIds([]);
                  }}
                  required
                >
                  <option value="">Seleccionar institución asignada</option>
                  {data.institutions.map((i) => (
                    <option key={i.id} value={i.id}>
                      {i.name} ({i.shortName})
                    </option>
                  ))}
                </select>
              </label>
              {teacherInstitution &&
                (() => {
                  const availSubs = data.subjects.filter(
                    (s) => s.institutionId === teacherInstitution
                  );
                  return (
                    <fieldset className="mt-2 p-3 border rounded-lg bg-stone-50 dark:bg-stone-900/40">
                      <legend className="text-xs font-semibold px-1">
                        Materias asignadas (opcional: si no marcas ninguna, tendrá acceso a todas
                        las de la institución)
                      </legend>
                      {availSubs.length > 0 ? (
                        <div className="grid gap-2 mt-1">
                          {availSubs.map((s) => (
                            <label
                              key={s.id}
                              className="checkbox-label text-xs flex items-center gap-2 cursor-pointer"
                            >
                              <input
                                type="checkbox"
                                checked={teacherSubjectIds.includes(s.id)}
                                onChange={(ev) =>
                                  setTeacherSubjectIds((ids) =>
                                    ev.target.checked
                                      ? [...ids, s.id]
                                      : ids.filter((x) => x !== s.id)
                                  )
                                }
                              />
                              <span>
                                <strong>{s.name}</strong>{' '}
                                <span className="text-muted-foreground">({s.code})</span>
                              </span>
                            </label>
                          ))}
                        </div>
                      ) : (
                        <p className="text-xs text-muted-foreground">
                          Esta institución aún no tiene materias registradas.
                        </p>
                      )}
                    </fieldset>
                  );
                })()}
              <Button disabled={busy}>
                <Plus size={15} />
                Registrar profesor
              </Button>
            </form>
          </section>
        </div>
      )}

      {editingLesson && (
        <LessonEditorModal
          initialTitle={editingLesson.title}
          initialSubtitle={editingLesson.subtitle}
          initialFrames={editingLesson.frames}
          subjectId={editingLesson.subjectId}
          topicId={editingLesson.topicId}
          topicName={editingLesson.topicName}
          lessonId={editingLesson.lessonId}
          onSave={async (lessonData) => {
            const success = await mutate(
              {
                action: 'saveLesson',
                ...lessonData,
              },
              lessonData.publish
                ? 'Clase guardada y publicada con éxito.'
                : 'Clase guardada como borrador.'
            );
            if (success) {
              await reloadCampus();
            }
          }}
          onClose={() => setEditingLesson(null)}
        />
      )}
    </main>
  );
}
