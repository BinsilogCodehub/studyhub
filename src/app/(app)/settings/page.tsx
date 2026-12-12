"use client";

import { useRef, useState } from "react";
import { Bell, Database, LogOut, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { LoadingState } from "@/components/ui/LoadingState";
import { useAuth } from "@/providers/AuthProvider";
import { useStudyData } from "@/providers/study-data-context";

function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "StudyHub data could not be reset.";
}

export default function SettingsPage() {
  const { data, status, error, resetStudyData } = useStudyData();
  const { user, signOutUser } = useAuth();
  const [confirmReset, setConfirmReset] = useState(false);
  const [isResetting, setIsResetting] = useState(false);
  const [isSigningOut, setIsSigningOut] = useState(false);
  const resetPending = useRef(false);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);
  const [notificationPermission, setNotificationPermission] = useState<NotificationPermission | "unsupported">(
    () =>
      typeof window !== "undefined" && "Notification" in window
        ? Notification.permission
        : "unsupported",
  );
  const [browserNotificationsEnabled, setBrowserNotificationsEnabled] = useState(
    () =>
      typeof window !== "undefined" &&
      window.localStorage.getItem("studyhub.browser-notifications-enabled") === "true",
  );

  async function enableBrowserNotifications() {
    if (!("Notification" in window)) return;
    const permission = await Notification.requestPermission();
    setNotificationPermission(permission);
    const enabled = permission === "granted";
    setBrowserNotificationsEnabled(enabled);
    window.localStorage.setItem(
      "studyhub.browser-notifications-enabled",
      enabled ? "true" : "false",
    );
    setFeedback({
      type: enabled ? "success" : "error",
      message: enabled
        ? "Browser notifications enabled while StudyHub is open."
        : "Notification permission was not granted. Dashboard reminders will still appear.",
    });
  }

  function disableBrowserNotifications() {
    setBrowserNotificationsEnabled(false);
    window.localStorage.setItem("studyhub.browser-notifications-enabled", "false");
    setFeedback({ type: "success", message: "Browser notifications disabled." });
  }

  async function resetData() {
    if (resetPending.current) return;
    resetPending.current = true;
    setIsResetting(true);
    try {
      await resetStudyData();
      setFeedback({ type: "success", message: "Your Firestore study data was cleared." });
      setConfirmReset(false);
    } catch (resetError) {
      setFeedback({ type: "error", message: getErrorMessage(resetError) });
      setConfirmReset(false);
    } finally {
      resetPending.current = false;
      setIsResetting(false);
    }
  }

  async function signOut() {
    setIsSigningOut(true);
    try {
      await signOutUser();
    } catch (signOutError) {
      setFeedback({ type: "error", message: getErrorMessage(signOutError) });
      setIsSigningOut(false);
    }
  }

  if (status === "loading") return <LoadingState label="Loading your settings..." />;

  return (
    <div className="space-y-6">
      <section>
        <p className="text-sm font-semibold text-[var(--accent)]">Your preferences</p>
        <h2 className="mt-1 text-2xl font-bold tracking-tight text-[var(--primary-text)] sm:text-3xl">
          Settings
        </h2>
        <p className="mt-2 text-sm text-[var(--secondary-text)]">
          Manage how this StudyHub project stores your study information.
        </p>
      </section>

      {feedback ? (
        <p
          className={`rounded-lg px-4 py-3 text-sm font-medium ${
            feedback.type === "success"
              ? "bg-[#DCFCE7] text-[#15803D]"
              : "bg-[#FEE2E2] text-[#B91C1C]"
          }`}
          role={feedback.type === "success" ? "status" : "alert"}
        >
          {feedback.message}
        </p>
      ) : null}

      <Card className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
        <div className="flex items-start gap-4">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-[#EEF4FF] text-[var(--accent)]">
            <Database size={21} aria-hidden="true" />
          </span>
          <div>
            <h3 className="font-bold text-[var(--primary-text)]">Your account</h3>
            <p className="mt-1 text-sm text-[var(--secondary-text)]">{user?.email}</p>
            <p className="mt-2 text-sm text-[var(--secondary-text)]">
              Your study information is stored in Firestore and synced to this account.
            </p>
          </div>
        </div>
        <Button type="button" variant="secondary" onClick={signOut} disabled={isSigningOut}>
          <LogOut size={17} aria-hidden="true" />
          {isSigningOut ? "Signing out..." : "Sign out"}
        </Button>
      </Card>

      <Card className="p-5 sm:p-6">
        <div className="flex items-start gap-4">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-[#EEF4FF] text-[var(--accent)]">
            <Database size={21} aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1">
            <h3 className="font-bold text-[var(--primary-text)]">Firestore study data</h3>
            {status === "ready" ? (
              <>
                <p className="mt-2 text-sm leading-6 text-[var(--secondary-text)]">
                  Your subjects, assignments, and reminders are saved to your authenticated account
                  and remain available after refresh and on your other signed-in devices.
                </p>
                <p className="mt-3 text-sm font-medium text-[var(--primary-text)]">
                  {data.subjects.length} subjects · {data.assignments.length} assignments ·{" "}
                  {data.reminders.length} reminders
                </p>
              </>
            ) : (
              <p className="mt-2 text-sm leading-6 text-[var(--danger)]" role="alert">
                {error ?? "Your saved study data could not be loaded."}
              </p>
            )}
          </div>
        </div>
      </Card>

      <Card className="p-5 sm:p-6">
        <div className="flex items-start gap-4">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-[#EEF4FF] text-[var(--accent)]">
            <Bell size={21} aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1">
            <h3 className="font-bold text-[var(--primary-text)]">Assignment start notifications</h3>
            <p className="mt-2 text-sm leading-6 text-[var(--secondary-text)]">
              When enabled, StudyHub can send a browser notification after an assignment reaches its start date.
              In-app dashboard reminders are always available. Notifications require StudyHub to be open.
            </p>
            {notificationPermission === "unsupported" ? (
              <p className="mt-3 text-sm font-medium text-[var(--secondary-text)]">
                Browser notifications are not supported here.
              </p>
            ) : (
              <>
                <p className="mt-3 text-sm font-medium text-[var(--primary-text)]">
                  Permission: {notificationPermission}
                  {browserNotificationsEnabled ? " · Enabled" : " · Disabled"}
                </p>
                {browserNotificationsEnabled ? (
                  <Button type="button" variant="secondary" className="mt-4" onClick={disableBrowserNotifications}>
                    Disable browser notifications
                  </Button>
                ) : (
                  <Button type="button" className="mt-4" onClick={enableBrowserNotifications}>
                    Enable notifications
                  </Button>
                )}
              </>
            )}
          </div>
        </div>
      </Card>

      <Card className="border-[#FECACA] p-5 sm:p-6">
        <h3 className="font-bold text-[var(--primary-text)]">Reset cloud data</h3>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-[var(--secondary-text)]">
          Permanently remove all subjects, assignments, and reminders from your StudyHub account
          across all devices. This cannot be undone.
        </p>
        <Button
          type="button"
          variant="danger"
          className="mt-4"
          onClick={() => setConfirmReset(true)}
          disabled={isResetting}
        >
          <Trash2 size={17} aria-hidden="true" />
          Reset cloud data
        </Button>
      </Card>

      <ConfirmDialog
        open={confirmReset}
        title="Reset all StudyHub cloud data?"
        description="All subjects, assignments, and reminders in your account will be permanently removed."
        confirmLabel="Reset data"
        onClose={() => setConfirmReset(false)}
        onConfirm={resetData}
        isSubmitting={isResetting}
      />
    </div>
  );
}
