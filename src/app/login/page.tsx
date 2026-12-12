"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { BookOpen } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Field, Input } from "@/components/ui/Input";
import { useAuth } from "@/providers/AuthProvider";

export default function LoginPage() {
  const { status, error: authError, signIn, register } = useAuth();
  const router = useRouter();
  const [isRegistering, setIsRegistering] = useState(false);
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const submitting = useRef(false);

  useEffect(() => {
    if (status === "authenticated") router.replace("/dashboard");
  }, [status, router]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current) return;
    submitting.current = true;
    setIsSubmitting(true);
    setFormError(null);
    try {
      if (isRegistering) {
        await register(fullName, email, password);
      } else {
        await signIn(email, password);
      }
      router.replace("/dashboard");
    } catch (submitError) {
      setFormError(
        submitError instanceof Error
          ? submitError.message
          : "StudyHub could not authenticate your account. Please try again.",
      );
    } finally {
      submitting.current = false;
      setIsSubmitting(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-[var(--background)] px-4 py-10">
      <section className="w-full max-w-md rounded-2xl border border-[var(--border)] bg-white p-6 shadow-sm sm:p-8">
        <div className="mb-7 flex items-center gap-3">
          <span className="grid h-11 w-11 place-items-center rounded-xl bg-[var(--navy)] text-white">
            <BookOpen size={22} aria-hidden="true" />
          </span>
          <div>
            <p className="text-xl font-bold tracking-tight text-[var(--navy)]">StudyHub</p>
            <p className="text-sm text-[var(--secondary-text)]">
              {isRegistering ? "Create your study space" : "Welcome back"}
            </p>
          </div>
        </div>

        <h1 className="text-2xl font-bold text-[var(--primary-text)]">
          {isRegistering ? "Create an account" : "Sign in"}
        </h1>
        <p className="mt-2 text-sm leading-6 text-[var(--secondary-text)]">
          Your subjects, assignments, and reminders are securely saved to your account.
        </p>

        {authError ? (
          <p className="mt-5 rounded-lg bg-[#FEF2F2] px-4 py-3 text-sm text-[var(--danger)]" role="alert">
            {authError}
          </p>
        ) : null}
        {formError ? (
          <p className="mt-5 rounded-lg bg-[#FEF2F2] px-4 py-3 text-sm text-[var(--danger)]" role="alert">
            {formError}
          </p>
        ) : null}

        <form className="mt-6 space-y-4" onSubmit={submit}>
          {isRegistering ? (
            <Field label="Full name" htmlFor="full-name" required>
              <Input
                id="full-name"
                autoComplete="name"
                required
                maxLength={100}
                value={fullName}
                onChange={(event) => setFullName(event.target.value)}
              />
            </Field>
          ) : null}
          <Field label="Email" htmlFor="email" required>
            <Input
              id="email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
            />
          </Field>
          <Field label="Password" htmlFor="password" required>
            <Input
              id="password"
              type="password"
              autoComplete={isRegistering ? "new-password" : "current-password"}
              required
              minLength={6}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
            />
          </Field>
          <Button type="submit" className="w-full" disabled={isSubmitting || status === "loading"}>
            {isSubmitting
              ? isRegistering
                ? "Creating account..."
                : "Signing in..."
              : isRegistering
                ? "Create account"
                : "Sign in"}
          </Button>
        </form>

        <p className="mt-6 text-center text-sm text-[var(--secondary-text)]">
          {isRegistering ? "Already have an account?" : "New to StudyHub?"}{" "}
          <button
            type="button"
            className="font-semibold text-[var(--accent)] hover:underline"
            onClick={() => {
              setIsRegistering((current) => !current);
              setFormError(null);
            }}
          >
            {isRegistering ? "Sign in" : "Create an account"}
          </button>
        </p>
      </section>
    </main>
  );
}
