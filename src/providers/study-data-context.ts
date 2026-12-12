"use client";

import { createContext, useContext } from "react";
import type { Assignment, Reminder, StudyData, Subject } from "@/types";
import type {
  AssignmentInput,
  ReminderInput,
  StudyDataStatus,
  SubjectInput,
} from "@/lib/study-data-store";

interface StudyDataContextValue {
  data: StudyData;
  status: StudyDataStatus;
  error: string | null;
  addSubject: (input: SubjectInput) => Promise<Subject>;
  updateSubject: (subjectId: string, input: SubjectInput) => Promise<Subject>;
  deleteSubject: (subjectId: string) => Promise<void>;
  addAssignment: (input: AssignmentInput) => Promise<Assignment>;
  updateAssignment: (assignmentId: string, input: AssignmentInput) => Promise<Assignment>;
  deleteAssignment: (assignmentId: string) => Promise<void>;
  addReminder: (input: ReminderInput) => Promise<Reminder>;
  updateReminder: (reminderId: string, input: ReminderInput) => Promise<Reminder>;
  setReminderCompleted: (reminderId: string, isCompleted: boolean) => Promise<Reminder>;
  deleteReminder: (reminderId: string) => Promise<void>;
  resetStudyData: () => Promise<void>;
}

export const StudyDataContext = createContext<StudyDataContextValue | null>(null);

export function useStudyData(): StudyDataContextValue {
  const context = useContext(StudyDataContext);
  if (!context) throw new Error("useStudyData must be used within a StudyDataProvider.");
  return context;
}
