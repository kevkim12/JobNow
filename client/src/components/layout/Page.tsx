import { LockOutlined } from "@ant-design/icons";
import type { ReactNode } from "react";
import { NavLink, useLocation } from "react-router-dom";
import Footer from "./Footer";

interface PageProps {
  eyebrow: string;
  title: string;
  intro?: string;
  actions?: ReactNode;
  children: ReactNode;
}

export default function Page({
  eyebrow,
  title,
  intro,
  actions,
  children,
}: PageProps) {
  return (
    <div className="page-shell flex flex-col">
      <main className="flex-1">
        <section className="border-b border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900">
          <div className="content-wrap flex flex-col gap-6 py-10 md:flex-row md:items-end md:justify-between">
            <div className="max-w-2xl">
              <p className="eyebrow">{eyebrow}</p>
              <h1 className="mt-3 text-3xl font-black text-slate-950 sm:text-4xl dark:text-slate-100">
                {title}
              </h1>
              {intro && <p className="mt-3 leading-7 text-slate-600 dark:text-slate-300">{intro}</p>}
            </div>
            {actions}
          </div>
        </section>
        <section className="content-wrap py-8">{children}</section>
      </main>
      <Footer />
    </div>
  );
}

export function EmptyState({
  title,
  children,
}: {
  title: string;
  children?: ReactNode;
}) {
  return (
    <div className="surface-card px-6 py-14 text-center">
      <p className="text-xl font-black text-slate-950 dark:text-slate-100">{title}</p>
      <div className="mt-2 text-slate-600 dark:text-slate-300">{children}</div>
    </div>
  );
}

export function SignInPrompt({ children }: { children: ReactNode }) {
  const location = useLocation();
  return (
    <div className="surface-card mx-auto max-w-xl p-8 text-center">
      <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-md bg-slate-950 text-2xl text-teal-300">
        <LockOutlined />
      </div>
      <p className="mt-5 text-slate-600 dark:text-slate-300">{children}</p>
      <NavLink
        to="/login"
        state={{ from: location.pathname }}
        className="primary-action mt-6"
      >
        Log in
      </NavLink>
    </div>
  );
}
