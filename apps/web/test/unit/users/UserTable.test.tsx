import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderWithProviders, screen, within } from '../../utils';
import { UserTable, type AdminUserItem } from '@/modules/users';

const FUTURE_ISO = new Date(Date.now() + 60 * 60 * 1000).toISOString();
const PAST_ISO = new Date(Date.now() - 60 * 60 * 1000).toISOString();

const mockUsers: AdminUserItem[] = [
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
    name: 'Bob Viewer',
    email: 'bob@example.com',
    role: 'viewer',
    failedAttempts: 5,
    lockedUntil: FUTURE_ISO,
    createdAt: '2026-03-15T00:00:00.000Z',
  },
  {
    id: 'u-3',
    name: 'Charlie ExpiredLock',
    email: 'charlie@example.com',
    role: 'viewer',
    failedAttempts: 2,
    lockedUntil: PAST_ISO,
    createdAt: '2026-02-20T00:00:00.000Z',
  },
];

describe('UserTable', () => {
  const onEdit = vi.fn();
  const onUnlock = vi.fn();
  const onRevokeSessions = vi.fn();
  const onDelete = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders 6 columns, user rows, badges, and count', () => {
    renderWithProviders(
      <UserTable
        users={mockUsers}
        currentUserId="u-1"
        onEdit={onEdit}
        onUnlock={onUnlock}
        onRevokeSessions={onRevokeSessions}
        onDelete={onDelete}
      />
    );

    const header = screen.getByTestId('user-table-header');
    expect(within(header).getByText('#')).toBeInTheDocument();
    expect(
      within(header).getByRole('button', { name: 'User' })
    ).toBeInTheDocument();
    expect(
      within(header).getByRole('button', { name: 'Role' })
    ).toBeInTheDocument();
    expect(
      within(header).getByRole('button', { name: 'Status' })
    ).toBeInTheDocument();
    expect(
      within(header).getByRole('button', { name: 'Created' })
    ).toBeInTheDocument();

    expect(screen.getByTestId('user-count')).toHaveTextContent('3 users');

    const aliceRow = screen.getByTestId('user-card-u-1');
    expect(within(aliceRow).getByText('1')).toBeInTheDocument();
    expect(within(aliceRow).getByText('Alice Admin')).toBeInTheDocument();
    expect(within(aliceRow).getByText('alice@example.com')).toBeInTheDocument();
    expect(within(aliceRow).getByText('You')).toBeInTheDocument();
    expect(within(aliceRow).getByText('Admin')).toBeInTheDocument();
    expect(within(aliceRow).getByText('Active')).toBeInTheDocument();

    const bobRow = screen.getByTestId('user-card-u-2');
    expect(within(bobRow).getByText('2')).toBeInTheDocument();
    expect(within(bobRow).getByText('Bob Viewer')).toBeInTheDocument();
    expect(within(bobRow).queryByText('You')).not.toBeInTheDocument();
    expect(within(bobRow).getByText('Viewer')).toBeInTheDocument();
    expect(within(bobRow).getByText('Locked')).toBeInTheDocument();

    const charlieRow = screen.getByTestId('user-card-u-3');
    expect(within(charlieRow).getByText('3')).toBeInTheDocument();
    expect(within(charlieRow).getByText('Active')).toBeInTheDocument();
  });

  it('renders loading skeletons when isLoading is true', () => {
    renderWithProviders(
      <UserTable
        users={[]}
        isLoading
        onEdit={onEdit}
        onUnlock={onUnlock}
        onRevokeSessions={onRevokeSessions}
        onDelete={onDelete}
      />
    );

    expect(screen.getByTestId('user-skeleton-list')).toBeInTheDocument();
    expect(screen.getAllByTestId('user-skeleton-row')).toHaveLength(3);
    expect(screen.queryByTestId('user-card-grid')).not.toBeInTheDocument();
  });

  it('renders error state when isError is true', () => {
    renderWithProviders(
      <UserTable
        users={[]}
        isError
        error={new Error('Failed to fetch users')}
        onEdit={onEdit}
        onUnlock={onUnlock}
        onRevokeSessions={onRevokeSessions}
        onDelete={onDelete}
      />
    );

    expect(screen.getByText('Failed to fetch users')).toBeInTheDocument();
    expect(screen.queryByTestId('user-card-grid')).not.toBeInTheDocument();
  });

  it('distinguishes between no users and no filter matches empty states', async () => {
    const { rerender, user } = renderWithProviders(
      <UserTable
        users={[]}
        onEdit={onEdit}
        onUnlock={onUnlock}
        onRevokeSessions={onRevokeSessions}
        onDelete={onDelete}
      />
    );

    expect(screen.getByTestId('user-empty-state')).toBeInTheDocument();
    expect(screen.getByText(/no users yet/i)).toBeInTheDocument();

    rerender(
      <UserTable
        users={mockUsers}
        onEdit={onEdit}
        onUnlock={onUnlock}
        onRevokeSessions={onRevokeSessions}
        onDelete={onDelete}
      />
    );

    const searchInput = screen.getByPlaceholderText(/search users/i);
    await user.type(searchInput, 'nobody-matches-this');

    expect(screen.getByTestId('user-empty-state')).toBeInTheDocument();
    expect(screen.getByText(/no users match/i)).toBeInTheDocument();
    expect(screen.getByTestId('user-count')).toHaveTextContent('0 users');
  });

  it('filters by name and email in uncontrolled mode', async () => {
    const { user } = renderWithProviders(
      <UserTable
        users={mockUsers}
        onEdit={onEdit}
        onUnlock={onUnlock}
        onRevokeSessions={onRevokeSessions}
        onDelete={onDelete}
      />
    );

    const searchInput = screen.getByPlaceholderText(/search users/i);
    await user.type(searchInput, 'bob@example');

    expect(screen.getByText('Bob Viewer')).toBeInTheDocument();
    expect(screen.queryByText('Alice Admin')).not.toBeInTheDocument();
    expect(screen.queryByText('Charlie ExpiredLock')).not.toBeInTheDocument();
    expect(screen.getByTestId('user-count')).toHaveTextContent('1 user');

    await user.clear(searchInput);
    await user.type(searchInput, 'charlie');

    expect(screen.getByText('Charlie ExpiredLock')).toBeInTheDocument();
    expect(screen.queryByText('Bob Viewer')).not.toBeInTheDocument();
  });

  it('filters by role via ChunkySelect in uncontrolled and controlled modes', async () => {
    const onRoleFilterChange = vi.fn();
    const { user, rerender } = renderWithProviders(
      <UserTable
        users={mockUsers}
        onRoleFilterChange={onRoleFilterChange}
        onEdit={onEdit}
        onUnlock={onUnlock}
        onRevokeSessions={onRevokeSessions}
        onDelete={onDelete}
      />
    );

    const trigger = screen.getByTestId('user-role-filter');
    expect(trigger).toHaveTextContent('All roles');

    await user.click(trigger);
    await user.click(await screen.findByRole('option', { name: 'Admin' }));

    expect(onRoleFilterChange).toHaveBeenCalledWith('admin');
    expect(screen.getByText('Alice Admin')).toBeInTheDocument();
    expect(screen.queryByText('Bob Viewer')).not.toBeInTheDocument();

    await user.click(trigger);
    await user.click(await screen.findByRole('option', { name: 'Viewer' }));

    expect(onRoleFilterChange).toHaveBeenCalledWith('viewer');
    expect(screen.queryByText('Alice Admin')).not.toBeInTheDocument();
    expect(screen.getByText('Bob Viewer')).toBeInTheDocument();
    expect(screen.getByText('Charlie ExpiredLock')).toBeInTheDocument();

    // Controlled mode
    const controlledChange = vi.fn();
    rerender(
      <UserTable
        users={mockUsers}
        roleFilter="admin"
        onRoleFilterChange={controlledChange}
        onEdit={onEdit}
        onUnlock={onUnlock}
        onRevokeSessions={onRevokeSessions}
        onDelete={onDelete}
      />
    );

    expect(screen.getByText('Alice Admin')).toBeInTheDocument();
    expect(screen.queryByText('Bob Viewer')).not.toBeInTheDocument();

    await user.click(screen.getByTestId('user-role-filter'));
    await user.click(await screen.findByRole('option', { name: 'All roles' }));
    expect(controlledChange).toHaveBeenCalledWith('all');
  });

  it('sorts users by name, role, status, and createdAt', async () => {
    const { user } = renderWithProviders(
      <UserTable
        users={mockUsers}
        onEdit={onEdit}
        onUnlock={onUnlock}
        onRevokeSessions={onRevokeSessions}
        onDelete={onDelete}
      />
    );

    const getRowOrder = () =>
      Array.from(screen.getByTestId('user-card-grid').children).map((el) =>
        el.getAttribute('data-testid')
      );

    // Sort by User (name) ascending then descending
    const userBtn = screen.getByRole('button', { name: 'User' });
    await user.click(userBtn);
    expect(getRowOrder()).toEqual([
      'user-card-u-1',
      'user-card-u-2',
      'user-card-u-3',
    ]);
    await user.click(userBtn);
    expect(getRowOrder()).toEqual([
      'user-card-u-3',
      'user-card-u-2',
      'user-card-u-1',
    ]);

    // Sort by Role ascending (admin before viewer) and descending
    const roleBtn = screen.getByRole('button', { name: 'Role' });
    await user.click(roleBtn);
    expect(getRowOrder()[0]).toBe('user-card-u-1');
    await user.click(roleBtn);
    expect(getRowOrder()[2]).toBe('user-card-u-1');

    // Sort by Status ascending (Active before Locked) and descending (Locked first)
    const statusBtn = screen.getByRole('button', { name: 'Status' });
    await user.click(statusBtn);
    expect(getRowOrder()[2]).toBe('user-card-u-2');
    await user.click(statusBtn);
    expect(getRowOrder()[0]).toBe('user-card-u-2');

    // Sort by Created ascending (Jan -> Feb -> Mar) and descending (Mar -> Feb -> Jan)
    const createdBtn = screen.getByRole('button', { name: 'Created' });
    await user.click(createdBtn);
    expect(getRowOrder()).toEqual([
      'user-card-u-1',
      'user-card-u-3',
      'user-card-u-2',
    ]);
    await user.click(createdBtn);
    expect(getRowOrder()).toEqual([
      'user-card-u-2',
      'user-card-u-3',
      'user-card-u-1',
    ]);
  });

  it('supports controlled searchTerm and sort props', async () => {
    const onSearchChange = vi.fn();
    const onSort = vi.fn();
    const { user } = renderWithProviders(
      <UserTable
        users={mockUsers}
        searchTerm="Alice"
        onSearchChange={onSearchChange}
        sortField="name"
        sortDirection="asc"
        onSort={onSort}
        onEdit={onEdit}
        onUnlock={onUnlock}
        onRevokeSessions={onRevokeSessions}
        onDelete={onDelete}
      />
    );

    expect(screen.getByText('Alice Admin')).toBeInTheDocument();
    expect(screen.queryByText('Bob Viewer')).not.toBeInTheDocument();

    await user.type(screen.getByPlaceholderText(/search users/i), '!');
    expect(onSearchChange).toHaveBeenCalledWith('Alice!');

    await user.click(screen.getByRole('button', { name: 'Created' }));
    expect(onSort).toHaveBeenCalledWith('createdAt');
  });

  it('handles action menu items: disables self-delete, shows Unlock only for locked users, and fires callbacks', async () => {
    const { user } = renderWithProviders(
      <UserTable
        users={mockUsers}
        currentUserId="u-1"
        onEdit={onEdit}
        onUnlock={onUnlock}
        onRevokeSessions={onRevokeSessions}
        onDelete={onDelete}
      />
    );

    // Current user (Alice, unlocked): Unlock hidden, Delete disabled
    await user.click(
      screen.getByRole('button', { name: 'Actions for Alice Admin' })
    );
    expect(
      screen.queryByRole('menuitem', { name: /unlock account/i })
    ).not.toBeInTheDocument();
    const selfDeleteItem = await screen.findByRole('menuitem', {
      name: /^delete$/i,
    });
    expect(selfDeleteItem).toBeDisabled();

    await user.click(
      await screen.findByRole('menuitem', { name: /revoke sessions/i })
    );
    expect(onRevokeSessions).toHaveBeenCalledWith(mockUsers[0]);

    // Locked user (Bob): Unlock shown and fires onUnlock
    await user.click(
      screen.getByRole('button', { name: 'Actions for Bob Viewer' })
    );
    const unlockItem = await screen.findByRole('menuitem', {
      name: /unlock account/i,
    });
    await user.click(unlockItem);
    expect(onUnlock).toHaveBeenCalledWith(mockUsers[1]);

    // Expired lock user (Charlie): Unlock NOT shown, Edit and Delete enabled
    await user.click(
      screen.getByRole('button', { name: 'Actions for Charlie ExpiredLock' })
    );
    expect(
      screen.queryByRole('menuitem', { name: /unlock account/i })
    ).not.toBeInTheDocument();
    await user.click(await screen.findByRole('menuitem', { name: /^edit$/i }));
    expect(onEdit).toHaveBeenCalledWith(mockUsers[2]);

    await user.click(
      screen.getByRole('button', { name: 'Actions for Charlie ExpiredLock' })
    );
    const deleteItem = await screen.findByRole('menuitem', {
      name: /^delete$/i,
    });
    expect(deleteItem).toBeEnabled();
    await user.click(deleteItem);
    expect(onDelete).toHaveBeenCalledWith(mockUsers[2]);
  });
});
