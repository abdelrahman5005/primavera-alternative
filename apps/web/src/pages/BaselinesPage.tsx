import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Plus, MoreVertical, Save, Eye, EyeOff, Trash2, FileText, RefreshCw, ArrowLeftRight } from 'lucide-react';
import { useProjectStore } from '../store/projectStore';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Input, Textarea } from '../components/ui/Input';
import { Dropdown } from '../components/ui/Dropdown';
import { Modal } from '../components/ui/Modal';
import { LoadingSpinner } from '../components/ui/LoadingSpinner';
import { format } from 'date-fns';
import { clsx } from 'clsx';

export function BaselinesPage() {
  const navigate = useNavigate();
  const { projectId } = useParams<{ projectId: string }>();
  const { currentProject, baselines, activities, fetchProject, isLoading } = useProjectStore();
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [comparingBaseline, setComparingBaseline] = useState<string | null>(null);
  const [comparisonData, setComparisonData] = useState<any[]>([]);
  const [formData, setFormData] = useState({ code: '', name: '', description: '' });

  useEffect(() => {
    if (projectId) fetchProject(projectId);
  }, [projectId, fetchProject]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      // API call would go here
      setShowCreateModal(false);
      setFormData({ code: '', name: '', description: '' });
    } catch (err) {
      console.error('Failed to create baseline', err);
    }
  };

  const handleCompare = async (baselineId: string) => {
    setComparingBaseline(baselineId);
    // Fetch comparison data
    // setComparisonData(await api.get(`/baselines/${baselineId}/compare`));
  };

  const handleSetCurrent = async (baselineId: string) => {
    // API call to set as current baseline
  };

  if (!currentProject) {
    return <LoadingSpinner size="lg" />;
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-surface-900">Baselines</h1>
          <p className="text-surface-600 mt-1">{currentProject.name} • {currentProject.code}</p>
        </div>
        <Button onClick={() => { setFormData({ code: '', name: '', description: '' }); setShowCreateModal(true); }} leftIcon={<Plus className="w-4 h-4" />}>
          Create Baseline
        </Button>
      </div>

      {/* Info Banner */}
      <Card className="bg-blue-50 border-blue-100">
        <div className="flex items-center gap-4 p-4">
          <div className="w-10 h-10 bg-blue-100 rounded-lg flex items-center justify-center">
            <FileText className="w-5 h-5 text-blue-600" />
          </div>
          <div className="flex-1">
            <h3 className="font-medium text-blue-900">What is a Baseline?</h3>
            <p className="text-sm text-blue-700 mt-1">
              A baseline captures the project schedule at a specific point in time. Use baselines to track variance between 
              planned and actual progress. You can compare the current schedule against any baseline to see delays, 
              accelerations, and critical path changes.
            </p>
          </div>
          <Button variant="outline" size="sm" onClick={() => { setFormData({ code: '', name: '', description: '' }); setShowCreateModal(true); }}>
            Create First Baseline
          </Button>
        </div>
      </Card>

      {/* Baselines List */}
      <Card>
        <div className="overflow-x-auto">
          <table className="table">
            <thead>
              <tr>
                <th>Code</th>
                <th>Name</th>
                <th>Description</th>
                <th>Created</th>
                <th>Created By</th>
                <th>Status</th>
                <th>Activities</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {baselines.length === 0 ? (
                <tr>
                  <td colSpan={8} className="text-center py-12 text-surface-500">
                    <FileText className="w-12 h-12 text-surface-300 mx-auto mb-4" />
                    <p>No baselines created yet</p>
                    <p className="text-sm mt-1">Create a baseline to capture the current schedule</p>
                  </td>
                </tr>
              ) : (
                baselines.map(baseline => (
                  <tr key={baseline.id}>
                    <td className="font-mono text-sm">{baseline.code}</td>
                    <td className="font-medium">{baseline.name}</td>
                    <td className="text-surface-600 max-w-xs truncate">{baseline.description || '—'}</td>
                    <td className="text-sm">{format(new Date(baseline.createdAt), 'MMM d, yyyy HH:mm')}</td>
                    <td className="text-sm">{baseline.createdByUser?.name || '—'}</td>
                    <td>
                      <span className={clsx('badge', baseline.isCurrent ? 'badge-primary' : 'badge-neutral')}>
                        {baseline.isCurrent ? 'Current' : 'Archived'}
                      </span>
                    </td>
                    <td className="text-sm text-surface-500">{baseline._count?.activities || 0}</td>
                    <td>
                      <Dropdown
                        trigger={<button className="p-1"><MoreVertical className="w-4 h-4" /></button>}
                        items={[
                          { label: 'Compare with Current', icon: <ArrowLeftRight className="w-4 h-4" />, onClick: () => handleCompare(baseline.id) },
                          { label: baseline.isCurrent ? 'Unset as Current' : 'Set as Current', icon: <Save className="w-4 h-4" />, onClick: () => handleSetCurrent(baseline.id) },
                          { label: 'View Details', icon: <Eye className="w-4 h-4" />, onClick: () => {} },
                          { label: 'Export', icon: <FileText className="w-4 h-4" />, onClick: () => {} },
                          { divider: true },
                          { label: 'Delete', icon: <Trash2 className="w-4 h-4" />, onClick: () => {}, danger: true },
                        ]}
                        align="right"
                      />
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Comparison View */}
      {comparingBaseline && comparisonData.length > 0 && (
        <Card>
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold text-surface-900">Baseline Comparison</h2>
            <Button variant="ghost" size="sm" onClick={() => { setComparingBaseline(null); setComparisonData([]); }}>
              <EyeOff className="w-4 h-4" />
              Close Comparison
            </Button>
          </div>
          <div className="overflow-x-auto">
            <table className="table">
              <thead>
                <tr>
                  <th>Activity</th>
                  <th>Baseline Start</th>
                  <th>Current Start</th>
                  <th>Variance</th>
                  <th>Baseline Finish</th>
                  <th>Current Finish</th>
                  <th>Variance</th>
                  <th>Float Change</th>
                </tr>
              </thead>
              <tbody>
                {comparisonData.map((item: any) => (
                  <tr key={item.activityId} className={item.variance?.earlyStart > 0 ? 'bg-red-50' : item.variance?.earlyStart < 0 ? 'bg-green-50' : ''}>
                    <td className="font-medium">{item.code} - {item.name}</td>
                    <td>{item.baseline.earlyStart ? format(new Date(item.baseline.earlyStart), 'MMM d, yyyy') : '—'}</td>
                    <td>{item.current.earlyStart ? format(new Date(item.current.earlyStart), 'MMM d, yyyy') : '—'}</td>
                    <td className={clsx('font-mono', item.variance?.earlyStart > 0 ? 'text-red-600' : item.variance?.earlyStart < 0 ? 'text-green-600' : '')}>
                      {item.variance?.earlyStart ? `${item.variance.earlyStart > 0 ? '+' : ''}${item.variance.earlyStart.toFixed(1)}d` : '—'}
                    </td>
                    <td>{item.baseline.earlyFinish ? format(new Date(item.baseline.earlyFinish), 'MMM d, yyyy') : '—'}</td>
                    <td>{item.current.earlyFinish ? format(new Date(item.current.earlyFinish), 'MMM d, yyyy') : '—'}</td>
                    <td className={clsx('font-mono', item.variance?.earlyFinish > 0 ? 'text-red-600' : item.variance?.earlyFinish < 0 ? 'text-green-600' : '')}>
                      {item.variance?.earlyFinish ? `${item.variance.earlyFinish > 0 ? '+' : ''}${item.variance.earlyFinish.toFixed(1)}d` : '—'}
                    </td>
                    <td className={clsx('font-mono', item.variance?.totalFloat > 0 ? 'text-red-600' : item.variance?.totalFloat < 0 ? 'text-green-600' : '')}>
                      {item.variance?.totalFloat ? `${item.variance.totalFloat > 0 ? '+' : ''}${item.variance.totalFloat.toFixed(1)}h` : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
      
      {/* Create Baseline Modal */}
      <Modal
        isOpen={showCreateModal}
        onClose={() => { setShowCreateModal(false); setFormData({ code: '', name: '', description: '' }); }}
        title="Create Baseline"
        size="md"
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <Input
            label="Baseline Code *"
            value={formData.code}
            onChange={(e) => setFormData({ ...formData, code: e.target.value.toUpperCase() })}
            placeholder="BL-001"
            maxLength={20}
          />
          <Input
            label="Baseline Name *"
            value={formData.name}
            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
            placeholder="Initial Baseline"
          />
          <Textarea
            label="Description"
            value={formData.description}
            onChange={(e) => setFormData({ ...formData, description: e.target.value })}
            placeholder="Optional description"
            rows={3}
          />
          <div className="flex justify-end gap-3 pt-4">
            <Button type="button" variant="secondary" onClick={() => { setShowCreateModal(false); setFormData({ code: '', name: '', description: '' }); }}>
              Cancel
            </Button>
            <Button type="submit">
              Create Baseline
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}