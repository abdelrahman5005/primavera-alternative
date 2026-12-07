import { create } from 'zustand';
import type { Project, Activity, WBSNode, Calendar, Resource, ActivityDependency, Baseline, Role } from '@primavera/shared';
import { useAuthStore } from './authStore';

interface ProjectState {
  // Current project
  currentProject: Project | null;
  currentProjectId: string | null;
  
  // Project data
  projects: Project[];
  wbs: WBSNode[];
  activities: Activity[];
  calendars: Calendar[];
  resources: Resource[];
  roles: Role[];
  dependencies: ActivityDependency[];
  baselines: Baseline[];
  
  // UI State
  selectedActivityIds: string[];
  ganttViewState: {
    timescale: 'HOUR' | 'DAY' | 'WEEK' | 'MONTH' | 'QUARTER' | 'YEAR';
    startDate: Date;
    endDate: Date;
    showCriticalPath: boolean;
    showBaseline: boolean;
    baselineId?: string;
    columnWidth: number;
    rowHeight: number;
  };
  
  // Loading states
  isLoading: boolean;
  error: string | null;

  // Actions
  setCurrentProject: (project: Project | null) => void;
  setProjects: (projects: Project[]) => void;
  addProject: (project: Project) => void;
  updateProject: (project: Project) => void;
  removeProject: (projectId: string) => void;
  
  setWBS: (wbs: WBSNode[]) => void;
  addWBSNode: (node: WBSNode) => void;
  updateWBSNode: (node: WBSNode) => void;
  removeWBSNode: (nodeId: string) => void;
  
  setActivities: (activities: Activity[]) => void;
  addActivity: (activity: Activity) => void;
  updateActivity: (activity: Activity) => void;
  removeActivity: (activityId: string) => void;
  bulkUpdateActivities: (activities: Activity[]) => void;
  
  setCalendars: (calendars: Calendar[]) => void;
  addCalendar: (calendar: Calendar) => void;
  updateCalendar: (calendar: Calendar) => void;
  removeCalendar: (calendarId: string) => void;
  
  setResources: (resources: Resource[]) => void;
  addResource: (resource: Resource) => void;
  updateResource: (resource: Resource) => void;
  removeResource: (resourceId: string) => void;
  
  setRoles: (roles: Role[]) => void;
  addRole: (role: Role) => void;
  updateRole: (role: Role) => void;
  removeRole: (roleId: string) => void;
  
  setDependencies: (dependencies: ActivityDependency[]) => void;
  addDependency: (dependency: ActivityDependency) => void;
  updateDependency: (dependency: ActivityDependency) => void;
  removeDependency: (dependencyId: string) => void;
  
  setBaselines: (baselines: Baseline[]) => void;
  addBaseline: (baseline: Baseline) => void;
  updateBaseline: (baseline: Baseline) => void;
  removeBaseline: (baselineId: string) => void;
  
  setSelectedActivities: (ids: string[]) => void;
  toggleActivitySelection: (id: string) => void;
  clearSelection: () => void;
  
  updateGanttViewState: (state: Partial<ProjectState['ganttViewState']>) => void;
  
  setLoading: (loading: boolean) => void;
  setError: (error: string | null) => void;
  
  clearProjectData: () => void;
  
  // API helpers
  fetchProject: (projectId: string) => Promise<void>;
  fetchProjects: () => Promise<void>;
  createProject: (data: any) => Promise<Project>;
  updateProjectAPI: (projectId: string, data: any) => Promise<Project>;
  deleteProject: (projectId: string) => Promise<void>;
  scheduleProject: (projectId: string) => Promise<void>;
}

const defaultGanttViewState = {
  timescale: 'DAY' as const,
  startDate: new Date(),
  endDate: new Date(Date.now() + 90 * 24 * 60 * 60 * 1000),
  showCriticalPath: true,
  showBaseline: false,
  columnWidth: 120,
  rowHeight: 32,
};

const API_BASE = (import.meta as any).env?.VITE_API_URL || '/api';

