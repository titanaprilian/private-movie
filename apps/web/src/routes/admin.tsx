import {
  createFileRoute,
  Outlet,
  redirect,
  useLocation,
} from '@tanstack/react-router';
import { checkAdminSession } from '@/modules/auth';
import { Shell } from '@/modules/shell';

export const Route = createFileRoute('/admin')({
  beforeLoad: async ({ location }) => {
    // The admin login page shares the /admin URL prefix but must stay
    // publicly accessible — otherwise unauthenticated sessions would loop.
    if (location?.pathname === '/admin/login') {
      return;
    }

    const status = await checkAdminSession();

    if (status === 'unauthenticated') {
      throw redirect({
        to: '/admin/login',
        search: { redirect: undefined },
      });
    }

    if (status === 'forbidden_viewer') {
      throw redirect({
        to: '/',
      });
    }
  },
  component: AdminPage,
});

export function AdminPage() {
  const location = useLocation();

  // Rendered without the Shell so the gatekeeper login stands alone.
  if (location.pathname === '/admin/login') {
    return <Outlet />;
  }

  return (
    <Shell>
      <Outlet />
    </Shell>
  );
}
