import { z } from 'zod';
import { ulid } from 'ulid';

/**
 * Core domain types for Project Scheduling (Primavera-like)
 * Following CPM (Critical Path Method) methodology
 */

// ============================================
// Branded Types for Type Safety
// ============================================
type Brand<T, B> = T & { __brand: B };

export type ProjectId = Brand<string, 'ProjectId'>;
export type WBSId = Brand<string, 'WBSId'>;
export type ActivityId = Brand<string, 'ActivityId'>;
export type DependencyId = Brand<string, 'DependencyId'>;
export type CalendarId = Brand<string, 'CalendarId'>;
export type ResourceId = Brand<string, 'ResourceId'>;
export type RoleId = Brand<string, 'RoleId'>;
export type BaselineId = Brand<string, 'BaselineId'>;

export const createId = <T extends string>(prefix: string = ''): T => {
  return `${prefix}${ulid()}` as T;
};

// ============================================
// User Type
// ============================================
export interface User {
  id: string;
  email: string;
  name: string;
  avatarUrl?: string;
  timezone: string;
  locale: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
  lastLoginAt?: Date;
}

// ============================================
// Enums & Constants
// ============================================
export enum DependencyType {
  FS = 'FS', // Finish to Start (default)
  SS = 'SS', // Start to Start
  FF = 'FF', // Finish to Finish
  SF = 'SF', // Start to Finish
}

export enum ActivityType {
  TASK = 'TASK',
  MILESTONE = 'MILESTONE',
  START_MILESTONE = 'START_MILESTONE',
  FINISH_MILESTONE = 'FINISH_MILESTONE',
  WBS_SUMMARY = 'WBS_SUMMARY',
  LEVEL_OF_EFFORT = 'LEVEL_OF_EFFORT',
}

export enum ActivityStatus {
  NOT_STARTED = 'NOT_STARTED',
  IN_PROGRESS = 'IN_PROGRESS',
  COMPLETED = 'COMPLETED',
  SUSPENDED = 'SUSPENDED',
}

export enum ConstraintType {
  ASAP = 'ASAP',           // As Soon As Possible
  ALAP = 'ALAP',           // As Late As Possible
  MUST_START_ON = 'MUST_START_ON',
  MUST_FINISH_ON = 'MUST_FINISH_ON',
  START_ON_OR_AFTER = 'START_ON_OR_AFTER',
  START_ON_OR_BEFORE = 'START_ON_OR_BEFORE',
  FINISH_ON_OR_AFTER = 'FINISH_ON_OR_AFTER',
  FINISH_ON_OR_BEFORE = 'FINISH_ON_OR_BEFORE',
}

export enum ResourceType {
  LABOR = 'LABOR',
  EQUIPMENT = 'EQUIPMENT',
  MATERIAL = 'MATERIAL',
  NONLABOR = 'NONLABOR',
}

export enum DurationType {
  FIXED_DURATION_UNITS = 'FIXED_DURATION_UNITS',     // Fixed Duration & Units
  FIXED_DURATION_UNITS_TIME = 'FIXED_DURATION_UNITS_TIME', // Fixed Duration & Units/Time
  FIXED_UNITS = 'FIXED_UNITS',                         // Fixed Units
  FIXED_UNITS_TIME = 'FIXED_UNITS_TIME',               // Fixed Units/Time
}

export enum TimescaleUnit {
  HOUR = 'HOUR',
  DAY = 'DAY',
  WEEK = 'WEEK',
  MONTH = 'MONTH',
  QUARTER = 'QUARTER',
  YEAR = 'YEAR',
}

// ============================================
// Calendar & Time Types
// ============================================
export interface WorkWeekDay {
  dayOfWeek: 0 | 1 | 2 | 3 | 4 | 5 | 6; // 0 = Sunday
  workingHours: WorkingHour[];
  isNonWorking: boolean;
}

export interface WorkingHour {
  start: string; // HH:mm format
  end: string;
}

export interface CalendarException {
  id: string;
  name: string;
  startDate: Date;
  endDate: Date;
  workingHours: WorkingHour[] | null; // null = non-working
  recurring: boolean;
}

