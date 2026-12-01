import { createFileRoute } from '@tanstack/react-router';
import { UserManager } from '@/modules/users';

export const Route = createFileRoute('/admin/users')({
  component: UsersPage,
});

export function UsersPage() {
  return <UserManager />;
}
