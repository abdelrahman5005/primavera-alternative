import { Outlet, useLocation, NavLink } from 'react-router-dom';
import { useState } from 'react';
import { Menu, X, ChevronLeft, ChevronRight, LogOut, User, Settings, Home, Calendar, Database, GitBranch, BarChart2, Layers } from 'lucide-react';
import { clsx } from 'clsx';
import { useAuthStore } from '../../store/authStore';
import { useProjectStore } from '../../store/projectStore';
import { Button } from '../ui/Button';
import { Dropdown, DropdownItem } from '../ui/Dropdown';
import { Modal, ConfirmDialog } from '../ui/Modal';

const navigation = [
  { name: 'Dashboard', href: '/projects/:projectId', icon: Home },
  { name: 'Gantt Chart', href: '/projects/:projectId/gantt', icon: Calendar },
  { name: 'WBS', href: '/projects/:projectId/wbs', icon: GitBranch },
  { name: 'Resources', href: '/projects/:projectId/resources', icon: Database },
  { name: 'Baselines', href: '/projects/:projectId/baselines', icon: Layers },
  { name: 'Reports', href: '/projects/:projectId/reports', icon: BarChart2 },
];

export function Layout() {
  const location = useLocation();
  const { user, logout } = useAuthStore();
  const { currentProject, setCurrentProject, fetchProjects } = useProjectStore();
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [showProjectSwitcher, setShowProjectSwitcher] = useState(false);
  const [showUserMenu, setShowUserMenu] = useState(false);
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);

  const handleLogout = () => {
    logout();
    setShowLogoutConfirm(false);
  };

  const isActive = (href: string) => {
    const pattern = href.replace(':projectId', currentProject?.id || '');
    return location.pathname.startsWith(pattern.replace('*', ''));
  };

  return (
    <div className="min-h-screen bg-surface-50">
      {/* Mobile menu button */}
      <button
        className="lg:hidden fixed top-4 left-4 z-50 btn-ghost btn-icon p-2"
        onClick={() => setMobileMenuOpen(true)}
        aria-label="Open menu"
      >
        <Menu className="w-6 h-6" />
      </button>

      {/* Sidebar */}
      <aside
        className={clsx(
          'sidebar',
          sidebarCollapsed && 'collapsed',
          mobileMenuOpen && 'translate-x-0',
          !mobileMenuOpen && '-translate-x-full lg:translate-x-0'
        )}
        aria-label="Main navigation"
      >
        <div className="flex flex-col h-full">
          {/* Logo */}
          <div className="flex items-center justify-between h-16 px-4 border-b border-surface-200">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 bg-primary-600 rounded-lg flex items-center justify-center">
                <Calendar className="w-5 h-5 text-white" />
              </div>
              {!sidebarCollapsed && (
                <span className="font-semibold text-lg text-surface-900">Primavera</span>
              )}
            </div>
            <button
              onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
              className="btn-ghost btn-icon p-1 rounded-lg"
              aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            >
              {sidebarCollapsed ? <ChevronRight className="w-5 h-5" /> : <ChevronLeft className="w-5 h-5" />}
            </button>
          </div>

          {/* Project Switcher */}
          <div className="p-4 border-b border-surface-200">
            <button
              onClick={() => setShowProjectSwitcher(true)}
              className={clsx('w-full text-left p-3 rounded-lg hover:bg-surface-100 transition-colors', sidebarCollapsed && 'justify-center')}
            >
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 bg-primary-100 rounded-lg flex items-center justify-center flex-shrink-0">
                  <Layers className="w-4 h-4 text-primary-600" />
                </div>
                {!sidebarCollapsed && (
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-surface-900 truncate">
                      {currentProject?.name || 'Select Project'}
                    </p>
                    <p className="text-xs text-surface-500 truncate">
                      {currentProject?.code || 'No project selected'}
                    </p>
                  </div>
                )}
              </div>
            </button>
          </div>

          {/* Navigation */}
          <nav className="flex-1 p-4 space-y-1 overflow-y-auto" aria-label="Project navigation">
            {currentProject && navigation.map((item) => {
              const Icon = item.icon;
              const active = isActive(item.href);
              return (
                <NavLink
                  key={item.name}
                  to={item.href.replace(':projectId', currentProject.id)}
                  className={clsx(
                    'flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors',
                    active
                      ? 'bg-primary-50 text-primary-700'
                      : 'text-surface-600 hover:bg-surface-100 hover:text-surface-900',
                    sidebarCollapsed && 'justify-center'
                  )}
                  aria-current={active ? 'page' : undefined}
                  onClick={() => setMobileMenuOpen(false)}
                >
                  <Icon className={clsx('w-5 h-5 flex-shrink-0', active && 'text-primary-600')} aria-hidden="true" />
                  {!sidebarCollapsed && <span>{item.name}</span>}
                </NavLink>
              );
            })}
          </nav>

          {/* Footer */}
          <div className="p-4 border-t border-surface-200">
            <button
              onClick={() => setShowUserMenu(true)}
              className={clsx('w-full flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-surface-100 transition-colors', sidebarCollapsed && 'justify-center')}
            >
              <div className="w-8 h-8 bg-surface-200 rounded-full flex items-center justify-center flex-shrink-0">
                <User className="w-4 h-4 text-surface-600" />
              </div>
              {!sidebarCollapsed && (
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-surface-900 truncate">{user?.name}</p>
                  <p className="text-xs text-surface-500 truncate">{user?.email}</p>
                </div>
              )}
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile overlay */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 bg-black/50 z-30 lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Main content */}
      <main className={clsx('lg:ml-64 transition-all duration-200', sidebarCollapsed && 'lg:ml-16')}>
        {/* Top bar */}
        <header className="sticky top-0 z-20 bg-white/80 backdrop-blur-sm border-b border-surface-200">
          <div className="flex items-center justify-between h-16 px-4 lg:px-6">
            <div className="flex items-center gap-4">
              <h1 className="text-xl font-semibold text-surface-900">
                {currentProject?.name || 'Welcome'}
              </h1>
              {currentProject && (
                <span className="badge badge-primary text-xs">{currentProject.code}</span>
              )}
            </div>

            <div className="flex items-center gap-2">
              <Button variant="ghost" size="icon" onClick={() => setShowProjectSwitcher(true)}>
                <Layers className="w-5 h-5" />
              </Button>
              <Button variant="ghost" size="icon" onClick={() => setShowUserMenu(true)}>
                <Settings className="w-5 h-5" />
              </Button>
              <div className="w-px h-6 bg-surface-200 mx-2" />
              <div className="w-8 h-8 bg-surface-200 rounded-full flex items-center justify-center">
                <User className="w-4 h-4 text-surface-600" />
              </div>
            </div>
          </div>
        </header>

        {/* Page content */}
        <div className="p-4 lg:p-6">
          <Outlet />
        </div>
      </main>

      {/* Project Switcher Modal */}
      <Modal
        isOpen={showProjectSwitcher}
        onClose={() => setShowProjectSwitcher(false)}
        title="Switch Project"
        size="lg"
      >
        <div className="space-y-2 max-h-96 overflow-y-auto">
          {useProjectStore.getState().projects.map((project) => (
            <button
              key={project.id}
              onClick={() => {
                setCurrentProject(project);
                setShowProjectSwitcher(false);
              }}
              className={clsx(
                'w-full p-4 rounded-lg text-left border transition-colors',
                currentProject?.id === project.id
                  ? 'border-primary-200 bg-primary-50'
                  : 'border-surface-200 hover:bg-surface-50'
              )}
            >
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-medium text-surface-900">{project.name}</p>
                  <p className="text-sm text-surface-500">{project.code} • {project.status}</p>
                </div>
                {currentProject?.id === project.id && (
                  <span className="badge badge-primary">Current</span>
                )}
              </div>
            </button>
          ))}
          {useProjectStore.getState().projects.length === 0 && (
            <div className="text-center py-8 text-surface-500">
              <p>No projects found</p>
            </div>
          )}
        </div>
      </Modal>

      {/* User Menu Dropdown */}
      <Dropdown
        trigger={
          <button className="btn-ghost btn-icon p-2" onClick={() => setShowUserMenu(true)}>
            <Settings className="w-5 h-5" />
          </button>
        }
        items={[
          { label: 'Profile', icon: <User className="w-4 h-4" />, onClick: () => {} },
          { label: 'Settings', icon: <Settings className="w-4 h-4" />, onClick: () => {} },
          { divider: true },
          { label: 'Logout', icon: <LogOut className="w-4 h-4" />, onClick: () => setShowLogoutConfirm(true), danger: true },
        ]}
        align="right"
      />

      {/* Logout Confirmation */}
      <ConfirmDialog
        isOpen={showLogoutConfirm}
        onClose={() => setShowLogoutConfirm(false)}
        onConfirm={handleLogout}
        title="Confirm Logout"
        message="Are you sure you want to log out?"
        confirmText="Logout"
        variant="danger"
        size="sm"
      />
    </div>
  );
}