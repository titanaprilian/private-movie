import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderWithProviders, screen } from '../../utils';
import { Route, UsersPage } from '@/routes/admin/users';
import { setAccessToken } from '@/lib/api';
import { useAuthStore } from '@/modules/auth/internal/store';

vi.mock('@tanstack/react-router', () => ({
  createFileRoute: () => (config: unknown) => config,
}));

describe('/admin/users route', () => {
  beforeEach(() => {
    setAccessToken('test-token');
    useAuthStore.setState({
      isAuthenticated: true,
      user: {
        id: 'u-1',
        name: 'Alice Admin',
        email: 'alice@example.com',
        role: 'admin',
        createdAt: new Date('2026-01-10T00:00:00.000Z'),
      },
      isLoading: false,
      error: null,
    });

    vi.spyOn(globalThis, 'fetch').mockImplementation(async () => {
      return new Response(
        JSON.stringify({
          data: [
            {
              id: 'u-1',
              name: 'Alice Admin',
              email: 'alice@example.com',
              role: 'admin',
              failedAttempts: 0,
              lockedUntil: null,
              createdAt: '2026-01-10T00:00:00.000Z',
            },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    });
  });

  it('exports Route configuration', () => {
    expect(Route).toBeDefined();
  });

  it('renders UsersPage component', async () => {
    renderWithProviders(<UsersPage />);
    expect(
      await screen.findByRole('heading', { level: 1, name: 'User Management' })
    ).toBeInTheDocument();
    expect(await screen.findByText('Alice Admin')).toBeInTheDocument();
  });
});
