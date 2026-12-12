"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type { User } from "firebase/auth";
import type { StudyData } from "@/types";
import { StudyDataContext } from "@/providers/study-data-context";
import type { AuthStatus } from "@/providers/AuthProvider";
import {
  addAssignment as createAssignment,
  addReminder as createReminder,
  addSubject as createSubject,
  deleteAssignment as removeAssignment,
  deleteReminder as removeReminder,
  deleteSubject as removeSubject,
  emptyStudyData,
  prepareUserStudyData,
  resetStudyData as clearStudyData,
  setReminderCompleted as changeReminderCompletion,
  subscribeToStudyData,
  updateAssignment as saveAssignment,
  updateReminder as saveReminder,
  updateSubject as saveSubject,
  type StudyDataStatus,
} from "@/lib/study-data-store";

function getLoadErrorMessage(error: unknown, fallback: string): string {
  if (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === "permission-denied"
  ) {
    return "Firestore denied access. Publish this project's firestore.rules in Firebase Console, then reload StudyHub.";
  }
  return error instanceof Error ? error.message : fallback;
}

export function StudyDataProvider({
  user,
  authStatus,
  authError,
  children,
}: {
  user: User | null;
  authStatus: AuthStatus;
  authError: string | null;
  children: ReactNode;
}) {
  const [data, setData] = useState<StudyData>(emptyStudyData);
  const [status, setStatus] = useState<StudyDataStatus>("loading");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (authStatus !== "authenticated" || !user) return;

    let active = true;
    let unsubscribe = () => {};
    const received = new Set<string>();

    void prepareUserStudyData(user).then(
      () => {
        if (!active) return;
        unsubscribe = subscribeToStudyData(user.uid, {
          subjects: (subjects) => {
            if (!active) return;
            received.add("subjects");
            setData((current) => ({ ...current, subjects }));
            if (received.size === 3) {
              setStatus("ready");
              setError(null);
            }
          },
          assignments: (assignments) => {
            if (!active) return;
            received.add("assignments");
            setData((current) => ({ ...current, assignments }));
            if (received.size === 3) {
              setStatus("ready");
              setError(null);
            }
          },
          reminders: (reminders) => {
            if (!active) return;
            received.add("reminders");
            setData((current) => ({ ...current, reminders }));
            if (received.size === 3) {
              setStatus("ready");
              setError(null);
            }
          },
          error: (loadError) => {
            if (!active) return;
            setStatus("error");
            setError(getLoadErrorMessage(loadError, "StudyHub could not load your Firestore data."));
          },
        });
      },
      (loadError: unknown) => {
        if (!active) return;
        setStatus("error");
        setError(getLoadErrorMessage(loadError, "StudyHub could not prepare your Firestore data."));
      },
    );

    return () => {
      active = false;
      unsubscribe();
    };
  }, [authStatus, user]);

  const contextStatus = authStatus === "error" ? "error" : status;
  const contextError = authStatus === "error" ? authError : error;

  const addSubject = useCallback(
    async (input: Parameters<typeof createSubject>[1]) =>
      createSubject(requireUserId(user), input, data),
    [data, user],
  );
  const updateSubject = useCallback(
    async (subjectId: string, input: Parameters<typeof saveSubject>[2]) =>
      saveSubject(requireUserId(user), subjectId, input, data),
    [data, user],
  );
  const deleteSubject = useCallback(
    async (subjectId: string) => removeSubject(requireUserId(user), subjectId),
    [user],
  );
  const addAssignment = useCallback(
    async (input: Parameters<typeof createAssignment>[1]) =>
      createAssignment(requireUserId(user), input, data),
    [data, user],
  );
  const updateAssignment = useCallback(
    async (assignmentId: string, input: Parameters<typeof saveAssignment>[2]) =>
      saveAssignment(requireUserId(user), assignmentId, input, data),
    [data, user],
  );
  const deleteAssignment = useCallback(
    async (assignmentId: string) => removeAssignment(requireUserId(user), assignmentId),
    [user],
  );
  const addReminder = useCallback(
    async (input: Parameters<typeof createReminder>[1]) =>
      createReminder(requireUserId(user), input),
    [user],
  );
  const updateReminder = useCallback(
    async (reminderId: string, input: Parameters<typeof saveReminder>[2]) =>
      saveReminder(requireUserId(user), reminderId, input, data),
    [data, user],
  );
  const setReminderCompleted = useCallback(
    async (reminderId: string, isCompleted: boolean) =>
      changeReminderCompletion(requireUserId(user), reminderId, isCompleted, data),
    [data, user],
  );
  const deleteReminder = useCallback(
    async (reminderId: string) => removeReminder(requireUserId(user), reminderId),
    [user],
  );
  const resetStudyData = useCallback(
    async () => clearStudyData(requireUserId(user)),
    [user],
  );

  const value = useMemo(
    () => ({
      data,
      status: contextStatus,
      error: contextError,
      addSubject,
      updateSubject,
      deleteSubject,
      addAssignment,
      updateAssignment,
      deleteAssignment,
      addReminder,
      updateReminder,
      setReminderCompleted,
      deleteReminder,
      resetStudyData,
    }),
    [
      data,
      contextStatus,
      contextError,
      addSubject,
      updateSubject,
      deleteSubject,
      addAssignment,
      updateAssignment,
      deleteAssignment,
      addReminder,
      updateReminder,
      setReminderCompleted,
      deleteReminder,
      resetStudyData,
    ],
  );

  return <StudyDataContext.Provider value={value}>{children}</StudyDataContext.Provider>;
}

function requireUserId(user: User | null): string {
  if (!user) throw new Error("Sign in to access your StudyHub data.");
  return user.uid;
}
