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