export interface Calendar {
  id: CalendarId;
  projectId: ProjectId;
  name: string;
  description?: string;
  workWeek: WorkWeekDay[];
  exceptions: CalendarException[];
  isDefault: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface ProjectCalendar {
  projectId: ProjectId;
  calendars: Calendar[];
  defaultCalendarId: CalendarId;
}

// ============================================
// Project & WBS Types
// ============================================
export interface Project {
  id: ProjectId;
  code: string;           // Short code (e.g., "PRJ-001")
  name: string;
  description?: string;
  startDate: Date;        // Project planned start
  finishDate: Date;       // Project planned finish
  actualStartDate?: Date;
  actualFinishDate?: Date;
  dataDate: Date;         // Current data date for scheduling
  defaultCalendarId: CalendarId;
  currency: string;       // ISO 4217
  status: 'PLANNING' | 'ACTIVE' | 'ON_HOLD' | 'COMPLETED' | 'CANCELLED';
  createdAt: Date;
  updatedAt: Date;
  createdBy: string;
  updatedBy: string;
  _count?: {
    activities: number;
    wbsNodes: number;
    members: number;
    resources: number;
    baselines: number;
  };
}

export interface WBSNode {
  id: WBSId;
  projectId: ProjectId;
  parentId: WBSId | null;
  code: string;           // Hierarchical code (e.g., "1.2.3")
  name: string;
  description?: string;
  level: number;          // 1 = top level
  sortOrder: number;
  isSummary: boolean;     // True if has children
  earnedValueMethod?: 'PERCENT_COMPLETE' | 'WEIGHTED_STEPS' | 'MILESTONE' | 'UNITS_PERCENT';
  createdAt: Date;
  updatedAt: Date;
  children?: WBSNode[];
  _count?: {
    activities: number;
    children: number;
  };
}

// ============================================
// Activity Types (Core Scheduling Entity)
// ============================================
export interface Activity {
  id: ActivityId;
  projectId: ProjectId;
  wbsId: WBSId;
  code: string;           // Activity ID code (e.g., "A1010")
  name: string;
  description?: string;
  type: ActivityType;
  status: ActivityStatus;

  // Scheduling dates (calculated by CPM)
  earlyStart?: Date;
  earlyFinish?: Date;
  lateStart?: Date;
  lateFinish?: Date;
  actualStart?: Date;
  actualFinish?: Date;
  remainingStart?: Date;
  remainingFinish?: Date;

  // User-entered dates
  plannedStart?: Date;
  plannedFinish?: Date;
  targetStart?: Date;
  targetFinish?: Date;

  // Duration
  originalDuration: number;        // In hours
  remainingDuration: number;       // In hours
  atCompleteDuration: number;      // In hours
  percentComplete: number;         // 0-100

  // Calendar & Constraints
  calendarId: CalendarId;
  constraintType: ConstraintType;
  constraintDate?: Date;

  // Relationships
  predecessors: ActivityDependency[];
  successors: ActivityDependency[];

  // Resources & Costs
  resources: ActivityResource[];
  expenses: ActivityExpense[];

  // Computed fields (from scheduling)
  totalFloat: number;          // In hours
  freeFloat: number;           // In hours
  isCritical: boolean;
  drivingPath?: ActivityId[];  // Path driving this activity

