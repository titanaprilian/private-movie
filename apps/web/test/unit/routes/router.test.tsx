import { describe, expect, it, beforeEach } from 'vitest';
import { createRouter, createMemoryHistory } from '@tanstack/react-router';
import { routeTree } from '@/routeTree.gen';
import { useAuthStore } from '@/modules/auth/internal/store';

describe('Router integration - /admin auth guard & relocated pages', () => {
  beforeEach(() => {
    useAuthStore.setState({
      isAuthenticated: false,
      user: null,
      error: null,
    });
  });

  it('redirects /admin to /admin/login when unauthenticated', async () => {
    const memoryHistory = createMemoryHistory({
      initialEntries: ['/admin'],
    });

    const router = createRouter({
      routeTree,
      history: memoryHistory,
    });

    await router.load();

    expect(router.state.location.pathname).toBe('/admin/login');
  });

  it('redirects /admin/videos to /admin/login when unauthenticated', async () => {
    const memoryHistory = createMemoryHistory({
      initialEntries: ['/admin/videos'],
    });

    const router = createRouter({
      routeTree,
      history: memoryHistory,
    });

    await router.load();

    expect(router.state.location.pathname).toBe('/admin/login');
  });

  it('redirects /admin/profile to /admin/login when unauthenticated', async () => {
    const memoryHistory = createMemoryHistory({
      initialEntries: ['/admin/profile'],
    });

    const router = createRouter({
      routeTree,
      history: memoryHistory,
    });

    await router.load();

    expect(router.state.location.pathname).toBe('/admin/login');
  });

  it('allows /admin/login without authentication (no guard loop)', async () => {
    useAuthStore.setState({
      isAuthenticated: false,
      user: null,
    });

    const memoryHistory = createMemoryHistory({
      initialEntries: ['/admin/login'],
    });

    const router = createRouter({
      routeTree,
      history: memoryHistory,
    });

    await router.load();

    expect(router.state.location.pathname).toBe('/admin/login');
  });

  it('renders the dashboard at /admin when authenticated (no redirect)', async () => {
    useAuthStore.setState({
      isAuthenticated: true,
      user: {
        id: '1',
        email: 'admin@example.com',
        name: 'Admin',
        role: 'admin',
        createdAt: new Date(),
      },
    });

    const memoryHistory = createMemoryHistory({
      initialEntries: ['/admin'],
    });

    const router = createRouter({
      routeTree,
      history: memoryHistory,
    });

    await router.load();

    expect(router.state.location.pathname).toBe('/admin');
  });

  it('allows /admin/videos when authenticated', async () => {
    useAuthStore.setState({
      isAuthenticated: true,
      user: {
        id: '1',
        email: 'admin@example.com',
        name: 'Admin',
        role: 'admin',
        createdAt: new Date(),
      },
    });

    const memoryHistory = createMemoryHistory({
      initialEntries: ['/admin/videos'],
    });

    const router = createRouter({
      routeTree,
      history: memoryHistory,
    });

    await router.load();

    expect(router.state.location.pathname).toBe('/admin/videos');
  });

  it('allows /admin/profile when authenticated', async () => {
    useAuthStore.setState({
      isAuthenticated: true,
      user: {
        id: '1',
        email: 'admin@example.com',
        name: 'Admin',
        role: 'admin',
        createdAt: new Date(),
      },
    });

    const memoryHistory = createMemoryHistory({
      initialEntries: ['/admin/profile'],
    });

    const router = createRouter({
      routeTree,
      history: memoryHistory,
    });

    await router.load();

    expect(router.state.location.pathname).toBe('/admin/profile');
  });

  it('allows /admin/users when authenticated as admin', async () => {
    useAuthStore.setState({
      isAuthenticated: true,
      user: {
        id: '1',
        email: 'admin@example.com',
        name: 'Admin',
        role: 'admin',
        createdAt: new Date(),
      },
    });

    const memoryHistory = createMemoryHistory({
      initialEntries: ['/admin/users'],
    });

    const router = createRouter({
      routeTree,
      history: memoryHistory,
    });

    await router.load();

    expect(router.state.location.pathname).toBe('/admin/users');
  });

  it('redirects authenticated viewer away from /admin and /admin/login to /', async () => {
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

    for (const path of ['/admin', '/admin/users', '/admin/login']) {
      const router = createRouter({
        routeTree,
        history: createMemoryHistory({ initialEntries: [path] }),
      });

      await router.load();

      expect(router.state.location.pathname).toBe('/');
    }
  });

  it('allows root / without authentication', async () => {
    useAuthStore.setState({
      isAuthenticated: false,
      user: null,
    });

    const memoryHistory = createMemoryHistory({
      initialEntries: ['/'],
    });

    const router = createRouter({
      routeTree,
      history: memoryHistory,
    });

    await router.load();

    expect(router.state.location.pathname).toBe('/');
  });

  it('allows /guide/adblock without authentication', async () => {
    useAuthStore.setState({
      isAuthenticated: false,
      user: null,
    });

    const memoryHistory = createMemoryHistory({
      initialEntries: ['/guide/adblock'],
    });

    const router = createRouter({
      routeTree,
      history: memoryHistory,
    });

    await router.load();

    expect(router.state.location.pathname).toBe('/guide/adblock');
  });
});
