"use client";

import { useActionState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Loader2 } from "lucide-react";

type State = { error?: string; done?: boolean };

/** Small wrapper around useActionState for the public auth forms. */
export function AuthForm({ action, submit, children, done }: {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  action: (s: any, fd: FormData) => Promise<State>;
  submit: string;
  children: React.ReactNode;
  done?: React.ReactNode;
}) {
  const [state, formAction, pending] = useActionState<State, FormData>(action, {});
  if (state.done && done) return <>{done}</>;
  return (
    <form action={formAction} className="mt-6 space-y-4">
      {children}
      <AnimatePresence>
        {state.error && (
          <motion.p initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }}
            className="rounded-xl bg-coral-50 px-3 py-2 text-sm font-medium text-coral-700" role="alert">{state.error}</motion.p>
        )}
      </AnimatePresence>
      <button className="btn-primary h-11 w-full" disabled={pending}>
        {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : submit}
      </button>
    </form>
  );
}
