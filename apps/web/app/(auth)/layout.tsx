import type { ReactNode } from "react";
import { ThemeToggle } from "~/components/theme-toggle";

/** Signed-out screens share this frame: a quiet, centered card on the canvas. */
export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <main className="relative flex min-h-screen flex-col items-center justify-center bg-canvas px-5 py-12">
      <div className="absolute right-4 top-4">
        <ThemeToggle />
      </div>

      <div className="w-full max-w-sm">
        <div className="card p-6 sm:p-8">{children}</div>
      </div>
    </main>
  );
}
