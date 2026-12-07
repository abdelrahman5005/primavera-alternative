/**
 * Application Constants
 */

// ============================================
// Default Values
// ============================================
export const DEFAULTS = {
  // Project
  PROJECT_CODE_PREFIX: 'PRJ',
  PROJECT_DEFAULT_CURRENCY: 'USD',
  PROJECT_DEFAULT_HOURS_PER_DAY: 8,
  PROJECT_DEFAULT_HOURS_PER_WEEK: 40,
  PROJECT_DEFAULT_HOURS_PER_MONTH: 173.33,

  // Activity
  ACTIVITY_DEFAULT_DURATION_HOURS: 8,
  ACTIVITY_DEFAULT_PERCENT_COMPLETE: 0,
  ACTIVITY_DEFAULT_CONSTRAINT: 'ASAP' as const,
  ACTIVITY_MIN_DURATION: 0,
  ACTIVITY_MAX_DURATION: 87600, // 10 years in hours

  // Dependency
  DEPENDENCY_DEFAULT_TYPE: 'FS' as const,
  DEPENDENCY_DEFAULT_LAG: 0,
  DEPENDENCY_MAX_LAG: 8760, // 1 year

  // Calendar
  CALENDAR_DEFAULT_WORK_WEEK: [
    { dayOfWeek: 1, workingHours: [{ start: '08:00', end: '12:00' }, { start: '13:00', end: '17:00' }], isNonWorking: false }, // Monday
    { dayOfWeek: 2, workingHours: [{ start: '08:00', end: '12:00' }, { start: '13:00', end: '17:00' }], isNonWorking: false }, // Tuesday
    { dayOfWeek: 3, workingHours: [{ start: '08:00', end: '12:00' }, { start: '13:00', end: '17:00' }], isNonWorking: false }, // Wednesday
    { dayOfWeek: 4, workingHours: [{ start: '08:00', end: '12:00' }, { start: '13:00', end: '17:00' }], isNonWorking: false }, // Thursday
    { dayOfWeek: 5, workingHours: [{ start: '08:00', end: '12:00' }, { start: '13:00', end: '17:00' }], isNonWorking: false }, // Friday
    { dayOfWeek: 6, workingHours: [], isNonWorking: true }, // Saturday
    { dayOfWeek: 0, workingHours: [], isNonWorking: true }, // Sunday
  ] as const,

  // Gantt Chart
  GANTT_DEFAULT_TIMESCALE: 'DAY' as const,
  GANTT_MIN_COLUMN_WIDTH: 40,
  GANTT_MAX_COLUMN_WIDTH: 400,
  GANTT_DEFAULT_COLUMN_WIDTH: 120,
  GANTT_DEFAULT_ROW_HEIGHT: 32,
  GANTT_HEADER_HEIGHT: 48,
  GANTT_SIDEBAR_WIDTH: 400,
  GANTT_MIN_SIDEBAR_WIDTH: 300,
  GANTT_MAX_SIDEBAR_WIDTH: 800,

  // Resource
  RESOURCE_DEFAULT_MAX_UNITS: 1,
  RESOURCE_DEFAULT_RATE: 0,

  // Scheduling
  SCHEDULE_MAX_ITERATIONS: 1000,
  SCHEDULE_TOLERANCE_HOURS: 0.001,

  // UI
  UI_DEBOUNCE_MS: 150,
  UI_ANIMATION_DURATION: 200,
  UI_TOOLTIP_DELAY: 500,
} as const;

