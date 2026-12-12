"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { AppShell } from "@/components/layout/AppShell";
import { LoadingState } from "@/components/ui/LoadingState";
import { StudyDataProvider } from "@/providers/StudyDataProvider";
import { useAuth } from "@/providers/AuthProvider";

export function AuthenticatedApp({ children }: { children: React.ReactNode }) {
  const { user, status, error } = useAuth();
  const router = useRouter();
  const isAuthenticated = status === "authenticated" && user !== null;

  useEffect(() => {
    if (status === "unauthenticated") router.replace("/login");
  }, [status, router]);

  return (
    <StudyDataProvider
      key={user?.uid ?? status}
      user={isAuthenticated ? user : null}
      authStatus={status}
      authError={error}
    >
      <div hidden={!isAuthenticated}>
        <AppShell>{children}</AppShell>
      </div>
      {!isAuthenticated ? (
        status === "error" ? (
          <main className="mx-auto flex min-h-screen max-w-xl items-center px-4">
            <div className="w-full rounded-xl border border-[#FECACA] bg-white p-6">
              <h1 className="text-lg font-bold text-[var(--primary-text)]">StudyHub could not connect</h1>
              <p className="mt-2 text-sm text-[var(--danger)]" role="alert">
                {error}
              </p>
            </div>
          </main>
        ) : (
          <LoadingState
            label={status === "unauthenticated" ? "Opening sign in..." : "Checking your account..."}
          />
        )
      ) : null}
    </StudyDataProvider>
  );
}
