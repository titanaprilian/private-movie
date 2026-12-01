import { Link, useLocation } from '@tanstack/react-router';
import type { ReactNode } from 'react';

/* eslint-disable @typescript-eslint/no-explicit-any */
export function SafeLink({
  to,
  params,
  className,
  children,
  onClick,
  ariaLabel,
}: {
  to: string;
  params?: any;
  className?: string;
  children: ReactNode;
  onClick?: () => void;
  ariaLabel?: string;
}) {
  try {
    useLocation();
    if (params && to.includes('$')) {
      return (
        <Link
          to={to as any}
          params={params as any}
          className={className}
          onClick={onClick}
          aria-label={ariaLabel}
        >
          {children}
        </Link>
      );
    }
    return (
      <Link
        to={to as any}
        className={className}
        onClick={onClick}
        aria-label={ariaLabel}
      >
        {children}
      </Link>
    );
  } catch {
    const href = params
      ? Object.entries(params).reduce(
          (acc: string, [k, v]) => acc.replace(`$${k}`, String(v)),
          to
        )
      : to;
    return (
      <a
        href={href}
        className={className}
        onClick={onClick}
        aria-label={ariaLabel}
      >
        {children}
      </a>
    );
  }
}
/* eslint-enable @typescript-eslint/no-explicit-any */
