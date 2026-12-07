import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Plus, Search, Filter, MoreVertical, Folder, Clock, CheckCircle, PauseCircle, XCircle, Loader2 } from 'lucide-react';
import { useProjectStore } from '../store/projectStore';
import { Button } from '../components/ui/Button';
import { Input, Textarea, Select } from '../components/ui/Input';
import { Card } from '../components/ui/Card';
import { Dropdown, DropdownItem } from '../components/ui/Dropdown';
import { Modal, ConfirmDialog } from '../components/ui/Modal';
import { LoadingSpinner } from '../components/ui/LoadingSpinner';
import { format } from 'date-fns';
import { clsx } from 'clsx';

const statusColors = {
  PLANNING: 'badge-neutral',
  ACTIVE: 'badge-primary',
  ON_HOLD: 'badge-warning',
  COMPLETED: 'badge-success',
  CANCELLED: 'badge-danger',
};

const statusIcons = {
  PLANNING: Folder,
  ACTIVE: Clock,
  ON_HOLD: PauseCircle,
  COMPLETED: CheckCircle,
  CANCELLED: XCircle,
};

export function ProjectListPage() {
  const { projects, isLoading, fetchProjects, createProject, deleteProject, setCurrentProject } = useProjectStore();
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [deletingProject, setDeletingProject] = useState<string | null>(null);
  const [formData, setFormData] = useState({
    code: '',
    name: '',
    description: '',
    startDate: format(new Date(), 'yyyy-MM-dd'),
    finishDate: format(new Date(Date.now() + 90 * 24 * 60 * 60 * 1000), 'yyyy-MM-dd'),
    currency: 'USD',
  });
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    fetchProjects();
  }, [fetchProjects]);

  const filteredProjects = projects.filter((p) => {
    const matchesSearch = p.name.toLowerCase().includes(search.toLowerCase()) || 
                         p.code.toLowerCase().includes(search.toLowerCase());
    const matchesStatus = statusFilter === 'all' || p.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormErrors({});
    
    // Validate
    const errors: Record<string, string> = {};
    if (!formData.code.trim()) errors.code = 'Project code is required';
    if (!/^[A-Z0-9-_]+$/.test(formData.code)) errors.code = 'Code must be uppercase alphanumeric with hyphens/underscores';
    if (!formData.name.trim()) errors.name = 'Project name is required';
    if (new Date(formData.startDate) >= new Date(formData.finishDate)) errors.finishDate = 'Finish date must be after start date';
    
    if (Object.keys(errors).length > 0) {
      setFormErrors(errors);
      return;
    }

    try {
      const project = await createProject(formData);
      setCurrentProject(project);
      navigate(`/projects/${project.id}`);
      setShowCreateModal(false);
      resetForm();
    } catch (err) {
      setFormErrors({ submit: err instanceof Error ? err.message : 'Failed to create project' });
    }
  };

  const resetForm = () => {
    setFormData({
      code: '',
      name: '',
      description: '',
      startDate: format(new Date(), 'yyyy-MM-dd'),
      finishDate: format(new Date(Date.now() + 90 * 24 * 60 * 60 * 1000), 'yyyy-MM-dd'),
      currency: 'USD',
    });
  };

  const handleDelete = async (projectId: string) => {
    setDeletingProject(projectId);
    try {
      await deleteProject(projectId);
    } catch (err) {
      // Error handled in store
    } finally {
      setDeletingProject(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-surface-900">Projects</h1>
          <p className="text-surface-600 mt-1">Manage your project portfolio</p>
        </div>
        <Button onClick={() => { resetForm(); setShowCreateModal(true); }} leftIcon={<Plus className="w-4 h-4" />}>
          New Project
        </Button>
      </div>

      {/* Search and Filter */}
      <div className="flex flex-col sm:flex-row gap-4">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-surface-400" />
          <input
            type="text"
            placeholder="Search projects..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="input pl-10"
          />
        </div>
        <div className="flex items-center gap-2">
          <Filter className="w-5 h-5 text-surface-400" />
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="input w-auto"
          >
            <option value="all">All Status</option>
            <option value="PLANNING">Planning</option>
            <option value="ACTIVE">Active</option>
            <option value="ON_HOLD">On Hold</option>
            <option value="COMPLETED">Completed</option>
            <option value="CANCELLED">Cancelled</option>
          </select>
        </div>
      </div>

      {/* Projects Grid */}
      {isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {[...Array(6)].map((_, i) => (
            <Card key={i} className="animate-pulse">
              <div className="h-6 bg-surface-200 rounded w-3/4 mb-4" />
              <div className="h-4 bg-surface-200 rounded w-1/2 mb-2" />
              <div className="h-4 bg-surface-200 rounded w-1/4" />
            </Card>
          ))}
        </div>
      ) : filteredProjects.length === 0 ? (
        <Card className="text-center py-12">
          <Folder className="w-12 h-12 text-surface-300 mx-auto mb-4" />
          <h3 className="text-lg font-medium text-surface-900 mb-2">No projects found</h3>
          <p className="text-surface-600 mb-4">
            {search || statusFilter !== 'all' 
              ? 'Try adjusting your search or filters' 
              : 'Create your first project to get started'}
          </p>
          <Button onClick={() => { resetForm(); setShowCreateModal(true); }} leftIcon={<Plus className="w-4 h-4" />}>
            {search || statusFilter !== 'all' ? 'Clear Filters' : 'Create Project'}
          </Button>
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {filteredProjects.map((project) => {
            const StatusIcon = statusIcons[project.status as keyof typeof statusIcons] || Folder;
            return (
              <Card key={project.id} className="group hover:shadow-md transition-shadow">
                <div className="flex items-start justify-between mb-4">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-primary-100 rounded-lg flex items-center justify-center">
                      <StatusIcon className="w-5 h-5 text-primary-600" />
                    </div>
                    <div>
                      <h3 className="font-semibold text-surface-900 truncate max-w-[200px]">{project.name}</h3>
                      <p className="text-sm text-surface-500">{project.code}</p>
                    </div>
                  </div>
                  <span className={clsx('badge', statusColors[project.status as keyof typeof statusColors] || 'badge-neutral')}>
                    {project.status}
                  </span>
                </div>

                <div className="space-y-2 mb-4 text-sm">
                  <div className="flex items-center gap-2 text-surface-600">
                    <Clock className="w-4 h-4" />
                    <span>{format(new Date(project.startDate), 'MMM d, yyyy')} - {format(new Date(project.finishDate), 'MMM d, yyyy')}</span>
                  </div>
                  {project.description && (
                    <p className="text-surface-600 line-clamp-2">{project.description}</p>
                  )}
                  <div className="flex items-center gap-4 text-surface-500">
                    <span>{project._count?.activities || 0} activities</span>
                    <span>{project._count?.wbsNodes || 0} WBS items</span>
                  </div>
                </div>

                <div className="flex items-center gap-2 pt-4 border-t border-surface-100">
                  <Button
                    variant="ghost"
                    size="sm"
                    className="flex-1"
                    onClick={() => navigate(`/projects/${project.id}`)}
                  >
                    Open
                  </Button>
                  <Dropdown
                    trigger={<Button variant="ghost" size="sm" className="p-2"><MoreVertical className="w-4 h-4" /></Button>}
                    items={[
                      { label: 'Dashboard', icon: <Folder className="w-4 h-4" />, onClick: () => navigate(`/projects/${project.id}`) },
                      { label: 'Gantt Chart', icon: <Clock className="w-4 h-4" />, onClick: () => navigate(`/projects/${project.id}/gantt`) },
                      { label: 'WBS', icon: <Folder className="w-4 h-4" />, onClick: () => navigate(`/projects/${project.id}/wbs`) },
                      { label: 'Resources', icon: <Folder className="w-4 h-4" />, onClick: () => navigate(`/projects/${project.id}/resources`) },
                      { divider: true },
                      { label: 'Duplicate', icon: <Plus className="w-4 h-4" />, onClick: () => {} },
                      { label: 'Export', icon: <Folder className="w-4 h-4" />, onClick: () => {} },
                      { divider: true },
                      { label: 'Delete', icon: <XCircle className="w-4 h-4" />, onClick: () => handleDelete(project.id), danger: true },
                    ]}
                    align="right"
                  />
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Create Project Modal */}
      <Modal
        isOpen={showCreateModal}
        onClose={() => setShowCreateModal(false)}
        title="Create New Project"
        size="lg"
      >
        <form onSubmit={handleCreateSubmit} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="Project Code *"
              value={formData.code}
              onChange={(e) => setFormData({ ...formData, code: e.target.value.toUpperCase() })}
              placeholder="PRJ-001"
              error={formErrors.code}
              maxLength={20}
            />
            <Input
              label="Project Name *"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              placeholder="My Construction Project"
              error={formErrors.name}
            />
          </div>
          <Textarea
            label="Description"
            value={formData.description}
            onChange={(e) => setFormData({ ...formData, description: e.target.value })}
            placeholder="Project description..."
            rows={3}
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="Start Date *"
              type="date"
              value={formData.startDate}
              onChange={(e) => setFormData({ ...formData, startDate: e.target.value })}
              error={formErrors.startDate}
            />
            <Input
              label="Finish Date *"
              type="date"
              value={formData.finishDate}
              onChange={(e) => setFormData({ ...formData, finishDate: e.target.value })}
              error={formErrors.finishDate}
            />
          </div>
          <Select
            label="Currency"
            value={formData.currency}
            onChange={(value) => setFormData({ ...formData, currency: value })}
            options={[
              { value: 'USD', label: 'USD - US Dollar' },
              { value: 'EUR', label: 'EUR - Euro' },
              { value: 'GBP', label: 'GBP - British Pound' },
              { value: 'SAR', label: 'SAR - Saudi Riyal' },
              { value: 'AED', label: 'AED - UAE Dirham' },
            ]}
          />
          {formErrors.submit && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm">
              {formErrors.submit}
            </div>
          )}
          <div className="flex justify-end gap-3 pt-4">
            <Button type="button" variant="secondary" onClick={() => setShowCreateModal(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={isLoading}>
              Create Project
            </Button>
          </div>
        </form>
      </Modal>

      {/* Delete Confirmation Modal */}
      {deletingProject && (
        <ConfirmDialog
          isOpen={true}
          onClose={() => setDeletingProject(null)}
          onConfirm={() => handleDelete(deletingProject!)}
          title="Delete Project"
          message="Are you sure you want to delete this project? This action cannot be undone."
          confirmText="Delete"
          variant="danger"
          size="sm"
        />
      )}
    </div>
  );
}