  // Metadata
  sortOrder: number;
  createdAt: Date;
  updatedAt: Date;
  createdBy: string;
  updatedBy: string;
}

export interface ActivityDependency {
  id: DependencyId;
  projectId: ProjectId;
  predecessorId: ActivityId;
  successorId: ActivityId;
  type: DependencyType;
  lag: number;               // In hours (can be negative for lead)
  lagCalendarId?: CalendarId; // Calendar for lag calculation
  isDriving: boolean;        // Computed: is this on critical path
  createdAt: Date;
}

export interface ActivityResource {
  id: string;
  activityId: ActivityId;
  resourceId: ResourceId;
  roleId?: RoleId;
  plannedUnits: number;      // Units per time period
  plannedUnitsPerTime: number;
  actualUnits: number;
  remainingUnits: number;
  atCompleteUnits: number;
  costPerUnit: number;
  plannedCost: number;
  actualCost: number;
  remainingCost: number;
  atCompleteCost: number;
  startDate?: Date;
  finishDate?: Date;
  isPrimary: boolean;
}

export interface ActivityExpense {
  id: string;
  activityId: ActivityId;
  name: string;
  category: string;
  plannedCost: number;
  actualCost: number;
  remainingCost: number;
  atCompleteCost: number;
  accrualType: 'START' | 'FINISH' | 'UNIFORM';
  plannedDate?: Date;
  actualDate?: Date;
}

// ============================================
// Resource Types
// ============================================
export interface Resource {
  id: ResourceId;
  projectId: ProjectId;
  code: string;
  name: string;
  type: ResourceType;
  roleId?: RoleId;
  role?: Role;
  unitOfMeasure: string;     // e.g., "hrs", "days", "tons"
  maxUnitsPerTime: number;   // Availability
  standardRate: number;      // Cost per unit
  overtimeRate?: number;
  calendars: CalendarId[];   // Resource calendars
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface Role {
  id: RoleId;
  projectId: ProjectId;
  code: string;
  name: string;
  standardRate: number;
  overtimeRate?: number;
  color?: string;            // For UI
}

export interface ResourceAssignment {
  id: string;
  resourceId: ResourceId;
  activityId: ActivityId;
  roleId?: RoleId;
  plannedUnits: number;
  actualUnits: number;
  remainingUnits: number;
  startDate: Date;
  finishDate: Date;
  timeDistributedData: TimeDistributedValue[];
}

export interface TimeDistributedValue {
  startDate: Date;
  finishDate: Date;
  value: number;             // Units or cost per period
}

// ============================================
// Baseline Types
// ============================================
export interface Baseline {
  id: BaselineId;
  projectId: ProjectId;
  code: string;
  name: string;
  description?: string;
  isCurrent: boolean;
  createdAt: Date;
  createdBy: string;
  createdByUser?: User;
  _count?: {
    activities: number;
  };
}

export interface BaselineActivityData {
  baselineId: BaselineId;
  activityId: ActivityId;
  earlyStart: Date;
  earlyFinish: Date;
  lateStart: Date;
  lateFinish: Date;
  plannedStart: Date;
  plannedFinish: Date;
  originalDuration: number;
  totalFloat: number;
  isCritical: boolean;
  plannedCost: number;
  plannedUnits: number;
}

// ============================================
// Scheduling Result Types
// ============================================
export interface ScheduleResult {
  projectId: ProjectId;
  dataDate: Date;
  calculatedAt: Date;
  activities: Map<ActivityId, ActivityScheduleData>;
  projectEarlyStart: Date;
  projectEarlyFinish: Date;
  projectLateStart: Date;
  projectLateFinish: Date;
  projectTotalFloat: number;
  criticalPath: ActivityId[];
  warnings: ScheduleWarning[];
  errors: ScheduleError[];
}

export interface ActivityScheduleData {
  activityId: ActivityId;
  earlyStart: Date;
  earlyFinish: Date;
  lateStart: Date;
  lateFinish: Date;
  totalFloat: number;        // Hours
  freeFloat: number;         // Hours
  isCritical: boolean;
  drivingPredecessorId?: ActivityId;
  outOfSequence: boolean;
}

export interface ScheduleWarning {
  code: string;
  message: string;
  activityId?: ActivityId;
  severity: 'INFO' | 'WARNING' | 'ERROR';
}

export interface ScheduleError {
  code: string;
  message: string;
  activityId?: ActivityId;
  dependencyId?: DependencyId;
}

// ============================================
// UI State Types
// ============================================
export interface GanttViewState {
  timescale: TimescaleUnit;
  startDate: Date;
  endDate: Date;
  columnWidth: number;
  rowHeight: number;
  showCriticalPath: boolean;
  showBaseline: boolean;
  baselineId?: BaselineId;
  selectedActivityIds: ActivityId[];
  filter: ActivityFilter;
  sort: ActivitySort;
  groupBy?: 'wbs' | 'calendar' | 'resource' | 'status';
}

export interface ActivityFilter {
  wbsIds?: WBSId[];
  statuses?: ActivityStatus[];
  types?: ActivityType[];
  resources?: ResourceId[];
  dateRange?: { start: Date; end: Date };
  textSearch?: string;
  criticalOnly?: boolean;
  hasConstraints?: boolean;
}

export interface ActivitySort {
  field: 'code' | 'name' | 'earlyStart' | 'earlyFinish' | 'totalFloat' | 'percentComplete';
  direction: 'asc' | 'desc';
}

// ============================================
// Zod Schemas for Validation
// ============================================
export const ProjectSchema = z.object({
  id: z.string().ulid(),
  code: z.string().min(1).max(20),
  name: z.string().min(1).max(200),
  description: z.string().optional(),
  startDate: z.date(),
  finishDate: z.date(),
  actualStartDate: z.date().optional(),
  actualFinishDate: z.date().optional(),
  dataDate: z.date(),
  defaultCalendarId: z.string().ulid(),
  currency: z.string().length(3),
  status: z.enum(['PLANNING', 'ACTIVE', 'ON_HOLD', 'COMPLETED', 'CANCELLED']),
  createdAt: z.date(),
  updatedAt: z.date(),
  createdBy: z.string(),
  updatedBy: z.string(),
});

export const ActivitySchema = z.object({
  id: z.string().ulid(),
  projectId: z.string().ulid(),
  wbsId: z.string().ulid(),
  code: z.string().min(1).max(50),
  name: z.string().min(1).max(500),
  description: z.string().optional(),
  type: z.nativeEnum(ActivityType),
  status: z.nativeEnum(ActivityStatus),
  originalDuration: z.number().nonnegative(),
  remainingDuration: z.number().nonnegative(),
  atCompleteDuration: z.number().nonnegative(),
  percentComplete: z.number().min(0).max(100),
  calendarId: z.string().ulid(),
  constraintType: z.nativeEnum(ConstraintType),
  constraintDate: z.date().optional(),
  totalFloat: z.number(),
  freeFloat: z.number(),
  isCritical: z.boolean(),
  sortOrder: z.number(),
  createdAt: z.date(),
  updatedAt: z.date(),
  createdBy: z.string(),
  updatedBy: z.string(),
});

export const DependencySchema = z.object({
  id: z.string().ulid(),
  projectId: z.string().ulid(),
  predecessorId: z.string().ulid(),
  successorId: z.string().ulid(),
  type: z.nativeEnum(DependencyType),
  lag: z.number(),
  lagCalendarId: z.string().ulid().optional(),
  isDriving: z.boolean(),
  createdAt: z.date(),
});

export type ProjectInput = z.infer<typeof ProjectSchema>;
export type ActivityInput = z.infer<typeof ActivitySchema>;
export type DependencyInput = z.infer<typeof DependencySchema>;