// ============================================
// Validation Limits
// ============================================
export const LIMITS = {
  PROJECT_CODE_MAX_LENGTH: 20,
  PROJECT_NAME_MAX_LENGTH: 200,
  ACTIVITY_CODE_MAX_LENGTH: 50,
  ACTIVITY_NAME_MAX_LENGTH: 500,
  ACTIVITY_DESCRIPTION_MAX_LENGTH: 4000,
  WBS_CODE_MAX_LENGTH: 50,
  WBS_NAME_MAX_LENGTH: 200,
  CALENDAR_NAME_MAX_LENGTH: 100,
  RESOURCE_CODE_MAX_LENGTH: 20,
  RESOURCE_NAME_MAX_LENGTH: 200,
  ROLE_CODE_MAX_LENGTH: 20,
  ROLE_NAME_MAX_LENGTH: 100,
  BASELINE_CODE_MAX_LENGTH: 20,
  BASELINE_NAME_MAX_LENGTH: 100,
  DEPENDENCY_LAG_MAX_HOURS: 87600,
  DEPENDENCY_LAG_MIN_HOURS: -87600,
  PERCENT_COMPLETE_MIN: 0,
  PERCENT_COMPLETE_MAX: 100,
  DURATION_MIN_HOURS: 0,
  DURATION_MAX_HOURS: 876000, // 100 years
  UNITS_MIN: 0,
  UNITS_MAX: 1000000,
  COST_MIN: -999999999,
  COST_MAX: 999999999,
} as const;

// ============================================
// API Constants
// ============================================
export const API = {
  VERSION: 'v1',
  PREFIX: '/api',
  DEFAULT_PAGE_SIZE: 50,
  MAX_PAGE_SIZE: 500,
  REQUEST_TIMEOUT_MS: 30000,
  WEBSOCKET_PING_INTERVAL_MS: 30000,
} as const;

// ============================================
// Database Constants
// ============================================
export const DB = {
  SCHEMA: 'primavera',
  MIGRATIONS_TABLE: '_migrations',
  SOFT_DELETE_COLUMN: 'deleted_at',
  CREATED_AT_COLUMN: 'created_at',
  UPDATED_AT_COLUMN: 'updated_at',
  VERSION_COLUMN: 'version',
} as const;

// ============================================
// File Import/Export
// ============================================
export const IMPORT_EXPORT = {
  SUPPORTED_FORMATS: ['xer', 'xml', 'mpp', 'csv', 'json'] as const,
  MAX_FILE_SIZE_MB: 100,
  XER_ENCODING: 'utf-8',
  XML_NAMESPACE: 'http://www.primavera.com/schemas/primavera/P6/V15.1',
} as const;

// ============================================
// Keyboard Shortcuts
// ============================================
export const SHORTCUTS = {
  // Global
  NEW_PROJECT: 'Ctrl+N',
  OPEN_PROJECT: 'Ctrl+O',
  SAVE_PROJECT: 'Ctrl+S',
  SAVE_AS: 'Ctrl+Shift+S',
  UNDO: 'Ctrl+Z',
  REDO: 'Ctrl+Y',
  FIND: 'Ctrl+F',
  REPLACE: 'Ctrl+H',
  
  // Scheduling
  SCHEDULE: 'F9',
  SCHEDULE_ALL: 'Ctrl+F9',
  
  // Activities
  NEW_ACTIVITY: 'Insert',
  DELETE_ACTIVITY: 'Delete',
  DUPLICATE_ACTIVITY: 'Ctrl+D',
  INDENT: 'Alt+Right',
  OUTDENT: 'Alt+Left',
  MOVE_UP: 'Alt+Up',
  MOVE_DOWN: 'Alt+Down',
  
  // View
  ZOOM_IN: 'Ctrl+=',
  ZOOM_OUT: 'Ctrl+-',
  ZOOM_RESET: 'Ctrl+0',
  FULL_SCREEN: 'F11',
  TOGGLE_SIDEBAR: 'Ctrl+B',
  TOGGLE_GANTT: 'Ctrl+G',
  
  // Navigation
  NEXT_ACTIVITY: 'Tab',
  PREV_ACTIVITY: 'Shift+Tab',
  GO_TO_START: 'Home',
  GO_TO_END: 'End',
} as const;

// ============================================
// Feature Flags (for gradual rollout)
// ============================================
export const FEATURES = {
  RESOURCE_MANAGEMENT: false,
  COST_MANAGEMENT: false,
  BASELINE_MANAGEMENT: false,
  RISK_MANAGEMENT: false,
  MULTI_USER: false,
  COLLABORATION: false,
  MOBILE_APP: false,
  PLUGINS: false,
} as const;

