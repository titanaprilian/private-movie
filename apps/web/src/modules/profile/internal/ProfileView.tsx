import { useState } from 'react';
import { useNavigate } from '@tanstack/react-router';
import { useAuth, LogoutButton } from '@/modules/auth';
import { ChunkyButton } from '@/components/ui/chunky-button';
import { ChunkyCard } from '@/components/ui/chunky-card';
import { ChunkyConfirmDialog } from '@/components/ui/chunky-confirm-dialog';

export function ProfileView() {
  const { user, logoutAll } = useAuth();
  const [isOpen, setIsOpen] = useState(false);
  const navigate = useNavigate();

  const handleLogoutAll = async () => {
    await logoutAll();
    setIsOpen(false);
    navigate({ to: '/login' });
  };

  const formattedDate = user?.createdAt
    ? new Date(user.createdAt).toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      })
    : 'N/A';

  const accountRows = [
    { label: 'Name', value: user?.name || 'N/A' },
    { label: 'Email', value: user?.email || 'N/A' },
    { label: 'Account Created', value: formattedDate },
  ];

  return (
    <div className="space-y-6 w-full">
      <div>
        <h1 className="font-display text-3xl font-extrabold tracking-tight text-[var(--ink)]">
          Profile
        </h1>
        <p className="font-sans text-sm font-semibold text-[var(--muted)] mt-1">
          View and manage your account details.
        </p>
      </div>

      <ChunkyCard className="overflow-hidden">
        <div className="px-5 py-4 border-b-2 border-[var(--border)] flex items-center justify-between gap-3">
          <h2 className="font-display text-lg font-bold text-[var(--ink)]">
            Account Details
          </h2>
          <span className="rounded-full border-2 border-[var(--green)] bg-[var(--green-soft)] text-[var(--green)] font-sans font-extrabold text-xs px-3 py-1">
            Active Session
          </span>
        </div>

        <div>
          {accountRows.map((row, index) => (
            <div
              key={row.label}
              className={`px-5 py-4 grid grid-cols-1 sm:grid-cols-3 gap-1 sm:gap-4 items-center${
                index > 0 ? ' border-t-2 border-[var(--border)]' : ''
              }`}
            >
              <span className="text-xs font-extrabold uppercase tracking-wider text-[var(--muted)]">
                {row.label}
              </span>
              <span className="sm:col-span-2 font-sans font-bold text-sm text-[var(--ink)]">
                {row.value}
              </span>
            </div>
          ))}
        </div>

        <div className="px-5 py-4 border-t-2 border-[var(--border)] bg-[var(--surface-raised)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <span className="font-sans text-xs font-semibold text-[var(--muted)]">
            End your current session on this device or invalidate all active
            sessions
          </span>
          <div className="flex items-center gap-2">
            <LogoutButton />

            <ChunkyButton
              type="button"
              variant="danger"
              size="sm"
              onClick={() => setIsOpen(true)}
            >
              Logout All Devices
            </ChunkyButton>
            <ChunkyConfirmDialog
              open={isOpen}
              onOpenChange={setIsOpen}
              title="Logout All Devices"
              description="Are you sure you want to log out of all devices? This will invalidate all your current active sessions across all devices."
              confirmLabel="Continue"
              cancelLabel="Cancel"
              confirmVariant="danger"
              onConfirm={handleLogoutAll}
            />
          </div>
        </div>
      </ChunkyCard>
    </div>
  );
}
