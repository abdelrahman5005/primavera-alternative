import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { Plus, Users, Truck, Package, MoreVertical, Edit2, Trash2, DollarSign } from 'lucide-react';
import { useProjectStore } from '../store/projectStore';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Input, Select } from '../components/ui/Input';
import { Dropdown } from '../components/ui/Dropdown';
import { Modal } from '../components/ui/Modal';
import { LoadingSpinner } from '../components/ui/LoadingSpinner';
import { format } from 'date-fns';
import { clsx } from 'clsx';

const resourceTypeIcons = {
  LABOR: Users,
  EQUIPMENT: Truck,
  MATERIAL: Package,
  NONLABOR: DollarSign,
};

export function ResourcesPage() {
  const { projectId } = useParams<{ projectId: string }>();
  const { currentProject, resources, roles, fetchProject, isLoading } = useProjectStore();
  const [activeTab, setActiveTab] = useState<'resources' | 'roles' | 'assignments'>('resources');
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [editingResource, setEditingResource] = useState<any>(null);
  const [formData, setFormData] = useState({
    code: '',
    name: '',
    type: 'LABOR',
    roleId: '',
    unitOfMeasure: 'hrs',
    maxUnitsPerTime: 1,
    standardRate: 0,
    overtimeRate: 0,
    calendars: [],
  });

  useEffect(() => {
    if (projectId) fetchProject(projectId);
  }, [projectId, fetchProject]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      // API call would go here
      setShowCreateModal(false);
      setEditingResource(null);
      resetForm();
    } catch (err) {
      console.error('Failed to save resource', err);
    }
  };

  const resetForm = () => {
    setFormData({
      code: '',
      name: '',
      type: 'LABOR',
      roleId: '',
      unitOfMeasure: 'hrs',
      maxUnitsPerTime: 1,
      standardRate: 0,
      overtimeRate: 0,
      calendars: [],
    });
  };

  if (!currentProject) {
    return <LoadingSpinner size="lg" />;
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-surface-900">Resources</h1>
          <p className="text-surface-600 mt-1">{currentProject.name} • {currentProject.code}</p>
        </div>
        <Button onClick={() => { resetForm(); setShowCreateModal(true); }} leftIcon={<Plus className="w-4 h-4" />}>
          Add Resource
        </Button>
      </div>

      {/* Tabs */}
      <div className="tabs border-b border-surface-200">
        {(['resources', 'roles', 'assignments'] as const).map(tab => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={clsx('tab', activeTab === tab && 'active')}
          >
            {tab.charAt(0).toUpperCase() + tab.slice(1)}
          </button>
        ))}
      </div>

      {/* Content */}
      <div className="space-y-4">
        {activeTab === 'resources' && (
          <>
            {resources.length === 0 ? (
              <Card className="text-center py-12">
                <Users className="w-12 h-12 text-surface-300 mx-auto mb-4" />
                <h3 className="text-lg font-medium text-surface-900 mb-2">No resources defined</h3>
                <p className="text-surface-600 mb-4">Add labor, equipment, and materials to your project</p>
                <Button onClick={() => { resetForm(); setShowCreateModal(true); }} leftIcon={<Plus className="w-4 h-4" />}>
                  Add Resource
                </Button>
              </Card>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {resources.map(resource => {
                  const Icon = resourceTypeIcons[resource.type as keyof typeof resourceTypeIcons] || Users;
                  return (
                    <Card key={resource.id} className="hover:shadow-md transition-shadow">
                      <div className="flex items-start justify-between mb-4">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 bg-primary-100 rounded-lg flex items-center justify-center">
                            <Icon className="w-5 h-5 text-primary-600" />
                          </div>
                          <div>
                            <h3 className="font-semibold text-surface-900">{resource.name}</h3>
                            <p className="text-sm text-surface-500">{resource.code}</p>
                          </div>
                        </div>
                        <span className={clsx('badge', resource.isActive ? 'badge-success' : 'badge-neutral')}>
                          {resource.isActive ? 'Active' : 'Inactive'}
                        </span>
                      </div>

                      <div className="space-y-2 text-sm mb-4">
                        <div className="flex justify-between">
                          <span className="text-surface-500">Type</span>
                          <span className="font-medium">{resource.type}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-surface-500">Rate</span>
                          <span className="font-medium">${resource.standardRate}/{resource.unitOfMeasure}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-surface-500">Max Units</span>
                          <span className="font-medium">{resource.maxUnitsPerTime}/{resource.unitOfMeasure}</span>
                        </div>
                        {resource.role && (
                          <div className="flex justify-between">
                            <span className="text-surface-500">Role</span>
                            <span className="font-medium">{resource.role.name}</span>
                          </div>
                        )}
                      </div>

                      <Dropdown
                        trigger={<Button variant="ghost" size="sm" className="w-full"><MoreVertical className="w-4 h-4" /></Button>}
                        items={[
                          { label: 'Edit', icon: <Edit2 className="w-4 h-4" />, onClick: () => { setEditingResource(resource); setFormData({ code: resource.code, name: resource.name, type: resource.type, roleId: resource.roleId || '', unitOfMeasure: resource.unitOfMeasure, maxUnitsPerTime: resource.maxUnitsPerTime, standardRate: resource.standardRate, overtimeRate: resource.overtimeRate || 0, calendars: resource.calendars || [] }); setShowCreateModal(true); } },
                          { label: 'View Assignments', icon: <Users className="w-4 h-4" />, onClick: () => {} },
                          { divider: true },
                          { label: resource.isActive ? 'Deactivate' : 'Activate', icon: <Trash2 className="w-4 h-4" />, onClick: () => {} },
                        ]}
                        align="right"
                      />
                    </Card>
                  );
                })}
              </div>
            )}
          </>
        )}

        {activeTab === 'roles' && (
          <div>
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-lg font-semibold text-surface-900">Roles</h2>
              <Button variant="outline" size="sm" leftIcon={<Plus className="w-4 h-4" />}>Add Role</Button>
            </div>
            {roles.length === 0 ? (
              <Card className="text-center py-8">
                <p className="text-surface-600">No roles defined</p>
              </Card>
            ) : (
              <div className="overflow-x-auto">
                <table className="table">
                  <thead>
                    <tr>
                      <th>Code</th>
                      <th>Name</th>
                      <th>Standard Rate</th>
                      <th>Overtime Rate</th>
                      <th>Color</th>
                      <th></th>
                    </tr>
                  </thead>
                  <tbody>
                    {roles.map(role => (
                      <tr key={role.id}>
                        <td className="font-mono text-sm">{role.code}</td>
                        <td className="font-medium">{role.name}</td>
                        <td>${role.standardRate}/hr</td>
                        <td>${role.overtimeRate || 0}/hr</td>
                        <td>
                          {role.color && <div className="w-6 h-6 rounded" style={{ backgroundColor: role.color }} />}
                        </td>
                        <td>
                          <Dropdown
                            trigger={<button className="p-1"><MoreVertical className="w-4 h-4" /></button>}
                            items={[
                              { label: 'Edit', icon: <Edit2 className="w-4 h-4" />, onClick: () => {} },
                              { label: 'Delete', icon: <Trash2 className="w-4 h-4" />, onClick: () => {}, danger: true },
                            ]}
                            align="right"
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {activeTab === 'assignments' && (
          <Card>
            <div className="p-4 text-center text-surface-600">
              <Users className="w-12 h-12 text-surface-300 mx-auto mb-4" />
              <h3 className="text-lg font-medium text-surface-900 mb-2">Resource Assignments</h3>
              <p className="text-surface-600 mb-4">View and manage resource assignments across activities</p>
              <Button variant="outline">Coming Soon</Button>
            </div>
          </Card>
        )}
      </div>

      {/* Create/Edit Modal */}
      <Modal
        isOpen={showCreateModal}
        onClose={() => { setShowCreateModal(false); setEditingResource(null); resetForm(); }}
        title={editingResource ? 'Edit Resource' : 'Add Resource'}
        size="lg"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="Resource Code *"
              value={formData.code}
              onChange={(e) => setFormData({ ...formData, code: e.target.value.toUpperCase() })}
              placeholder="RES-001"
              disabled={!!editingResource}
            />
            <Select
              label="Type *"
              value={formData.type}
              onChange={(value) => setFormData({ ...formData, type: value })}
              options={[
                { value: 'LABOR', label: 'Labor' },
                { value: 'EQUIPMENT', label: 'Equipment' },
                { value: 'MATERIAL', label: 'Material' },
                { value: 'NONLABOR', label: 'Non-Labor' },
              ]}
            />
          </div>
          <Input
            label="Name *"
            value={formData.name}
            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
            placeholder="Resource name"
          />
          <div className="grid gap-4 sm:grid-cols-3">
            <Select
              label="Role"
              value={formData.roleId}
              onChange={(value) => setFormData({ ...formData, roleId: value })}
              options={[{ value: '', label: 'None' }, ...roles.map(r => ({ value: r.id, label: r.name }))]}
            />
            <Input
              label="Unit of Measure"
              value={formData.unitOfMeasure}
              onChange={(e) => setFormData({ ...formData, unitOfMeasure: e.target.value })}
              placeholder="hrs"
            />
            <Input
              label="Max Units/Time"
              type="number"
              value={formData.maxUnitsPerTime}
              onChange={(e) => setFormData({ ...formData, maxUnitsPerTime: parseFloat(e.target.value) })}
              step="0.1"
              min="0"
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="Standard Rate"
              type="number"
              value={formData.standardRate}
              onChange={(e) => setFormData({ ...formData, standardRate: parseFloat(e.target.value) })}
              step="0.01"
              min="0"
              placeholder="0.00"
            />
            <Input
              label="Overtime Rate"
              type="number"
              value={formData.overtimeRate}
              onChange={(e) => setFormData({ ...formData, overtimeRate: parseFloat(e.target.value) })}
              step="0.01"
              min="0"
              placeholder="0.00"
            />
          </div>
          <div className="flex justify-end gap-3 pt-4">
            <Button type="button" variant="secondary" onClick={() => { setShowCreateModal(false); setEditingResource(null); resetForm(); }}>
              Cancel
            </Button>
            <Button type="submit">
              {editingResource ? 'Save Changes' : 'Create Resource'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}