const api = async (endpoint: string, options: RequestInit = {}) => {
  const { token } = useAuthStore.getState();
  const res = await fetch(`${API_BASE}${endpoint}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
  });
  
  if (!res.ok) {
    const error = await res.json().catch(() => ({ message: 'Request failed' }));
    throw new Error(error.message || `HTTP ${res.status}`);
  }
  
  return res.json();
};

export const useProjectStore = create<ProjectState>((set, get) => ({
  currentProject: null,
  currentProjectId: null,
  projects: [],
  wbs: [],
  activities: [],
  calendars: [],
  resources: [],
  roles: [],
  dependencies: [],
  baselines: [],
  selectedActivityIds: [],
  ganttViewState: defaultGanttViewState,
  isLoading: false,
  error: null,

  setCurrentProject: (project) => set({ 
    currentProject: project, 
    currentProjectId: project?.id || null 
  }),

  setProjects: (projects) => set({ projects }),

  addProject: (project) => set((state) => ({ 
    projects: [project, ...state.projects] 
  })),

  updateProject: (project) => set((state) => ({
    projects: state.projects.map(p => p.id === project.id ? project : p),
    currentProject: state.currentProject?.id === project.id ? project : state.currentProject,
  })),

  removeProject: (projectId) => set((state) => ({
    projects: state.projects.filter(p => p.id !== projectId),
    currentProject: state.currentProject?.id === projectId ? null : state.currentProject,
  })),

  setWBS: (wbs) => set({ wbs }),
  addWBSNode: (node) => set((state) => ({ wbs: [...state.wbs, node] })),
  updateWBSNode: (node) => set((state) => ({ 
    wbs: state.wbs.map(n => n.id === node.id ? node : n) 
  })),
  removeWBSNode: (nodeId) => set((state) => ({ 
    wbs: state.wbs.filter(n => n.id !== nodeId) 
  })),

  setActivities: (activities) => set({ activities }),
  addActivity: (activity) => set((state) => ({ activities: [...state.activities, activity] })),
  updateActivity: (activity) => set((state) => ({ 
    activities: state.activities.map(a => a.id === activity.id ? activity : a) 
  })),
  removeActivity: (activityId) => set((state) => ({ 
    activities: state.activities.filter(a => a.id !== activityId) 
  })),
  bulkUpdateActivities: (activities) => set((state) => {
    const map = new Map(activities.map(a => [a.id, a]));
    return {
      activities: state.activities.map(a => map.get(a.id) || a)
    };
  }),

  setCalendars: (calendars) => set({ calendars }),
  addCalendar: (calendar) => set((state) => ({ calendars: [...state.calendars, calendar] })),
  updateCalendar: (calendar) => set((state) => ({ 
    calendars: state.calendars.map(c => c.id === calendar.id ? calendar : c) 
  })),
  removeCalendar: (calendarId) => set((state) => ({ 
    calendars: state.calendars.filter(c => c.id !== calendarId) 
  })),

  setResources: (resources) => set({ resources }),
  addResource: (resource) => set((state) => ({ resources: [...state.resources, resource] })),
  updateResource: (resource) => set((state) => ({ 
    resources: state.resources.map(r => r.id === resource.id ? resource : r) 
  })),
  removeResource: (resourceId) => set((state) => ({ 
    resources: state.resources.filter(r => r.id !== resourceId) 
  })),

  setRoles: (roles) => set({ roles }),
  addRole: (role) => set((state) => ({ roles: [...state.roles, role] })),
  updateRole: (role) => set((state) => ({ 
    roles: state.roles.map(r => r.id === role.id ? role : r) 
  })),
  removeRole: (roleId) => set((state) => ({ 
    roles: state.roles.filter(r => r.id !== roleId) 
  })),

  setDependencies: (dependencies) => set({ dependencies }),
  addDependency: (dependency) => set((state) => ({ dependencies: [...state.dependencies, dependency] })),
  updateDependency: (dependency) => set((state) => ({ 
    dependencies: state.dependencies.map(d => d.id === dependency.id ? dependency : d) 
  })),
  removeDependency: (dependencyId) => set((state) => ({ 
    dependencies: state.dependencies.filter(d => d.id !== dependencyId) 
  })),

  setBaselines: (baselines) => set({ baselines }),
  addBaseline: (baseline) => set((state) => ({ baselines: [...state.baselines, baseline] })),
  updateBaseline: (baseline) => set((state) => ({ 
    baselines: state.baselines.map(b => b.id === baseline.id ? baseline : b) 
  })),
  removeBaseline: (baselineId) => set((state) => ({ 
    baselines: state.baselines.filter(b => b.id !== baselineId) 
  })),

  setSelectedActivities: (ids) => set({ selectedActivityIds: ids }),
  toggleActivitySelection: (id) => set((state) => ({
    selectedActivityIds: state.selectedActivityIds.includes(id)
      ? state.selectedActivityIds.filter(i => i !== id)
      : [...state.selectedActivityIds, id]
  })),
  clearSelection: () => set({ selectedActivityIds: [] }),

  updateGanttViewState: (newState) => set((state) => ({
    ganttViewState: { ...state.ganttViewState, ...newState }
  })),

  setLoading: (loading) => set({ isLoading: loading }),
  setError: (error) => set({ error }),

  clearProjectData: () => set({
    currentProject: null,
    currentProjectId: null,
    wbs: [],
    activities: [],
    calendars: [],
    resources: [],
    dependencies: [],
    baselines: [],
    selectedActivityIds: [],
    ganttViewState: defaultGanttViewState,
  }),

  // API methods
  fetchProjects: async () => {
    set({ isLoading: true, error: null });
    try {
      const data = await api('/projects');
      set({ projects: data.projects, isLoading: false });
    } catch (error) {
      set({ error: error instanceof Error ? error.message : 'Failed to fetch projects', isLoading: false });
    }
  },

  fetchProject: async (projectId: string) => {
    set({ isLoading: true, error: null });
    try {
      const [projectRes, wbsRes, activitiesRes, calendarsRes, resourcesRes, depsRes, baselinesRes] = await Promise.all([
        api(`/projects/${projectId}`),
        api(`/wbs/project/${projectId}`),
        api(`/activities/project/${projectId}?limit=500`),
        api(`/calendars/project/${projectId}`),
        api(`/resources/project/${projectId}`),
        api(`/activities/project/${projectId}/dependencies`),
        api(`/baselines/project/${projectId}`),
      ]);

      set({
        currentProject: projectRes.project,
        currentProjectId: projectId,
        wbs: wbsRes.wbs,
        activities: activitiesRes.activities,
        calendars: calendarsRes.calendars,
        resources: resourcesRes.resources,
        dependencies: depsRes.dependencies || [],
        baselines: baselinesRes.baselines,
        isLoading: false,
      });
    } catch (error) {
      set({ error: error instanceof Error ? error.message : 'Failed to fetch project', isLoading: false });
    }
  },

  createProject: async (data) => {
    set({ isLoading: true, error: null });
    try {
      const res = await api('/projects', { method: 'POST', body: JSON.stringify(data) });
      set((state) => ({ projects: [res.project, ...state.projects], isLoading: false }));
      return res.project;
    } catch (error) {
      set({ error: error instanceof Error ? error.message : 'Failed to create project', isLoading: false });
      throw error;
    }
  },

  updateProjectAPI: async (projectId, data) => {
    try {
      const res = await api(`/projects/${projectId}`, { method: 'PATCH', body: JSON.stringify(data) });
      set((state) => ({
        projects: state.projects.map(p => p.id === projectId ? res.project : p),
        currentProject: state.currentProject?.id === projectId ? res.project : state.currentProject,
      }));
      return res.project;
    } catch (error) {
      set({ error: error instanceof Error ? error.message : 'Failed to update project' });
      throw error;
    }
  },

  deleteProject: async (projectId) => {
    try {
      await api(`/projects/${projectId}`, { method: 'DELETE' });
      set((state) => ({
        projects: state.projects.filter(p => p.id !== projectId),
        currentProject: state.currentProject?.id === projectId ? null : state.currentProject,
      }));
    } catch (error) {
      set({ error: error instanceof Error ? error.message : 'Failed to delete project' });
      throw error;
    }
  },

  scheduleProject: async (projectId) => {
    try {
      const res = await api(`/schedule/project/${projectId}`, { method: 'POST' });
      // Update activities with scheduled data
      if (res.activities) {
        set((state) => ({
          activities: state.activities.map(a => {
            const scheduled = res.activities.find((s: any) => s.activityId === a.id);
            return scheduled ? { ...a, ...scheduled } : a;
          }),
        }));
      }
    } catch (error) {
      set({ error: error instanceof Error ? error.message : 'Scheduling failed' });
      throw error;
    }
  },
}));