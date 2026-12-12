import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from "firebase/firestore";
import type { User } from "firebase/auth";
import type { Assignment, Reminder, StudyData, Subject } from "@/types";
import {
  createEmptyStudyData,
  parseStudyData,
  STUDY_DATA_STORAGE_KEY,
} from "@/lib/study-data";
import { getFirebaseDb } from "@/lib/firebase";

export type StudyDataStatus = "loading" | "ready" | "error";
export type SubjectInput = Pick<Subject, "subjectName" | "description" | "color">;
export type AssignmentInput = Pick<
  Assignment,
  | "title"
  | "description"
  | "subjectId"
  | "dueDate"
  | "startDate"
  | "startReminderDays"
  | "startReminderType"
  | "priority"
  | "status"
>;
export type ReminderInput = Pick<
  Reminder,
  "title" | "description" | "reminderDate" | "isCompleted"
>;

const LEGACY_DATA_OWNER_KEY = "studyhub.firebase.legacy-data-owner.v1";
const MIGRATION_DOCUMENT_ID = "legacy-local-storage-v1";
const WRITE_BATCH_LIMIT = 450;
const ASSIGNMENT_IMPORT_BATCH_LIMIT = 10;

function getErrorMessage(error: unknown, fallback: string): string {
  return error instanceof Error ? error.message : fallback;
}

function requireText(value: string, field: string): string {
  const trimmed = value.trim();
  if (!trimmed) throw new Error(`${field} is required.`);
  return trimmed;
}

function requireDate(value: string, field: string): string {
  if (!value || Number.isNaN(Date.parse(value))) {
    throw new Error(`${field} must be a valid date.`);
  }
  return value;
}

