import { useEffect } from 'react';
import { Link, useParams, useNavigate } from 'react-router-dom';
import { Calendar, Clock, CheckCircle, AlertTriangle, TrendingUp, FolderGit2, Users, BarChart2, Play, RefreshCw } from 'lucide-react';
import { useProjectStore } from '../store/projectStore';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { LoadingSpinner } from '../components/ui/LoadingSpinner';
import { format } from 'date-fns';
import { clsx } from 'clsx';

const statCards = [
  { name: 'Total Activities', icon: FolderGit2, color: 'bg-blue-100 text-blue-600', iconColor: 'text-blue-600' },
  { name: 'Completed', icon: CheckCircle, color: 'bg-green-100 text-green-600', iconColor: 'text-green-600' },
  { name: 'In Progress', icon: Clock, color: 'bg-yellow-100 text-yellow-600', iconColor: 'text-yellow-600' },
  { name: 'Critical Path', icon: AlertTriangle, color: 'bg-red-100 text-red-600', iconColor: 'text-red-600' },
];

export function ProjectDashboardPage() {
  const navigate = useNavigate();
  const { projectId } = useParams<{ projectId: string }>();
  const { currentProject, activities, fetchProject, scheduleProject, isLoading } = useProjectStore();

  useEffect(() => {
    if (projectId) fetchProject(projectId);
  }, [projectId, fetchProject]);

  if (isLoading && !currentProject) {
    return <LoadingSpinner size="lg" />;
  }

  if (!currentProject) {
    return (
      <div className="text-center py-12">
        <FolderGit2 className="w-12 h-12 text-surface-300 mx-auto mb-4" />
        <h2 className="text-xl font-semibold text-surface-900 mb-2">Project not found</h2>
        <Link to="/projects" className="text-primary-600 hover:text-primary-700">Back to projects</Link>
      </div>
    );
  }

  const stats = {
    total: activities.length,
    completed: activities.filter(a => a.status === 'COMPLETED').length,
    inProgress: activities.filter(a => a.status === 'IN_PROGRESS').length,
    critical: activities.filter(a => a.isCritical).length,
  };

  const upcomingActivities = activities
    .filter(a => a.earlyStart && new Date(a.earlyStart) >= new Date() && a.status !== 'COMPLETED')
    .sort((a, b) => new Date(a.earlyStart!).getTime() - new Date(b.earlyStart!).getTime())
    .slice(0, 5);

  const criticalActivities = activities
    .filter(a => a.isCritical)
    .slice(0, 5);

  return (
    <div className="space-y-6">
      {/* Project Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <Link to="/projects" className="text-sm text-surface-500 hover:text-surface-700 mb-2 inline-block">
            ← All Projects
          </Link>
          <h1 className="text-2xl font-bold text-surface-900">{currentProject.name}</h1>
          <p className="text-surface-600 mt-1">{currentProject.code} • {currentProject.status}</p>
        </div>
        <div className="flex gap-2">
          <Button variant="secondary" leftIcon={<RefreshCw className="w-4 h-4" />} onClick={() => scheduleProject(currentProject.id)}>
            Schedule
          </Button>
          <Button leftIcon={<Play className="w-4 h-4" />} onClick={() => navigate(`/projects/${currentProject.id}/gantt`)}>
            Open Gantt
          </Button>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {statCards.map((card, index) => {
          const Icon = card.icon;
          const value = index === 0 ? stats.total : index === 1 ? stats.completed : index === 2 ? stats.inProgress : stats.critical;
          return (
            <Card key={card.name} className="hover:shadow-md transition-shadow">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-surface-500">{card.name}</p>
                  <p className="text-3xl font-bold text-surface-900 mt-1">{value}</p>
                </div>
                <div className={clsx('w-12 h-12 rounded-xl flex items-center justify-center', card.color)}>
                  <Icon className={clsx('w-6 h-6', card.iconColor)} />
                </div>
              </div>
            </Card>
          );
        })}
      </div>

      {/* Main Content Grid */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Upcoming Activities */}
        <Card>
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold text-surface-900">Upcoming Activities</h2>
            <Link to={`/projects/${currentProject.id}/gantt`} className="text-sm text-primary-600 hover:text-primary-700">
              View all →
            </Link>
          </div>
          {upcomingActivities.length === 0 ? (
            <div className="text-center py-8 text-surface-500">
              <Calendar className="w-8 h-8 mx-auto mb-2 opacity-50" />
              <p>No upcoming activities</p>
            </div>
          ) : (
            <div className="space-y-3">
              {upcomingActivities.map((activity) => (
                <div key={activity.id} className="flex items-center justify-between p-3 rounded-lg hover:bg-surface-50 transition-colors">
                  <div className="flex items-center gap-3">
                    <div className={clsx('w-2 h-2 rounded-full', activity.isCritical ? 'bg-red-500' : 'bg-primary-500')} />
                    <div>
                      <p className="font-medium text-surface-900 truncate max-w-[300px]">{activity.name}</p>
                      <p className="text-sm text-surface-500">{activity.code}</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-medium text-surface-900">
                      {activity.earlyStart ? format(new Date(activity.earlyStart), 'MMM d, yyyy') : 'Not scheduled'}
                    </p>
                    <p className="text-xs text-surface-500">{activity.percentComplete}% complete</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>

        {/* Critical Path */}
        <Card>
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold text-surface-900">Critical Path Activities</h2>
            <Link to={`/projects/${currentProject.id}/gantt`} className="text-sm text-primary-600 hover:text-primary-700">
              View all →
            </Link>
          </div>
          {criticalActivities.length === 0 ? (
            <div className="text-center py-8 text-surface-500">
              <AlertTriangle className="w-8 h-8 mx-auto mb-2 opacity-50" />
              <p>No critical path activities</p>
              <p className="text-sm mt-1">Run scheduling to calculate critical path</p>
            </div>
          ) : (
            <div className="space-y-3">
              {criticalActivities.map((activity) => (
                <div key={activity.id} className="flex items-center justify-between p-3 rounded-lg bg-red-50 border border-red-100">
                  <div className="flex items-center gap-3">
                    <div className="w-2 h-2 rounded-full bg-red-500" />
                    <div>
                      <p className="font-medium text-surface-900 truncate max-w-[300px]">{activity.name}</p>
                      <p className="text-sm text-surface-500">{activity.code}</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <span className="badge badge-danger">Critical</span>
                    <p className="text-xs text-surface-500 mt-1">Float: {activity.totalFloat?.toFixed(1) || 0}h</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      {/* Quick Actions */}
      <div className="grid gap-4 sm:grid-cols-3">
        <Card className="p-6 hover:shadow-md transition-shadow cursor-pointer" onClick={() => navigate(`/projects/${currentProject.id}/gantt`)}>
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 bg-primary-100 rounded-xl flex items-center justify-center">
              <Calendar className="w-6 h-6 text-primary-600" />
            </div>
            <div>
              <h3 className="font-semibold text-surface-900">Gantt Chart</h3>
              <p className="text-sm text-surface-500">View and edit schedule visually</p>
            </div>
          </div>
        </Card>
        <Card className="p-6 hover:shadow-md transition-shadow cursor-pointer" onClick={() => navigate(`/projects/${currentProject.id}/wbs`)}>
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 bg-green-100 rounded-xl flex items-center justify-center">
              <FolderGit2 className="w-6 h-6 text-green-600" />
            </div>
            <div>
              <h3 className="font-semibold text-surface-900">Work Breakdown Structure</h3>
              <p className="text-sm text-surface-500">Organize project hierarchy</p>
            </div>
          </div>
        </Card>
        <Card className="p-6 hover:shadow-md transition-shadow cursor-pointer" onClick={() => navigate(`/projects/${currentProject.id}/resources`)}>
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 bg-purple-100 rounded-xl flex items-center justify-center">
              <Users className="w-6 h-6 text-purple-600" />
            </div>
            <div>
              <h3 className="font-semibold text-surface-900">Resources</h3>
              <p className="text-sm text-surface-500">Manage labor, equipment & materials</p>
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
}