// ============================================
// Error Codes
// ============================================
export const ERROR_CODES = {
  // Validation
  VALIDATION_ERROR: 'VALIDATION_ERROR',
  INVALID_PROJECT_CODE: 'INVALID_PROJECT_CODE',
  INVALID_ACTIVITY_CODE: 'INVALID_ACTIVITY_CODE',
  DUPLICATE_CODE: 'DUPLICATE_CODE',
  
  // Scheduling
  CIRCULAR_DEPENDENCY: 'CIRCULAR_DEPENDENCY',
  INVALID_DEPENDENCY: 'INVALID_DEPENDENCY',
  SCHEDULING_FAILED: 'SCHEDULING_FAILED',
  NO_CALENDAR: 'NO_CALENDAR',
  
  // Resources
  RESOURCE_OVERALLOCATED: 'RESOURCE_OVERALLOCATED',
  INVALID_ASSIGNMENT: 'INVALID_ASSIGNMENT',
  
  // Baselines
  BASELINE_NOT_FOUND: 'BASELINE_NOT_FOUND',
  BASELINE_EXISTS: 'BASELINE_EXISTS',
  
  // Permissions
  UNAUTHORIZED: 'UNAUTHORIZED',
  FORBIDDEN: 'FORBIDDEN',
  PROJECT_LOCKED: 'PROJECT_LOCKED',
  
  // System
  NOT_FOUND: 'NOT_FOUND',
  INTERNAL_ERROR: 'INTERNAL_ERROR',
  DATABASE_ERROR: 'DATABASE_ERROR',
  EXPORT_FAILED: 'EXPORT_FAILED',
  IMPORT_FAILED: 'IMPORT_FAILED',
} as const;

// ============================================
// Event Names (for WebSocket/Event Bus)
// ============================================
export const EVENTS = {
  // Project
  PROJECT_CREATED: 'project:created',
  PROJECT_UPDATED: 'project:updated',
  PROJECT_DELETED: 'project:deleted',
  PROJECT_OPENED: 'project:opened',
  PROJECT_CLOSED: 'project:closed',
  
  // Activity
  ACTIVITY_CREATED: 'activity:created',
  ACTIVITY_UPDATED: 'activity:updated',
  ACTIVITY_DELETED: 'activity:deleted',
  ACTIVITY_MOVED: 'activity:moved',
  ACTIVITY_PROGRESS_UPDATED: 'activity:progress_updated',
  
  // Dependency
  DEPENDENCY_CREATED: 'dependency:created',
  DEPENDENCY_UPDATED: 'dependency:updated',
  DEPENDENCY_DELETED: 'dependency:deleted',
  
  // WBS
  WBS_CREATED: 'wbs:created',
  WBS_UPDATED: 'wbs:updated',
  WBS_DELETED: 'wbs:deleted',
  WBS_REORDERED: 'wbs:reordered',
  
  // Scheduling
  SCHEDULE_STARTED: 'schedule:started',
  SCHEDULE_COMPLETED: 'schedule:completed',
  SCHEDULE_FAILED: 'schedule:failed',
  
  // Baseline
  BASELINE_CREATED: 'baseline:created',
  BASELINE_UPDATED: 'baseline:updated',
  BASELINE_DELETED: 'baseline:deleted',
  
  // Resource
  RESOURCE_CREATED: 'resource:created',
  RESOURCE_UPDATED: 'resource:updated',
  RESOURCE_DELETED: 'resource:deleted',
  
  // UI
  VIEW_CHANGED: 'view:changed',
  SELECTION_CHANGED: 'selection:changed',
  FILTER_CHANGED: 'filter:changed',
} as const;

// ============================================
// Local Storage Keys
// ============================================
export const STORAGE_KEYS = {
  RECENT_PROJECTS: 'primavera.recentProjects',
  USER_PREFERENCES: 'primavera.userPreferences',
  GANTT_VIEW_STATE: 'primavera.ganttViewState',
  WINDOW_LAYOUT: 'primavera.windowLayout',
  LAST_OPENED_PROJECT: 'primavera.lastOpenedProject',
} as const;