import { describe, expect, it, vi, beforeEach } from 'vitest';
import { renderWithProviders, screen } from '../../utils';
import { Route, AdminPage } from '@/routes/admin';
import { useAuthStore } from '@/modules/auth/internal/store';
import { redirect } from '@tanstack/react-router';

vi.mock('@tanstack/react-router', async (importOriginal) => {
  const actual =
    await importOriginal<typeof import('@tanstack/react-router')>();
  return {
    ...actual,
    createFileRoute: () => (config: unknown) => config,
    redirect: vi.fn((opts) => opts),
    Outlet: () => <div data-testid="admin-outlet">Admin Outlet Content</div>,
    Link: ({
      children,
      to,
      className,
    }: {
      children: React.ReactNode;
      to: string;
      className?: string;
    }) => (
      <a href={to} className={className}>
        {children}
      </a>
    ),
    useNavigate: () => vi.fn(),
    useLocation: () => ({ pathname: '/admin' }),
  };
});

describe('/admin route', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useAuthStore.setState({
      isAuthenticated: false,
      user: null,
      error: null,
    });
  });

  const getBeforeLoad = () => {
    const routeObj = Route as unknown as Record<string, unknown>;
    const options = routeObj.options as
      { beforeLoad?: (...args: unknown[]) => Promise<unknown> } | undefined;
    return (
      options?.beforeLoad ??
      (routeObj.beforeLoad as (...args: unknown[]) => Promise<unknown>)
    );
  };

  it('exports Route configuration', () => {
    expect(Route).toBeDefined();
    expect(typeof getBeforeLoad()).toBe('function');
  });

  it('redirects to /admin/login if unauthenticated and checkAuth fails', async () => {
    const checkAuthMock = vi.fn().mockImplementation(async () => {
      useAuthStore.setState({ isAuthenticated: false, user: null });
    });
    useAuthStore.setState({ checkAuth: checkAuthMock });

    const beforeLoad = getBeforeLoad();
    await expect(
      beforeLoad({ location: { pathname: '/admin' } })
    ).rejects.toEqual({
      to: '/admin/login',
      search: { redirect: undefined },
    });

    expect(checkAuthMock).toHaveBeenCalled();
    expect(redirect).toHaveBeenCalledWith({
      to: '/admin/login',
      search: { redirect: undefined },
    });
  });

  it('does not redirect the /admin/login page itself (no guard loop)', async () => {
    const checkAuthMock = vi.fn();
    useAuthStore.setState({ checkAuth: checkAuthMock });

    const beforeLoad = getBeforeLoad();
    await expect(
      beforeLoad({ location: { pathname: '/admin/login' } })
    ).resolves.toBeUndefined();
    expect(checkAuthMock).not.toHaveBeenCalled();
    expect(redirect).not.toHaveBeenCalled();
  });

  it('does not redirect if user is authenticated as admin', async () => {
    useAuthStore.setState({
      isAuthenticated: true,
      user: {
        id: '1',
        email: 'test@example.com',
        name: 'Test',
        role: 'admin',
        createdAt: new Date(),
      },
    });

    const checkAuthMock = vi.fn();
    useAuthStore.setState({ checkAuth: checkAuthMock });

    const beforeLoad = getBeforeLoad();
    await expect(beforeLoad({})).resolves.toBeUndefined();
    expect(checkAuthMock).not.toHaveBeenCalled();
    expect(redirect).not.toHaveBeenCalled();
  });

  it('redirects authenticated viewer to /', async () => {
    useAuthStore.setState({
      isAuthenticated: true,
      user: {
        id: '2',
        email: 'viewer@example.com',
        name: 'Viewer',
        role: 'viewer',
        createdAt: new Date(),
      },
    });

    const checkAuthMock = vi.fn();
    useAuthStore.setState({ checkAuth: checkAuthMock });

    const beforeLoad = getBeforeLoad();
    await expect(
      beforeLoad({ location: { pathname: '/admin' } })
    ).rejects.toEqual({ to: '/' });
    expect(checkAuthMock).not.toHaveBeenCalled();
    expect(redirect).toHaveBeenCalledWith({ to: '/' });
  });

  it('renders AdminPage layout wrapping Outlet with Shell', () => {
    renderWithProviders(<AdminPage />);
    expect(screen.getByTestId('admin-outlet')).toBeInTheDocument();
    expect(screen.getByText('Admin Outlet Content')).toBeInTheDocument();
    expect(
      screen.getAllByRole('link', { name: /series/i }).length
    ).toBeGreaterThan(0);
  });
});
