import { useEffect, type ReactNode } from 'react';
import { Link } from 'react-router-dom';

import Logo from './Logo';

type AuthLayoutProps = {
  title: string;
  description: string;
  children: ReactNode;
  footer: string;
  link: string;
  linkLabel: string;
};

export default function AuthLayout({
  title,
  description,
  children,
  footer,
  link,
  linkLabel,
}: AuthLayoutProps) {
  useEffect(() => {
    document.title = `${title} | Dashboard`;
  }, [title]);

  return (
    <main className="relative flex min-h-svh flex-col items-center justify-center overflow-hidden px-5 py-10">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[32rem] bg-[radial-gradient(ellipse_60%_50%_at_50%_-10%,color-mix(in_oklch,var(--primary),transparent_82%),transparent)]"
      />

      <Link
        to="/login"
        className="mb-8 rounded-md focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
      >
        <Logo />
      </Link>

      <section
        aria-labelledby="auth-title"
        className="w-full max-w-md rounded-2xl border border-border bg-card p-6 shadow-sm shadow-slate-900/5 sm:p-9"
      >
        <h1
          id="auth-title"
          className="text-2xl font-bold tracking-tight"
        >
          {title}
        </h1>
        <p className="mt-2 mb-7 text-sm leading-6 text-muted-foreground">{description}</p>

        {children}

        <p className="mt-7 border-t border-border pt-6 text-center text-sm leading-6 text-muted-foreground">
          {footer}{' '}
          <Link
            to={link}
            className="text-link"
          >
            {linkLabel}
          </Link>
        </p>
      </section>
    </main>
  );
}
