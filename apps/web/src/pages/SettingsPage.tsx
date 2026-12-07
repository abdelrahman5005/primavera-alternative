import { useState } from 'react';
import { useAuthStore } from '../store/authStore';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Input, Select as SelectComponent } from '../components/ui/Input';
import { LoadingSpinner } from '../components/ui/LoadingSpinner';
import { User, Settings, Shield, Bell, Palette, Globe, Key, LogOut, Moon, Sun, Monitor } from 'lucide-react';
import { clsx } from 'clsx';

export function SettingsPage() {
  const { user, logout } = useAuthStore();
  const [activeTab, setActiveTab] = useState<'profile' | 'appearance' | 'notifications' | 'security'>('profile');
  const [formData, setFormData] = useState({
    name: user?.name || '',
    email: user?.email || '',
    timezone: 'UTC',
    locale: 'en',
  });
  const [passwordData, setPasswordData] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });
  const [theme, setTheme] = useState<'light' | 'dark' | 'system'>('system');
  const [saving, setSaving] = useState(false);

  const tabs = [
    { id: 'profile', label: 'Profile', icon: User },
    { id: 'appearance', label: 'Appearance', icon: Palette },
    { id: 'notifications', label: 'Notifications', icon: Bell },
    { id: 'security', label: 'Security', icon: Shield },
  ];

  const handleProfileSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      // API call to update profile
      await new Promise(resolve => setTimeout(resolve, 1000));
      setSaving(false);
    } catch (err) {
      setSaving(false);
    }
  };

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (passwordData.newPassword !== passwordData.confirmPassword) {
      alert('Passwords do not match');
      return;
    }
    setSaving(true);
    try {
      // API call to change password
      await new Promise(resolve => setTimeout(resolve, 1000));
      setPasswordData({ currentPassword: '', newPassword: '', confirmPassword: '' });
      setSaving(false);
    } catch (err) {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-surface-900">Settings</h1>
        <p className="text-surface-600 mt-1">Manage your account and preferences</p>
      </div>

      {/* Tabs */}
      <div className="tabs border-b border-surface-200">
        {tabs.map(tab => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={clsx('tab flex items-center gap-2', activeTab === tab.id && 'active')}
            >
              <Icon className="w-4 h-4" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Profile Tab */}
      {activeTab === 'profile' && (
        <Card>
          <form onSubmit={handleProfileSubmit} className="space-y-6 p-6">
            <div className="flex items-center gap-6">
              <div className="w-20 h-20 bg-surface-200 rounded-full flex items-center justify-center">
                <User className="w-10 h-10 text-surface-600" />
              </div>
              <div>
                <h3 className="text-lg font-semibold text-surface-900">Profile Picture</h3>
                <p className="text-sm text-surface-500">Click to upload a new avatar</p>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                label="Full Name"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                placeholder="John Doe"
              />
              <Input
                label="Email"
                type="email"
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                placeholder="you@example.com"
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <SelectComponent
                label="Timezone"
                value={formData.timezone}
                onChange={(value) => setFormData({ ...formData, timezone: value })}
                options={[
                  { value: 'UTC', label: 'UTC (Coordinated Universal Time)' },
                  { value: 'America/New_York', label: 'Eastern Time (ET)' },
                  { value: 'America/Chicago', label: 'Central Time (CT)' },
                  { value: 'America/Denver', label: 'Mountain Time (MT)' },
                  { value: 'America/Los_Angeles', label: 'Pacific Time (PT)' },
                  { value: 'Europe/London', label: 'Greenwich Mean Time (GMT)' },
                  { value: 'Europe/Paris', label: 'Central European Time (CET)' },
                  { value: 'Asia/Dubai', label: 'Gulf Standard Time (GST)' },
                  { value: 'Asia/Riyadh', label: 'Arabian Standard Time (AST)' },
                  { value: 'Asia/Singapore', label: 'Singapore Time (SGT)' },
                ]}
              />
              <SelectComponent
                label="Language"
                value={formData.locale}
                onChange={(value) => setFormData({ ...formData, locale: value })}
                options={[
                  { value: 'en', label: 'English' },
                  { value: 'ar', label: 'العربية (Arabic)' },
                  { value: 'es', label: 'Español (Spanish)' },
                  { value: 'fr', label: 'Français (French)' },
                  { value: 'de', label: 'Deutsch (German)' },
                  { value: 'zh', label: '中文 (Chinese)' },
                ]}
              />
            </div>

            <div className="flex justify-end pt-4 border-t border-surface-200">
              <Button type="submit" loading={saving}>
                Save Changes
              </Button>
            </div>
          </form>
        </Card>
      )}

      {/* Appearance Tab */}
      {activeTab === 'appearance' && (
        <div className="space-y-6">
          <Card>
            <div className="p-6 border-b border-surface-200">
              <h3 className="text-lg font-semibold text-surface-900">Theme</h3>
              <p className="text-sm text-surface-500 mt-1">Choose your preferred color scheme</p>
            </div>
            <div className="p-6 grid gap-4 sm:grid-cols-3">
              {(['light', 'dark', 'system'] as const).map(t => (
                <button
                  key={t}
                  onClick={() => setTheme(t)}
                  className={clsx(
                    'relative p-6 rounded-xl border-2 transition-all',
                    theme === t
                      ? 'border-primary-500 bg-primary-50'
                      : 'border-surface-200 hover:border-surface-300'
                  )}
                >
                  <div className={clsx('w-full h-24 rounded-lg border', t === 'light' ? 'bg-white border-surface-200' : t === 'dark' ? 'bg-surface-900 border-surface-700' : 'bg-gradient-to-r from-white to-surface-900')}>
                    <div className="h-4 w-3/4 mx-auto mt-2 rounded" style={{ backgroundColor: t === 'light' ? '#e2e8f0' : t === 'dark' ? '#334155' : 'linear-gradient(to right, #e2e8f0, #334155)' }} />
                    <div className="h-8 w-full mx-auto mt-4 rounded" style={{ backgroundColor: t === 'light' ? '#f1f5f9' : t === 'dark' ? '#1e293b' : 'linear-gradient(to right, #f1f5f9, #1e293b)' }} />
                  </div>
                  <div className="mt-4 text-center">
                    <p className="font-medium capitalize">{t}</p>
                    <p className="text-sm text-surface-500 mt-1">
                      {t === 'light' ? 'Always light' : t === 'dark' ? 'Always dark' : 'Match system'}
                    </p>
                  </div>
                  {theme === t && (
                    <div className="absolute top-2 right-2 w-6 h-6 bg-primary-500 rounded-full flex items-center justify-center">
                      <Monitor className="w-4 h-4 text-white" />
                    </div>
                  )}
                </button>
              ))}
            </div>
          </Card>

          <Card>
            <div className="p-6 border-b border-surface-200">
              <h3 className="text-lg font-semibold text-surface-900">Display Options</h3>
            </div>
            <div className="p-6 space-y-4">
              <label className="flex items-center justify-between cursor-pointer">
                <div>
                  <p className="font-medium text-surface-900">Compact Mode</p>
                  <p className="text-sm text-surface-500">Reduce spacing for more content on screen</p>
                </div>
                <input type="checkbox" className="w-5 h-5 rounded border-surface-300 text-primary-600 focus:ring-primary-500" />
              </label>
              <label className="flex items-center justify-between cursor-pointer">
                <div>
                  <p className="font-medium text-surface-900">Show Tooltips</p>
                  <p className="text-sm text-surface-500">Display helpful hints on hover</p>
                </div>
                <input type="checkbox" defaultChecked className="w-5 h-5 rounded border-surface-300 text-primary-600 focus:ring-primary-500" />
              </label>
              <label className="flex items-center justify-between cursor-pointer">
                <div>
                  <p className="font-medium text-surface-900">Animations</p>
                  <p className="text-sm text-surface-500">Enable smooth transitions and animations</p>
                </div>
                <input type="checkbox" defaultChecked className="w-5 h-5 rounded border-surface-300 text-primary-600 focus:ring-primary-500" />
              </label>
            </div>
          </Card>
        </div>
      )}

      {/* Notifications Tab */}
      {activeTab === 'notifications' && (
        <Card>
          <div className="p-6 border-b border-surface-200">
            <h3 className="text-lg font-semibold text-surface-900">Notification Preferences</h3>
            <p className="text-sm text-surface-500 mt-1">Choose how you want to be notified</p>
          </div>
          <div className="p-6 space-y-4">
            {[
              { title: 'Email Notifications', desc: 'Receive email updates about project activity' },
              { title: 'In-App Notifications', desc: 'Show notifications within the application' },
              { title: 'Schedule Changes', desc: 'Notify when project schedule is updated' },
              { title: 'Resource Conflicts', desc: 'Alert when resources are overallocated' },
              { title: 'Task Assignments', desc: 'Notify when assigned to new tasks' },
              { title: 'Deadline Approaching', desc: 'Remind before task deadlines' },
            ].map((item, index) => (
              <label key={index} className="flex items-center justify-between cursor-pointer">
                <div>
                  <p className="font-medium text-surface-900">{item.title}</p>
                  <p className="text-sm text-surface-500">{item.desc}</p>
                </div>
                <input type="checkbox" defaultChecked className="w-5 h-5 rounded border-surface-300 text-primary-600 focus:ring-primary-500" />
              </label>
            ))}
          </div>
        </Card>
      )}

      {/* Security Tab */}
      {activeTab === 'security' && (
        <div className="space-y-6">
          <Card>
            <div className="p-6 border-b border-surface-200">
              <h3 className="text-lg font-semibold text-surface-900">Change Password</h3>
              <p className="text-sm text-surface-500 mt-1">Update your password regularly for security</p>
            </div>
            <form onSubmit={handlePasswordSubmit} className="p-6 space-y-4">
              <Input
                label="Current Password"
                type="password"
                value={passwordData.currentPassword}
                onChange={(e) => setPasswordData({ ...passwordData, currentPassword: e.target.value })}
                placeholder="••••••••"
                required
              />
              <Input
                label="New Password"
                type="password"
                value={passwordData.newPassword}
                onChange={(e) => setPasswordData({ ...passwordData, newPassword: e.target.value })}
                placeholder="••••••••"
                minLength={8}
                required
              />
              <Input
                label="Confirm New Password"
                type="password"
                value={passwordData.confirmPassword}
                onChange={(e) => setPasswordData({ ...passwordData, confirmPassword: e.target.value })}
                placeholder="••••••••"
                required
              />
              <div className="flex justify-end pt-4 border-t border-surface-200">
                <Button type="submit" loading={saving}>
                  Update Password
                </Button>
              </div>
            </form>
          </Card>

          <Card>
            <div className="p-6 border-b border-surface-200">
              <h3 className="text-lg font-semibold text-surface-900">Two-Factor Authentication</h3>
              <p className="text-sm text-surface-500 mt-1">Add an extra layer of security to your account</p>
            </div>
            <div className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-medium text-surface-900">Authenticator App</p>
                  <p className="text-sm text-surface-500">Use Google Authenticator, Authy, or similar</p>
                </div>
                <Button variant="outline">Enable 2FA</Button>
              </div>
            </div>
          </Card>

          <Card className="border-red-200">
            <div className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-medium text-red-700">Danger Zone</p>
                  <p className="text-sm text-red-600 mt-1">Irreversible actions</p>
                </div>
                <Button variant="danger" onClick={() => logout()}>
                  <LogOut className="w-4 h-4 mr-2" />
                  Sign Out Everywhere
                </Button>
              </div>
            </div>
          </Card>
        </div>
      )}

      {/* Select component for appearance tab */}
      <Select
        label="Select"
        value=""
        onChange={() => {}}
        options={[]}
      />
    </div>
  );
}

// Select component (inline for now)
function Select({ label, value, onChange, options }: any) {
  return (
    <div className="w-full">
      {label && <label className="label">{label}</label>}
      <select value={value} onChange={onChange} className="input">
        {options.map((opt: any) => <option key={opt.value} value={opt.value}>{opt.label}</option>)}
      </select>
    </div>
  );
}