function validateSubjectInput(input: SubjectInput, current: Subject[], subjectId?: string) {
  const subjectName = requireText(input.subjectName, "Subject name");
  if (
    current.some(
      (subject) =>
        subject.subjectId !== subjectId &&
        subject.subjectName.trim().toLocaleLowerCase() === subjectName.toLocaleLowerCase(),
    )
  ) {
    throw new Error("A subject with this name already exists.");
  }
  if (!/^#[\da-f]{6}$/i.test(input.color)) throw new Error("Choose a valid subject color.");
  return { ...input, subjectName, description: input.description.trim() };
}

function validateAssignmentInput(
  input: AssignmentInput,
  data: StudyData,
  allowUnassigned = false,
): AssignmentInput {
  const title = requireText(input.title, "Assignment title");
  requireDate(input.dueDate, "Due date");
  const dueDate = input.dueDate.slice(0, 10);
  const startDate = (input.startDate ?? dueDate).slice(0, 10);
  requireDate(startDate, "Start date");
  if (startDate > dueDate) throw new Error("Start date cannot be later than the due date.");
  if (
    input.startReminderType !== undefined &&
    input.startReminderType !== "preset" &&
    input.startReminderType !== "custom"
  ) {
    throw new Error("Choose a valid start reminder type.");
  }
  if (
    input.startReminderDays !== undefined &&
    (!Number.isInteger(input.startReminderDays) || input.startReminderDays < 0)
  ) {
    throw new Error("Choose a valid number of reminder days.");
  }
  if (
    (input.subjectId === null && !allowUnassigned) ||
    (input.subjectId !== null &&
      !data.subjects.some((subject) => subject.subjectId === input.subjectId))
  ) {
    throw new Error("Choose an existing subject for this assignment.");
  }
  if (!["Low", "Medium", "High"].includes(input.priority)) {
    throw new Error("Choose a valid assignment priority.");
  }
  if (!["Pending", "In Progress", "Completed"].includes(input.status)) {
    throw new Error("Choose a valid assignment status.");
  }
  return {
    ...input,
    dueDate,
    startDate,
    startReminderDays: input.startReminderDays ?? 0,
    startReminderType: input.startReminderType ?? "preset",
    title,
    description: input.description.trim(),
  };
}

function validateReminderInput(input: ReminderInput): ReminderInput {
  const title = requireText(input.title, "Reminder title");
  requireDate(input.reminderDate, "Reminder date and time");
  return { ...input, title, description: input.description.trim() };
}

function userCollection(userId: string, name: string) {
  return collection(getFirebaseDb(), "users", userId, name);
}

function userDocument(userId: string, collectionName: string, documentId: string) {
  return doc(getFirebaseDb(), "users", userId, collectionName, documentId);
}

export async function prepareUserStudyData(user: User): Promise<void> {
  const db = getFirebaseDb();
  const userRef = doc(db, "users", user.uid);
  const profile = await getDoc(userRef);
  if (!profile.exists()) {
    const profileData: {
      uid: string;
      email: string;
      createdAt: string;
      fullName?: string;
    } = {
      uid: user.uid,
      email: user.email ?? "",
      createdAt: new Date().toISOString(),
    };
    if (user.displayName) profileData.fullName = user.displayName;
    await setDoc(userRef, profileData, { merge: true });
  } else if (
    profile.data().uid !== user.uid ||
    profile.data().email !== (user.email ?? "")
  ) {
    await setDoc(
      userRef,
      { uid: user.uid, email: user.email ?? "" },
      { merge: true },
    );
  }

  await importLegacyLocalData(user.uid);
}

async function importLegacyLocalData(userId: string): Promise<void> {
  const db = getFirebaseDb();
  const migrationRef = doc(db, "users", userId, "meta", MIGRATION_DOCUMENT_ID);
  const migration = await getDoc(migrationRef);
  if (migration.exists()) return;

  let serialized: string | null;
  let claimedUserId: string | null;
  try {
    claimedUserId = window.localStorage.getItem(LEGACY_DATA_OWNER_KEY);
    serialized = window.localStorage.getItem(STUDY_DATA_STORAGE_KEY);
    if (claimedUserId && claimedUserId !== userId) {
      await setDoc(migrationRef, { userId, skippedExistingBrowserData: true });
      return;
    }
    if (!claimedUserId) window.localStorage.setItem(LEGACY_DATA_OWNER_KEY, userId);
  } catch (storageError) {
    throw new Error(
      `StudyHub could not safely check existing browser data: ${getErrorMessage(storageError, "browser storage is unavailable")}`,
    );
  }

  const legacyData = parseStudyData(serialized);
  const records = [
    ...legacyData.subjects.map((record) => ({
      collectionName: "subjects",
      documentId: record.subjectId,
      value: { ...record, userId },
    })),
    ...legacyData.assignments.map((record) => ({
      collectionName: "assignments",
      documentId: record.assignmentId,
      value: { ...record, userId },
    })),
    ...legacyData.reminders.map((record) => ({
      collectionName: "reminders",
      documentId: record.reminderId,
      value: { ...record, userId },
    })),
  ];

  async function writeRecords(
    items: typeof records,
    batchLimit: number,
  ): Promise<void> {
    for (let offset = 0; offset < items.length; offset += batchLimit) {
      const batch = writeBatch(db);
      for (const record of items.slice(offset, offset + batchLimit)) {
        batch.set(
          doc(db, "users", userId, record.collectionName, record.documentId),
          record.value,
        );
      }
      await batch.commit();
    }
  }

  await writeRecords(records.filter((record) => record.collectionName === "subjects"), WRITE_BATCH_LIMIT);
  await writeRecords(
    records.filter((record) => record.collectionName === "assignments"),
    ASSIGNMENT_IMPORT_BATCH_LIMIT,
  );
  await writeRecords(records.filter((record) => record.collectionName === "reminders"), WRITE_BATCH_LIMIT);
  await setDoc(migrationRef, { userId, importedCount: records.length });

  try {
    window.localStorage.removeItem(STUDY_DATA_STORAGE_KEY);
  } catch (storageError) {
    throw new Error(
      `Your Firestore data was imported, but old browser data could not be removed: ${getErrorMessage(storageError, "browser storage is unavailable")}`,
    );
  }
}

interface StudyDataListeners {
  subjects: (records: Subject[]) => void;
  assignments: (records: Assignment[]) => void;
  reminders: (records: Reminder[]) => void;
  error: (error: unknown) => void;
}

export function subscribeToStudyData(
  userId: string,
  listeners: StudyDataListeners,
): Unsubscribe {
  const subjects = onSnapshot(
    userCollection(userId, "subjects"),
    (snapshot) =>
      listeners.subjects(
        snapshot.docs.map((item) => ({ ...item.data(), subjectId: item.id }) as Subject),
      ),
    listeners.error,
  );
  const assignments = onSnapshot(
    userCollection(userId, "assignments"),
    (snapshot) =>
      listeners.assignments(
        snapshot.docs.map((item) => ({ ...item.data(), assignmentId: item.id }) as Assignment),
      ),
    listeners.error,
  );
  const reminders = onSnapshot(
    userCollection(userId, "reminders"),
    (snapshot) =>
      listeners.reminders(
        snapshot.docs.map((item) => ({ ...item.data(), reminderId: item.id }) as Reminder),
      ),
    listeners.error,
  );

  return () => {
    subjects();
    assignments();
    reminders();
  };
}

export async function addSubject(
  userId: string,
  input: SubjectInput,
  current: StudyData,
): Promise<Subject> {
  const subject = {
    ...validateSubjectInput(input, current.subjects),
    createdAt: new Date().toISOString(),
    userId,
  };
  const reference = await addDoc(userCollection(userId, "subjects"), subject);
  return { ...subject, subjectId: reference.id };
}

export async function updateSubject(
  userId: string,
  subjectId: string,
  input: SubjectInput,
  current: StudyData,
): Promise<Subject> {
  const existing = current.subjects.find((item) => item.subjectId === subjectId);
  if (!existing) throw new Error("This subject no longer exists.");
  const updated = {
    ...existing,
    ...validateSubjectInput(input, current.subjects, subjectId),
    userId,
  };
  await setDoc(userDocument(userId, "subjects", subjectId), updated);
  return updated;
}

export async function deleteSubject(userId: string, subjectId: string): Promise<void> {
  const assignments = await getDocs(
    query(userCollection(userId, "assignments"), where("subjectId", "==", subjectId)),
  );
  const updates = assignments.docs.map((item) => item.ref);

  for (let offset = 0; offset < updates.length; offset += WRITE_BATCH_LIMIT) {
    const batch = writeBatch(getFirebaseDb());
    for (const reference of updates.slice(offset, offset + WRITE_BATCH_LIMIT)) {
      batch.update(reference, { subjectId: null, userId });
    }
    await batch.commit();
  }
  await deleteDoc(userDocument(userId, "subjects", subjectId));
}

export async function addAssignment(
  userId: string,
  input: AssignmentInput,
  current: StudyData,
): Promise<Assignment> {
  const assignment = {
    ...validateAssignmentInput(input, current),
    createdAt: new Date().toISOString(),
    userId,
  };
  const reference = await addDoc(userCollection(userId, "assignments"), assignment);
  return { ...assignment, assignmentId: reference.id };
}

export async function updateAssignment(
  userId: string,
  assignmentId: string,
  input: AssignmentInput,
  current: StudyData,
): Promise<Assignment> {
  const existing = current.assignments.find((item) => item.assignmentId === assignmentId);
  if (!existing) throw new Error("This assignment no longer exists.");
  const updated = {
    ...existing,
    ...validateAssignmentInput(input, current, existing.subjectId === null),
    userId,
  };
  await setDoc(userDocument(userId, "assignments", assignmentId), updated);
  return updated;
}

export async function deleteAssignment(userId: string, assignmentId: string): Promise<void> {
  await deleteDoc(userDocument(userId, "assignments", assignmentId));
}

export async function addReminder(
  userId: string,
  input: ReminderInput,
): Promise<Reminder> {
  const reminder = {
    ...validateReminderInput(input),
    createdAt: new Date().toISOString(),
    userId,
  };
  const reference = await addDoc(userCollection(userId, "reminders"), reminder);
  return { ...reminder, reminderId: reference.id };
}

export async function updateReminder(
  userId: string,
  reminderId: string,
  input: ReminderInput,
  current: StudyData,
): Promise<Reminder> {
  const existing = current.reminders.find((item) => item.reminderId === reminderId);
  if (!existing) throw new Error("This reminder no longer exists.");
  const updated = { ...existing, ...validateReminderInput(input), userId };
  await setDoc(userDocument(userId, "reminders", reminderId), updated);
  return updated;
}

export async function setReminderCompleted(
  userId: string,
  reminderId: string,
  isCompleted: boolean,
  current: StudyData,
): Promise<Reminder> {
  const existing = current.reminders.find((item) => item.reminderId === reminderId);
  if (!existing) throw new Error("This reminder no longer exists.");
  const updated = { ...existing, isCompleted, userId };
  await updateDoc(userDocument(userId, "reminders", reminderId), { isCompleted, userId });
  return updated;
}

export async function deleteReminder(userId: string, reminderId: string): Promise<void> {
  await deleteDoc(userDocument(userId, "reminders", reminderId));
}

export async function resetStudyData(userId: string): Promise<void> {
  const db = getFirebaseDb();
  const collections = ["subjects", "assignments", "reminders"];
  const snapshots = await Promise.all(
    collections.map((name) => getDocs(userCollection(userId, name))),
  );
  const references = snapshots.flatMap((snapshot) => snapshot.docs.map((item) => item.ref));

  for (let offset = 0; offset < references.length; offset += WRITE_BATCH_LIMIT) {
    const batch = writeBatch(db);
    for (const reference of references.slice(offset, offset + WRITE_BATCH_LIMIT)) {
      batch.delete(reference);
    }
    await batch.commit();
  }
}

export function emptyStudyData(): StudyData {
  return createEmptyStudyData();
}
