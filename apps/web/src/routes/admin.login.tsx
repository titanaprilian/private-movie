import { createFileRoute, redirect } from '@tanstack/react-router';
import { AdminLoginPage, checkAdminSession } from '@/modules/auth';

export const Route = createFileRoute('/admin/login')({
  validateSearch: (search: Record<string, unknown>) => ({
    redirect: typeof search.redirect === 'string' ? search.redirect : undefined,
  }),
  beforeLoad: async ({ search }) => {
    const status = await checkAdminSession();

    if (status === 'authenticated_admin') {
      throw redirect({
        to: search.redirect ?? '/admin',
      });
    }

    if (status === 'forbidden_viewer') {
      throw redirect({
        to: '/',
      });
    }
  },
  component: AdminLoginPageRoute,
});

export function AdminLoginPageRoute() {
  return <AdminLoginPage />;
}
