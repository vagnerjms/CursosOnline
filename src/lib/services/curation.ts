import { COURSE_STATUS, type CourseStatus } from "@/lib/domain/constants";

export type CurationAction =
  | "SUBMIT_FOR_REVIEW"
  | "APPROVE"
  | "REQUEST_CHANGES"
  | "REJECT"
  | "ARCHIVE"
  | "RETURN_TO_DRAFT";

const TRANSITIONS: Record<CourseStatus, Partial<Record<CurationAction, CourseStatus>>> = {
  [COURSE_STATUS.DRAFT]: {
    SUBMIT_FOR_REVIEW: COURSE_STATUS.IN_REVIEW,
    ARCHIVE: COURSE_STATUS.ARCHIVED,
  },
  [COURSE_STATUS.IN_REVIEW]: {
    APPROVE: COURSE_STATUS.PUBLISHED,
    REQUEST_CHANGES: COURSE_STATUS.CHANGES_REQUESTED,
    REJECT: COURSE_STATUS.REJECTED,
  },
  [COURSE_STATUS.CHANGES_REQUESTED]: {
    SUBMIT_FOR_REVIEW: COURSE_STATUS.IN_REVIEW,
    RETURN_TO_DRAFT: COURSE_STATUS.DRAFT,
  },
  [COURSE_STATUS.REJECTED]: {
    RETURN_TO_DRAFT: COURSE_STATUS.DRAFT,
    SUBMIT_FOR_REVIEW: COURSE_STATUS.IN_REVIEW,
  },
  [COURSE_STATUS.PUBLISHED]: {
    ARCHIVE: COURSE_STATUS.ARCHIVED,
    REQUEST_CHANGES: COURSE_STATUS.CHANGES_REQUESTED,
  },
  [COURSE_STATUS.ARCHIVED]: {
    RETURN_TO_DRAFT: COURSE_STATUS.DRAFT,
    APPROVE: COURSE_STATUS.PUBLISHED,
  },
};

export function resolveCurationTransition(
  currentStatus: CourseStatus,
  action: CurationAction
): { allowed: true; nextStatus: CourseStatus } | { allowed: false; reason: string } {
  const nextStatus = TRANSITIONS[currentStatus]?.[action];
  if (!nextStatus) {
    return {
      allowed: false,
      reason: `A ação "${action}" não é permitida para um curso com status "${currentStatus}".`,
    };
  }
  return { allowed: true, nextStatus };
}

/**
 * Campos cuja alteração em um curso já PUBLICADO exige re-curadoria administrativa
 * (para proteger preço, carga horária certificada, critérios de aprovação e texto do diploma).
 */
export const CRITICAL_PUBLISHED_FIELDS = [
  "priceCents",
  "workloadHours",
  "minQuizScore",
  "syllabusSummary",
  "certTitleOverride",
  "certDescriptionText",
  "certSignatureName",
  "certSignatureRole",
] as const;

export type CriticalPublishedField = (typeof CRITICAL_PUBLISHED_FIELDS)[number];

const FIELD_LABELS: Record<string, string> = {
  priceCents: "Preço do curso",
  workloadHours: "Carga horária certificada",
  minQuizScore: "Nota mínima de aprovação",
  syllabusSummary: "Ementa resumida",
  certTitleOverride: "Título no certificado",
  certDescriptionText: "Texto do certificado",
  certSignatureName: "Assinatura do certificado",
  certSignatureRole: "Cargo na assinatura",
};

export function classifyCourseChanges(
  currentCourse: Record<string, unknown>,
  proposedPatch: Record<string, unknown>
): {
  directUpdates: Record<string, unknown>;
  criticalUpdates: Record<string, unknown>;
  criticalSummary: string;
} {
  const criticalSet = new Set<string>(CRITICAL_PUBLISHED_FIELDS);
  const directUpdates: Record<string, unknown> = {};
  const criticalUpdates: Record<string, unknown> = {};
  const changedLabels: string[] = [];

  for (const [key, value] of Object.entries(proposedPatch)) {
    if (value === undefined) continue;
    const currentValue = currentCourse[key] ?? null;
    const normalizedNew = value ?? null;
    if (currentValue === normalizedNew) continue;

    if (criticalSet.has(key)) {
      criticalUpdates[key] = value;
      changedLabels.push(FIELD_LABELS[key] || key);
    } else {
      directUpdates[key] = value;
    }
  }

  return {
    directUpdates,
    criticalUpdates,
    criticalSummary: changedLabels.join(", "),
  };
}
