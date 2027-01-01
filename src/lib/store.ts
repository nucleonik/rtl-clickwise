import crypto from "crypto";
import { getDb } from "./firebase-admin";

export type UserRole = "ADMIN" | "EMPLOYEE";
export type InviteStatus = "PENDING" | "ACCEPTED" | "EXPIRED" | "REVOKED";
export type TrainingStatus = "DRAFT" | "PUBLISHED" | "ARCHIVED";
export type AssignmentStatus =
  | "NOT_STARTED"
  | "WATCHING"
  | "QUIZ_PENDING"
  | "COMPLETED";

export interface UserDoc {
  id: string;
  email: string;
  name: string;
  passwordHash: string;
  role: UserRole;
  department: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface InvitationDoc {
  id: string;
  email: string;
  name: string | null;
  department: string | null;
  role: UserRole;
  tokenHash: string;
  inviteUrl: string | null;
  status: InviteStatus;
  expiresAt: string;
  acceptedAt: string | null;
  invitedById: string;
  createdAt: string;
}

export interface QuestionOptionDoc {
  id: string;
  orderIndex: number;
  text: string;
  isCorrect: boolean;
}

export interface QuestionDoc {
  id: string;
  orderIndex: number;
  prompt: string;
  explanation: string | null;
  options: QuestionOptionDoc[];
}

export interface TrainingDoc {
  id: string;
  title: string;
  description: string;
  category: string;
  youtubeUrl: string;
  youtubeVideoId: string;
  durationSeconds: number;
  passingScorePercent: number;
  maxAttempts: number | null;
  pauseOnTabBlur: boolean;
  allowRewind: boolean;
  shuffleQuestions: boolean;
  status: TrainingStatus;
  publishedAt: string | null;
  defaultDueDate: string | null;
  createdById: string;
  createdAt: string;
  updatedAt: string;
  questions: QuestionDoc[];
}

export interface QuizAttemptDoc {
  id: string;
  attemptNumber: number;
  scorePercent: number;
  correctCount: number;
  totalQuestions: number;
  passed: boolean;
  answersJson: string;
  submittedAt: string;
}

export interface AssignmentDoc {
  id: string;
  userId: string;
  trainingId: string;
  status: AssignmentStatus;
  dueDate: string | null;
  assignedAt: string;
  maxWatchedSecond: number;
  verifiedWatchedSeconds: number;
  detectedDurationSec: number | null;
  lastHeartbeatAt: string | null;
  videoCompletedAt: string | null;
  completedAt: string | null;
  bestScorePercent: number | null;
  certificateCode: string | null;
  attempts: QuizAttemptDoc[];
}

export interface EmailLogDoc {
  id: string;
  recipient: string;
  subject: string;
  type: string;
  status: string;
  preview: string | null;
  error: string | null;
  createdAt: string;
}

export interface PasswordResetDoc {
  id: string;
  userId: string;
  email: string;
  tokenHash: string;
  status: "PENDING" | "USED" | "EXPIRED" | "REVOKED";
  expiresAt: string;
  usedAt: string | null;
  requestedByAdminId: string;
  createdAt: string;
}

export interface SystemEmailSettingsDoc {
  id: "system_email";
  fromName: string;
  email: string;
  smtpHost: string;
  smtpPort: number;
  smtpSecure: boolean;
  encryptedPass: string;
  updatedById: string;
  updatedByEmail: string;
  updatedAt: string;
}

export interface PhishingSenderDoc {
  id: string;
  label: string;
  fromName: string;
  email: string;
  smtpHost: string;
  smtpPort: number;
  smtpSecure: boolean;
  encryptedPass: string;
  createdById: string;
  createdAt: string;
}

export interface PhishingCampaignDoc {
  id: string;
  name: string;
  senderId: string;
  senderLabel: string;
  senderEmail: string;
  senderFromName: string;
  subject: string;
  bodyText: string;
  linkLabel: string;
  teachableTitle: string;
  teachableMessage: string;
  redFlags: string[];
  remedialTrainingId: string | null;
  remedialTrainingTitle: string | null;
  remedialDueDays: number;
  sendRemedialEmail: boolean;
  totalTargeted: number;
  totalSent: number;
  totalFailed: number;
  createdById: string;
  sentAt: string;
  createdAt: string;
}

export interface PhishingTargetDoc {
  id: string; // unguessable tracking token
  campaignId: string;
  userId: string;
  employeeName: string;
  employeeEmail: string;
  department: string;
  deliveryStatus: "SENT" | "FAILED";
  deliveryError: string | null;
  sentAt: string;
  openedAt: string | null;
  openCount: number;
  clickedAt: string | null;
  clickCount: number;
  lastUserAgent: string | null;
  remedialAssignmentId: string | null;
  remedialAssignedAt: string | null;
}

export function newId(): string {
  return crypto.randomBytes(12).toString("hex");
}

function col(name: string) {
  return getDb().collection(name);
}

// ============================================================================
// USERS
// ============================================================================

export async function getUserById(id: string): Promise<UserDoc | null> {
  const snap = await col("users").doc(id).get();
  if (!snap.exists) return null;
  return { id: snap.id, ...(snap.data() as Omit<UserDoc, "id">) };
}

export async function getUserByEmail(email: string): Promise<UserDoc | null> {
  const normalized = email.trim().toLowerCase();
  const snap = await col("users")
    .where("email", "==", normalized)
    .limit(1)
    .get();
  if (snap.empty) return null;
  const doc = snap.docs[0];
  return { id: doc.id, ...(doc.data() as Omit<UserDoc, "id">) };
}

export async function listUsers(): Promise<UserDoc[]> {
  const snap = await col("users").get();
  const users = snap.docs.map((d) => ({
    id: d.id,
    ...(d.data() as Omit<UserDoc, "id">),
  }));
  return users.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function createUser(
  data: Omit<UserDoc, "id" | "createdAt" | "updatedAt">
): Promise<UserDoc> {
  const id = newId();
  const now = new Date().toISOString();
  const doc: UserDoc = {
    id,
    ...data,
    email: data.email.trim().toLowerCase(),
    createdAt: now,
    updatedAt: now,
  };
  await col("users").doc(id).set(doc);
  return doc;
}

export async function updateUser(
  id: string,
  patch: Partial<Omit<UserDoc, "id" | "createdAt">>
): Promise<UserDoc> {
  const now = new Date().toISOString();
  const ref = col("users").doc(id);
  await ref.update({ ...patch, updatedAt: now });
  const updated = await ref.get();
  return { id: updated.id, ...(updated.data() as Omit<UserDoc, "id">) };
}

export async function deleteUserCascade(
  id: string
): Promise<{ deletedAssignments: number; deletedInvitations: number }> {
  const db = getDb();
  const user = await getUserById(id);
  if (!user) {
    return { deletedAssignments: 0, deletedInvitations: 0 };
  }

  const [assignmentSnap, inviteSnap] = await Promise.all([
    col("assignments").where("userId", "==", id).get(),
    col("invitations").where("email", "==", user.email).get(),
  ]);

  const refs = [
    col("users").doc(id),
    ...assignmentSnap.docs.map((d) => d.ref),
    ...inviteSnap.docs.map((d) => d.ref),
  ];

  // Firestore batches support up to 500 operations each
  for (let i = 0; i < refs.length; i += 450) {
    const batch = db.batch();
    for (const ref of refs.slice(i, i + 450)) {
      batch.delete(ref);
    }
    await batch.commit();
  }

  return {
    deletedAssignments: assignmentSnap.size,
    deletedInvitations: inviteSnap.size,
  };
}

// ============================================================================
// INVITATIONS
// ============================================================================

export async function getInvitationById(
  id: string
): Promise<InvitationDoc | null> {
  const snap = await col("invitations").doc(id).get();
  if (!snap.exists) return null;
  return { id: snap.id, ...(snap.data() as Omit<InvitationDoc, "id">) };
}

export async function getInvitationByTokenHash(
  tokenHash: string
): Promise<InvitationDoc | null> {
  const snap = await col("invitations")
    .where("tokenHash", "==", tokenHash)
    .limit(1)
    .get();
  if (snap.empty) return null;
  const doc = snap.docs[0];
  return { id: doc.id, ...(doc.data() as Omit<InvitationDoc, "id">) };
}

export async function listInvitations(limit = 200): Promise<InvitationDoc[]> {
  const snap = await col("invitations").get();
  const list = snap.docs.map((d) => ({
    id: d.id,
    ...(d.data() as Omit<InvitationDoc, "id">),
  }));
  return list
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, limit);
}

export async function createInvitation(
  data: Omit<InvitationDoc, "id" | "createdAt">
): Promise<InvitationDoc> {
  const id = newId();
  const doc: InvitationDoc = {
    id,
    ...data,
    email: data.email.trim().toLowerCase(),
    createdAt: new Date().toISOString(),
  };
  await col("invitations").doc(id).set(doc);
  return doc;
}

export async function updateInvitation(
  id: string,
  patch: Partial<Omit<InvitationDoc, "id" | "createdAt">>
): Promise<void> {
  await col("invitations").doc(id).update(patch);
}

export async function revokePendingInvitesForEmail(
  email: string
): Promise<void> {
  const normalized = email.trim().toLowerCase();
  const snap = await col("invitations").where("email", "==", normalized).get();
  const batch = getDb().batch();
  let count = 0;
  for (const d of snap.docs) {
    if (d.data().status === "PENDING") {
      batch.update(d.ref, { status: "REVOKED" });
      count++;
    }
  }
  if (count > 0) await batch.commit();
}

// ============================================================================
// TRAININGS (with embedded MCQ questions & options)
// ============================================================================

export async function getTrainingById(id: string): Promise<TrainingDoc | null> {
  const snap = await col("trainings").doc(id).get();
  if (!snap.exists) return null;
  const data = snap.data() as Omit<TrainingDoc, "id">;
  return {
    id: snap.id,
    ...data,
    questions: (data.questions || []).sort(
      (a, b) => a.orderIndex - b.orderIndex
    ),
  };
}

export async function listTrainings(): Promise<TrainingDoc[]> {
  const snap = await col("trainings").get();
  const list = snap.docs.map((d) => {
    const data = d.data() as Omit<TrainingDoc, "id">;
    return {
      id: d.id,
      ...data,
      questions: (data.questions || []).sort(
        (a, b) => a.orderIndex - b.orderIndex
      ),
    };
  });
  return list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function createTraining(
  data: Omit<TrainingDoc, "id" | "createdAt" | "updatedAt">
): Promise<TrainingDoc> {
  const id = newId();
  const now = new Date().toISOString();
  const doc: TrainingDoc = {
    id,
    ...data,
    createdAt: now,
    updatedAt: now,
  };
  await col("trainings").doc(id).set(doc);
  return doc;
}

export async function updateTraining(
  id: string,
  patch: Partial<Omit<TrainingDoc, "id" | "createdAt">>
): Promise<TrainingDoc> {
  const now = new Date().toISOString();
  const ref = col("trainings").doc(id);
  await ref.update({ ...patch, updatedAt: now });
  const snap = await ref.get();
  return { id: snap.id, ...(snap.data() as Omit<TrainingDoc, "id">) };
}

export async function deleteTraining(id: string): Promise<void> {
  await col("trainings").doc(id).delete();
}

// ============================================================================
// ASSIGNMENTS (doc ID = `${userId}_${trainingId}`, embedded attempts)
// ============================================================================

export function makeAssignmentId(userId: string, trainingId: string): string {
  return `${userId}_${trainingId}`;
}

export async function getAssignmentById(
  id: string
): Promise<AssignmentDoc | null> {
  const snap = await col("assignments").doc(id).get();
  if (!snap.exists) return null;
  const data = snap.data() as Omit<AssignmentDoc, "id">;
  return { id: snap.id, ...data, attempts: data.attempts || [] };
}

export async function listAssignments(): Promise<AssignmentDoc[]> {
  const snap = await col("assignments").get();
  return snap.docs.map((d) => {
    const data = d.data() as Omit<AssignmentDoc, "id">;
    return { id: d.id, ...data, attempts: data.attempts || [] };
  });
}

export async function listAssignmentsByUser(
  userId: string
): Promise<AssignmentDoc[]> {
  const snap = await col("assignments").where("userId", "==", userId).get();
  return snap.docs.map((d) => {
    const data = d.data() as Omit<AssignmentDoc, "id">;
    return { id: d.id, ...data, attempts: data.attempts || [] };
  });
}

export async function listAssignmentsByTraining(
  trainingId: string
): Promise<AssignmentDoc[]> {
  const snap = await col("assignments")
    .where("trainingId", "==", trainingId)
    .get();
  return snap.docs
    .map((d) => {
      const data = d.data() as Omit<AssignmentDoc, "id">;
      return { id: d.id, ...data, attempts: data.attempts || [] };
    })
    .sort((a, b) => b.assignedAt.localeCompare(a.assignedAt));
}

export async function createAssignment(params: {
  userId: string;
  trainingId: string;
  dueDate: string | null;
}): Promise<AssignmentDoc> {
  const id = makeAssignmentId(params.userId, params.trainingId);
  const doc: AssignmentDoc = {
    id,
    userId: params.userId,
    trainingId: params.trainingId,
    status: "NOT_STARTED",
    dueDate: params.dueDate,
    assignedAt: new Date().toISOString(),
    maxWatchedSecond: 0,
    verifiedWatchedSeconds: 0,
    detectedDurationSec: null,
    lastHeartbeatAt: null,
    videoCompletedAt: null,
    completedAt: null,
    bestScorePercent: null,
    certificateCode: null,
    attempts: [],
  };
  await col("assignments").doc(id).set(doc);
  return doc;
}

export async function updateAssignment(
  id: string,
  patch: Partial<Omit<AssignmentDoc, "id" | "userId" | "trainingId">>
): Promise<AssignmentDoc> {
  const ref = col("assignments").doc(id);
  await ref.update(patch);
  const snap = await ref.get();
  const data = snap.data() as Omit<AssignmentDoc, "id">;
  return { id: snap.id, ...data, attempts: data.attempts || [] };
}

// ============================================================================
// EMAIL LOGS
// ============================================================================

export async function createEmailLog(
  data: Omit<EmailLogDoc, "id" | "createdAt">
): Promise<EmailLogDoc> {
  const id = newId();
  const doc: EmailLogDoc = {
    id,
    ...data,
    createdAt: new Date().toISOString(),
  };
  await col("emailLogs").doc(id).set(doc);
  return doc;
}

export async function listEmailLogs(limit = 100): Promise<EmailLogDoc[]> {
  const snap = await col("emailLogs")
    .orderBy("createdAt", "desc")
    .limit(limit)
    .get();
  return snap.docs.map((d) => ({
    id: d.id,
    ...(d.data() as Omit<EmailLogDoc, "id">),
  }));
}

// ============================================================================
// SIMULATED PHISHING SENDERS, CAMPAIGNS & TARGETS
// ============================================================================

export async function listPhishingSenders(): Promise<PhishingSenderDoc[]> {
  const snap = await col("phishingSenders").get();
  return snap.docs
    .map((d) => ({
      id: d.id,
      ...(d.data() as Omit<PhishingSenderDoc, "id">),
    }))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function getPhishingSenderById(
  id: string
): Promise<PhishingSenderDoc | null> {
  const snap = await col("phishingSenders").doc(id).get();
  if (!snap.exists) return null;
  return { id: snap.id, ...(snap.data() as Omit<PhishingSenderDoc, "id">) };
}

export async function createPhishingSender(
  data: Omit<PhishingSenderDoc, "id" | "createdAt">
): Promise<PhishingSenderDoc> {
  const id = newId();
  const doc: PhishingSenderDoc = {
    id,
    ...data,
    email: data.email.trim().toLowerCase(),
    createdAt: new Date().toISOString(),
  };
  await col("phishingSenders").doc(id).set(doc);
  return doc;
}

export async function deletePhishingSender(id: string): Promise<void> {
  await col("phishingSenders").doc(id).delete();
}

export async function listPhishingCampaigns(): Promise<PhishingCampaignDoc[]> {
  const snap = await col("phishingCampaigns").get();
  return snap.docs
    .map((d) => ({
      id: d.id,
      ...(d.data() as Omit<PhishingCampaignDoc, "id">),
    }))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function getPhishingCampaignById(
  id: string
): Promise<PhishingCampaignDoc | null> {
  const snap = await col("phishingCampaigns").doc(id).get();
  if (!snap.exists) return null;
  return { id: snap.id, ...(snap.data() as Omit<PhishingCampaignDoc, "id">) };
}

export async function createPhishingCampaign(
  data: Omit<PhishingCampaignDoc, "id" | "createdAt">
): Promise<PhishingCampaignDoc> {
  const id = newId();
  const doc: PhishingCampaignDoc = {
    id,
    ...data,
    createdAt: new Date().toISOString(),
  };
  await col("phishingCampaigns").doc(id).set(doc);
  return doc;
}

export async function updatePhishingCampaign(
  id: string,
  patch: Partial<Omit<PhishingCampaignDoc, "id" | "createdAt">>
): Promise<void> {
  await col("phishingCampaigns").doc(id).update(patch);
}

export async function deletePhishingCampaignCascade(id: string): Promise<void> {
  const db = getDb();
  const targetsSnap = await col("phishingTargets")
    .where("campaignId", "==", id)
    .get();
  const refs = [
    col("phishingCampaigns").doc(id),
    ...targetsSnap.docs.map((d) => d.ref),
  ];
  for (let i = 0; i < refs.length; i += 450) {
    const batch = db.batch();
    for (const ref of refs.slice(i, i + 450)) {
      batch.delete(ref);
    }
    await batch.commit();
  }
}

export async function createPhishingTarget(
  data: PhishingTargetDoc
): Promise<PhishingTargetDoc> {
  await col("phishingTargets").doc(data.id).set(data);
  return data;
}

export async function getPhishingTargetByToken(
  token: string
): Promise<PhishingTargetDoc | null> {
  const snap = await col("phishingTargets").doc(token).get();
  if (!snap.exists) return null;
  return { id: snap.id, ...(snap.data() as Omit<PhishingTargetDoc, "id">) };
}

export async function updatePhishingTarget(
  token: string,
  patch: Partial<Omit<PhishingTargetDoc, "id" | "campaignId" | "userId">>
): Promise<void> {
  await col("phishingTargets").doc(token).update(patch);
}

export async function listPhishingTargets(): Promise<PhishingTargetDoc[]> {
  const snap = await col("phishingTargets").get();
  return snap.docs.map((d) => ({
    id: d.id,
    ...(d.data() as Omit<PhishingTargetDoc, "id">),
  }));
}

export async function listPhishingTargetsByCampaign(
  campaignId: string
): Promise<PhishingTargetDoc[]> {
  const snap = await col("phishingTargets")
    .where("campaignId", "==", campaignId)
    .get();
  return snap.docs
    .map((d) => ({
      id: d.id,
      ...(d.data() as Omit<PhishingTargetDoc, "id">),
    }))
    .sort((a, b) => a.employeeName.localeCompare(b.employeeName));
}

// ============================================================================
// ADMIN-INITIATED PASSWORD RESETS
// ============================================================================

export async function revokePendingPasswordResetsForUser(
  userId: string
): Promise<void> {
  const snap = await col("passwordResets").where("userId", "==", userId).get();
  const batch = getDb().batch();
  let count = 0;
  for (const d of snap.docs) {
    if (d.data().status === "PENDING") {
      batch.update(d.ref, { status: "REVOKED" });
      count++;
    }
  }
  if (count > 0) await batch.commit();
}

export async function createPasswordReset(
  data: Omit<PasswordResetDoc, "id" | "createdAt">
): Promise<PasswordResetDoc> {
  const id = newId();
  const doc: PasswordResetDoc = {
    id,
    ...data,
    createdAt: new Date().toISOString(),
  };
  await col("passwordResets").doc(id).set(doc);
  return doc;
}

export async function getPasswordResetByTokenHash(
  tokenHash: string
): Promise<PasswordResetDoc | null> {
  const snap = await col("passwordResets")
    .where("tokenHash", "==", tokenHash)
    .limit(1)
    .get();
  if (snap.empty) return null;
  const d = snap.docs[0];
  return { id: d.id, ...(d.data() as Omit<PasswordResetDoc, "id">) };
}

export async function updatePasswordReset(
  id: string,
  patch: Partial<Omit<PasswordResetDoc, "id" | "createdAt">>
): Promise<void> {
  await col("passwordResets").doc(id).update(patch);
}

// ============================================================================
// SYSTEM EMAIL SETTINGS (PORTAL-WIDE SMTP OVERRIDE)
// ============================================================================

export async function getSystemEmailSettings(): Promise<SystemEmailSettingsDoc | null> {
  const snap = await col("settings").doc("system_email").get();
  if (!snap.exists) return null;
  return {
    id: "system_email",
    ...(snap.data() as Omit<SystemEmailSettingsDoc, "id">),
  };
}

export async function saveSystemEmailSettings(
  data: Omit<SystemEmailSettingsDoc, "id" | "updatedAt">
): Promise<SystemEmailSettingsDoc> {
  const doc: SystemEmailSettingsDoc = {
    id: "system_email",
    ...data,
    updatedAt: new Date().toISOString(),
  };
  await col("settings").doc("system_email").set(doc);
  return doc;
}

export async function deleteSystemEmailSettings(): Promise<void> {
  await col("settings").doc("system_email").delete();
}
