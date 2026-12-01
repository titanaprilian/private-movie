import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderWithProviders, screen, waitFor, within } from '../../utils';
import { UserManager, type AdminUserItem } from '@/modules/users';
import { Toaster } from '@/components/ui/sonner';
import { setAccessToken } from '@/lib/api';
import { useAuthStore } from '@/modules/auth/internal/store';

const FUTURE_ISO = new Date(Date.now() + 60 * 60 * 1000).toISOString();

const initialUsers: AdminUserItem[] = [
  {
    id: 'u-1',
    name: 'Alice Admin',
    email: 'alice@example.com',
    role: 'admin',
    failedAttempts: 0,
    lockedUntil: null,
    createdAt: '2026-01-10T00:00:00.000Z',
  },
  {
    id: 'u-2',
    name: 'Bob Locked',
    email: 'bob@example.com',
    role: 'viewer',
    failedAttempts: 5,
    lockedUntil: FUTURE_ISO,
    createdAt: '2026-03-15T00:00:00.000Z',
  },
  {
    id: 'u-3',
    name: 'Charlie Viewer',
    email: 'charlie@example.com',
    role: 'viewer',
    failedAttempts: 0,
    lockedUntil: null,
    createdAt: '2026-02-20T00:00:00.000Z',
  },
];

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('UserManager component', () => {
  let usersState: AdminUserItem[] = [];
  let failUnlock = false;
  let failRevoke = false;
  const recordedRequests: Array<{ method: string; path: string }> = [];

  beforeEach(() => {
    usersState = initialUsers.map((u) => ({ ...u }));
    failUnlock = false;
    failRevoke = false;
    recordedRequests.length = 0;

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

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const rawUrl =
        typeof input === 'string'
          ? input
          : input instanceof URL
            ? input.toString()
            : input.url;
      const path = new URL(rawUrl, 'http://localhost').pathname;
      const method = init?.method?.toUpperCase() ?? 'GET';
      recordedRequests.push({ method, path });

      if (path === '/api/users') {
        if (method === 'GET') {
          return jsonResponse({ data: usersState });
        }

        if (method === 'POST') {
          const body = JSON.parse((init?.body as string) || '{}');
          if (body.email === 'duplicate@example.com') {
            return jsonResponse(
              {
                error: {
                  code: 'EMAIL_ALREADY_REGISTERED',
                  message: 'Email already registered',
                },
              },
              409
            );
          }

          const created: AdminUserItem = {
            id: `u-${usersState.length + 10}`,
            name: body.name,
            email: body.email,
            role: body.role,
            failedAttempts: 0,
            lockedUntil: null,
            createdAt: new Date().toISOString(),
          };
          usersState.unshift(created);
          return jsonResponse({ data: created }, 201);
        }
      }

      const unlockMatch = path.match(/^\/api\/users\/([^/]+)\/unlock$/);
      if (unlockMatch && method === 'POST') {
        if (failUnlock) {
          return jsonResponse(
            { error: { message: 'Unable to unlock user' } },
            500
          );
        }
        const id = unlockMatch[1];
        const idx = usersState.findIndex((u) => u.id === id);
        if (idx === -1) {
          return jsonResponse({ error: { message: 'User not found' } }, 404);
        }
        usersState[idx] = {
          ...usersState[idx],
          failedAttempts: 0,
          lockedUntil: null,
        };
        return jsonResponse({ data: usersState[idx] });
      }

      const revokeMatch = path.match(
        /^\/api\/users\/([^/]+)\/revoke-sessions$/
      );
      if (revokeMatch && method === 'POST') {
        if (failRevoke) {
          return jsonResponse(
            { error: { message: 'Unable to revoke sessions' } },
            500
          );
        }
        const id = revokeMatch[1];
        if (!usersState.some((u) => u.id === id)) {
          return jsonResponse({ error: { message: 'User not found' } }, 404);
        }
        return jsonResponse({ data: { success: true } });
      }

      const userMatch = path.match(/^\/api\/users\/([^/]+)$/);
      if (userMatch) {
        const id = userMatch[1];
        const idx = usersState.findIndex((u) => u.id === id);
        if (idx === -1) {
          return jsonResponse({ error: { message: 'User not found' } }, 404);
        }

        if (method === 'PUT') {
          const body = JSON.parse((init?.body as string) || '{}');
          usersState[idx] = {
            ...usersState[idx],
            name: body.name,
            email: body.email,
            role: body.role,
          };
          return jsonResponse({ data: usersState[idx] });
        }

        if (method === 'DELETE') {
          const [deleted] = usersState.splice(idx, 1);
          return jsonResponse({ data: deleted });
        }
      }

      return jsonResponse(
        { error: { code: 'NOT_FOUND', message: 'Endpoint not found' } },
        404
      );
    });
  });

  it('renders header, user list, current-user badge, and lock status', async () => {
    renderWithProviders(<UserManager />);

    expect(
      await screen.findByRole('heading', { level: 1, name: 'User Management' })
    ).toBeInTheDocument();
    expect(await screen.findByTestId('user-card-grid')).toBeInTheDocument();

    const aliceRow = screen.getByTestId('user-card-u-1');
    expect(within(aliceRow).getByText('Alice Admin')).toBeInTheDocument();
    expect(within(aliceRow).getByText('You')).toBeInTheDocument();

    const bobRow = screen.getByTestId('user-card-u-2');
    expect(within(bobRow).getByText('Bob Locked')).toBeInTheDocument();
    expect(within(bobRow).getByText('Locked')).toBeInTheDocument();

    expect(screen.getByTestId('user-count')).toHaveTextContent('3 users');
  });

  it('renders distinct empty states for empty dataset vs unmatched filters', async () => {
    usersState = [];
    const { unmount } = renderWithProviders(<UserManager />);

    expect(await screen.findByTestId('user-empty-state')).toBeInTheDocument();
    expect(screen.getByText(/no users yet/i)).toBeInTheDocument();
    unmount();

    usersState = initialUsers.map((u) => ({ ...u }));
    const { user } = renderWithProviders(<UserManager />);
    await screen.findByText('Alice Admin');

    await user.type(screen.getByPlaceholderText(/search users/i), 'nobody');
    expect(
      screen.getByText(/no users match your filters/i)
    ).toBeInTheDocument();
  });

  it('creates a new user and displays error feedback on conflict', async () => {
    const { user } = renderWithProviders(
      <>
        <UserManager />
        <Toaster />
      </>
    );

    await screen.findByText('Alice Admin');

    await user.click(screen.getByRole('button', { name: /create user/i }));
    await user.type(screen.getByLabelText(/^name$/i), 'Dana Scully');
    await user.type(screen.getByLabelText(/^email$/i), 'duplicate@example.com');
    await user.type(screen.getByLabelText(/^password$/i), 'password123');
    await user.click(
      within(screen.getByRole('dialog')).getByRole('button', {
        name: /^create user$/i,
      })
    );

    expect(
      await screen.findByText('Email already registered')
    ).toBeInTheDocument();

    const emailInput = screen.getByLabelText(/^email$/i);
    await user.clear(emailInput);
    await user.type(emailInput, 'dana@example.com');
    await user.click(
      within(screen.getByRole('dialog')).getByRole('button', {
        name: /^create user$/i,
      })
    );

    await waitFor(() => {
      expect(screen.getByText('Dana Scully')).toBeInTheDocument();
    });
    expect(screen.getByText('User created successfully')).toBeInTheDocument();
    expect(recordedRequests).toContainEqual({
      method: 'POST',
      path: '/api/users',
    });
  });

  it('edits a user and prevents current user from changing own role', async () => {
    const { user } = renderWithProviders(
      <>
        <UserManager />
        <Toaster />
      </>
    );

    await screen.findByText('Alice Admin');

    // Current user: role selector disabled
    await user.click(
      screen.getByRole('button', { name: 'Actions for Alice Admin' })
    );
    await user.click(await screen.findByRole('menuitem', { name: /^edit$/i }));

    const selfDialog = await screen.findByRole('dialog');
    expect(
      within(selfDialog).getByTestId('chunky-select-trigger')
    ).toBeDisabled();
    await user.click(
      within(selfDialog).getByRole('button', { name: /cancel/i })
    );

    // Edit Charlie
    await user.click(
      screen.getByRole('button', { name: 'Actions for Charlie Viewer' })
    );
    await user.click(await screen.findByRole('menuitem', { name: /^edit$/i }));

    const editDialog = await screen.findByRole('dialog');
    const nameInput = within(editDialog).getByLabelText(/^name$/i);
    await user.clear(nameInput);
    await user.type(nameInput, 'Charlie Promoted');
    await user.click(within(editDialog).getByTestId('chunky-select-trigger'));
    await user.click(await screen.findByRole('option', { name: 'Admin' }));
    await user.click(
      within(editDialog).getByRole('button', { name: /save changes/i })
    );

    await waitFor(() => {
      expect(screen.getByText('Charlie Promoted')).toBeInTheDocument();
    });
    expect(screen.getByText('User updated successfully')).toBeInTheDocument();
    expect(recordedRequests).toContainEqual({
      method: 'PUT',
      path: '/api/users/u-3',
    });
  });

  it('deletes a non-current user and disables deleting the current user', async () => {
    const { user } = renderWithProviders(
      <>
        <UserManager />
        <Toaster />
      </>
    );

    await screen.findByText('Alice Admin');

    await user.click(
      screen.getByRole('button', { name: 'Actions for Alice Admin' })
    );
    expect(
      await screen.findByRole('menuitem', { name: /^delete$/i })
    ).toBeDisabled();
    await user.keyboard('{Escape}');

    await user.click(
      screen.getByRole('button', { name: 'Actions for Charlie Viewer' })
    );
    await user.click(
      await screen.findByRole('menuitem', { name: /^delete$/i })
    );

    const deleteDialog = await screen.findByRole('dialog');
    await user.click(
      within(deleteDialog).getByRole('button', { name: /^delete$/i })
    );

    await waitFor(() => {
      expect(screen.queryByText('Charlie Viewer')).not.toBeInTheDocument();
    });
    expect(screen.getByText('User deleted successfully')).toBeInTheDocument();
    expect(recordedRequests).toContainEqual({
      method: 'DELETE',
      path: '/api/users/u-3',
    });
  });

  it('unlocks a locked user and shows success or error toasts', async () => {
    const { user } = renderWithProviders(
      <>
        <UserManager />
        <Toaster />
      </>
    );

    await screen.findByText('Bob Locked');

    // First test error toast
    failUnlock = true;
    await user.click(
      screen.getByRole('button', { name: 'Actions for Bob Locked' })
    );
    await user.click(
      await screen.findByRole('menuitem', { name: /unlock account/i })
    );

    expect(
      await screen.findByText('Unable to unlock user')
    ).toBeInTheDocument();

    // Now test success unlock
    failUnlock = false;
    await user.click(
      screen.getByRole('button', { name: 'Actions for Bob Locked' })
    );
    await user.click(
      await screen.findByRole('menuitem', { name: /unlock account/i })
    );

    await waitFor(() => {
      expect(
        within(screen.getByTestId('user-card-u-2')).getByText('Active')
      ).toBeInTheDocument();
    });
    expect(screen.getByText('User unlocked successfully')).toBeInTheDocument();
    expect(recordedRequests).toContainEqual({
      method: 'POST',
      path: '/api/users/u-2/unlock',
    });
  });

  it('revokes user sessions and shows success or error toasts', async () => {
    const { user } = renderWithProviders(
      <>
        <UserManager />
        <Toaster />
      </>
    );

    await screen.findByText('Bob Locked');

    failRevoke = true;
    await user.click(
      screen.getByRole('button', { name: 'Actions for Bob Locked' })
    );
    await user.click(
      await screen.findByRole('menuitem', { name: /revoke sessions/i })
    );

    expect(
      await screen.findByText('Unable to revoke sessions')
    ).toBeInTheDocument();

    failRevoke = false;
    await user.click(
      screen.getByRole('button', { name: 'Actions for Bob Locked' })
    );
    await user.click(
      await screen.findByRole('menuitem', { name: /revoke sessions/i })
    );

    expect(
      await screen.findByText('User sessions revoked')
    ).toBeInTheDocument();
    expect(recordedRequests).toContainEqual({
      method: 'POST',
      path: '/api/users/u-2/revoke-sessions',
    });
  });
});
