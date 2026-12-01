import { Loader2 } from 'lucide-react';
import { ChunkyButton } from '@/components/ui/chunky-button';
import {
  ChunkyDialogBody,
  ChunkyDialogFooter,
} from '@/components/ui/chunky-dialog';
import { ChunkyInput } from '@/components/ui/chunky-input';
import {
  ChunkySelect,
  ChunkySelectContent,
  ChunkySelectItem,
  ChunkySelectTrigger,
  ChunkySelectValue,
} from '@/components/ui/chunky-select';
import type { UserRole } from '../types';

export interface UserFormBodyProps {
  idPrefix: string;
  error?: string | null;
  name: string;
  email: string;
  password: string;
  role: UserRole;
  passwordLabel: string;
  passwordPlaceholder: string;
  isPasswordRequired?: boolean;
  isRoleDisabled?: boolean;
  roleDisabledHint?: string;
  onNameChange: (value: string) => void;
  onEmailChange: (value: string) => void;
  onPasswordChange: (value: string) => void;
  onRoleChange: (value: UserRole) => void;
  isPending: boolean;
  submitLabel: string;
  submittingLabel: string;
  onCancel: () => void;
}

export function UserFormBody({
  idPrefix,
  error,
  name,
  email,
  password,
  role,
  passwordLabel,
  passwordPlaceholder,
  isPasswordRequired = false,
  isRoleDisabled = false,
  roleDisabledHint,
  onNameChange,
  onEmailChange,
  onPasswordChange,
  onRoleChange,
  isPending,
  submitLabel,
  submittingLabel,
  onCancel,
}: UserFormBodyProps) {
  return (
    <>
      <ChunkyDialogBody className="space-y-4">
        {error && (
          <div className="rounded-2xl border-2 border-[var(--red-dark)] bg-[var(--red)]/10 px-4 py-3 font-sans text-xs font-bold text-[var(--red)]">
            {error}
          </div>
        )}

        <div className="space-y-1.5">
          <label
            htmlFor={`${idPrefix}-name`}
            className="mb-1.5 block text-sm font-bold text-[var(--ink)]"
          >
            Name
          </label>
          <ChunkyInput
            id={`${idPrefix}-name`}
            placeholder="e.g. Jane Doe"
            value={name}
            onChange={(e) => onNameChange(e.target.value)}
            required
          />
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor={`${idPrefix}-email`}
            className="mb-1.5 block text-sm font-bold text-[var(--ink)]"
          >
            Email
          </label>
          <ChunkyInput
            id={`${idPrefix}-email`}
            type="email"
            placeholder="e.g. jane@example.com"
            value={email}
            onChange={(e) => onEmailChange(e.target.value)}
            required
          />
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor={`${idPrefix}-password`}
            className="mb-1.5 block text-sm font-bold text-[var(--ink)]"
          >
            {passwordLabel}
          </label>
          <ChunkyInput
            id={`${idPrefix}-password`}
            type="password"
            placeholder={passwordPlaceholder}
            value={password}
            onChange={(e) => onPasswordChange(e.target.value)}
            required={isPasswordRequired}
          />
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor={`${idPrefix}-role`}
            className="mb-1.5 block text-sm font-bold text-[var(--ink)]"
          >
            Role
          </label>
          <ChunkySelect
            value={role}
            onValueChange={(value) => onRoleChange(value as UserRole)}
            disabled={isRoleDisabled}
          >
            <ChunkySelectTrigger id={`${idPrefix}-role`}>
              <ChunkySelectValue placeholder="Select role" />
            </ChunkySelectTrigger>
            <ChunkySelectContent>
              <ChunkySelectItem value="viewer">Viewer</ChunkySelectItem>
              <ChunkySelectItem value="admin">Admin</ChunkySelectItem>
            </ChunkySelectContent>
          </ChunkySelect>
          {isRoleDisabled && roleDisabledHint && (
            <p className="font-sans text-xs font-semibold text-[var(--muted)]">
              {roleDisabledHint}
            </p>
          )}
        </div>
      </ChunkyDialogBody>

      <ChunkyDialogFooter>
        <ChunkyButton type="button" variant="outline" onClick={onCancel}>
          Cancel
        </ChunkyButton>
        <ChunkyButton type="submit" variant="primary" disabled={isPending}>
          {isPending && <Loader2 className="animate-spin" aria-hidden="true" />}
          {isPending ? submittingLabel : submitLabel}
        </ChunkyButton>
      </ChunkyDialogFooter>
    </>
  );
}
