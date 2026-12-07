import { ulid } from 'ulid';
import { format, parseISO, addHours, addMinutes, differenceInHours, differenceInMinutes, isBefore, isAfter, startOfDay, endOfDay, addDays, setHours, setMinutes } from 'date-fns';
import {
  TimescaleUnit,
  DependencyType,
} from './types';
import type {
  Calendar,
  WorkingHour,
  Activity,
  ConstraintType,
  DurationType,
} from './types';

/**
 * Date & Time Utilities for Scheduling
 */

// ============================================
// ID Generation
// ============================================
export const generateId = (prefix: string = ''): string => {
  return `${prefix}${ulid()}`;
};

// ============================================
// Date Formatting
// ============================================
export const DATE_FORMATS = {
  ISO: "yyyy-MM-dd'T'HH:mm:ss.SSSxxx",
  DATE_ONLY: 'yyyy-MM-dd',
  DATETIME_LOCAL: "yyyy-MM-dd'T'HH:mm",
  DISPLAY_DATE: 'MMM d, yyyy',
  DISPLAY_DATETIME: 'MMM d, yyyy HH:mm',
  TIME_ONLY: 'HH:mm',
  GANTT_HOUR: 'HH:mm',
  GANTT_DAY: 'MMM d',
  GANTT_WEEK: "'Week' w, yyyy",
  GANTT_MONTH: 'MMM yyyy',
} as const;

export const formatDate = (date: Date | string, fmt: string = DATE_FORMATS.DISPLAY_DATETIME): string => {
  const d = typeof date === 'string' ? parseISO(date) : date;
  return format(d, fmt);
};

export const parseDate = (dateStr: string, fmt: string = DATE_FORMATS.ISO): Date => {
  // Simple ISO parsing - in production use a proper parser
  return parseISO(dateStr);
};

// ============================================
// Working Time Calculations
// ============================================

/**
 * Get working hours for a specific day from calendar
 */
export const getWorkingHoursForDate = (calendar: Calendar, date: Date): WorkingHour[] => {
  const dayOfWeek = date.getDay() as 0 | 1 | 2 | 3 | 4 | 5 | 6;
  const workDay = calendar.workWeek.find(w => w.dayOfWeek === dayOfWeek);
  
  if (!workDay || workDay.isNonWorking) {
    return [];
  }

  // Check exceptions
  for (const exception of calendar.exceptions) {
    const excStart = startOfDay(exception.startDate);
    const excEnd = endOfDay(exception.endDate);
    const checkDate = startOfDay(date);
    
    if (checkDate >= excStart && checkDate <= excEnd) {
      return exception.workingHours || [];
    }
  }

  return workDay.workingHours;
};

/**
 * Check if a date/time is working time
 */
export const isWorkingTime = (calendar: Calendar, date: Date): boolean => {
  const hours = getWorkingHoursForDate(calendar, date);
  if (hours.length === 0) return false;

  const timeStr = format(date, 'HH:mm');
  return hours.some(h => timeStr >= h.start && timeStr < h.end);
};

/**
 * Get next working time after a given date
 */
export const getNextWorkingTime = (calendar: Calendar, date: Date): Date => {
  let current = new Date(date);
  
  // If current time is working, return it
  if (isWorkingTime(calendar, current)) {
    return current;
  }

  // Find next working slot
  for (let i = 0; i < 365; i++) { // Max 1 year search
    const hours = getWorkingHoursForDate(calendar, current);
    if (hours.length > 0) {
      // Set to first working hour start
      const [firstHour] = hours;
      const [h, m] = firstHour.start.split(':').map(Number);
      return setMinutes(setHours(current, h), m);
    }
    // Move to next day
    current = addDays(current, 1);
    current = setHours(current, 0);
    current = setMinutes(current, 0);
  }
  
  return date; // Fallback
};

/**
 * Get previous working time before a given date
 */
export const getPreviousWorkingTime = (calendar: Calendar, date: Date): Date => {
  let current = new Date(date);
  
  if (isWorkingTime(calendar, current)) {
    return current;
  }

  for (let i = 0; i < 365; i++) {
    const hours = getWorkingHoursForDate(calendar, current);
    if (hours.length > 0) {
      const [lastHour] = [...hours].reverse();
      const [h, m] = lastHour.end.split(':').map(Number);
      return setMinutes(setHours(current, h), m);
    }
    current = addDays(current, -1);
    current = setHours(current, 23);
    current = setMinutes(current, 59);
  }
  
  return date;
};

/**
 * Add working hours to a date
 */
export const addWorkingHours = (calendar: Calendar, date: Date, hours: number): Date => {
  if (hours <= 0) return date;
  
  let current = getNextWorkingTime(calendar, date);
  let remainingMinutes = hours * 60;
  
  while (remainingMinutes > 0) {
    const dayHours = getWorkingHoursForDate(calendar, current);
    if (dayHours.length === 0) {
      current = addDays(current, 1);
      current = setHours(current, 0);
      current = setMinutes(current, 0);
      continue;
    }

    // Find current position in day's working hours
    const timeStr = format(current, 'HH:mm');
    let startIndex = dayHours.findIndex(h => timeStr < h.end);
    if (startIndex === -1) startIndex = dayHours.length;

    for (let i = startIndex; i < dayHours.length && remainingMinutes > 0; i++) {
      const hour = dayHours[i];
      const hourStart = i === startIndex ? current : parseTimeOnDate(current, hour.start);
      const hourEnd = parseTimeOnDate(current, hour.end);
      const availableMinutes = differenceInMinutes(hourEnd, hourStart);
      
      if (availableMinutes >= remainingMinutes) {
        return addMinutes(hourStart, remainingMinutes);
      }
      
      remainingMinutes -= availableMinutes;
    }

    // Move to next day
    current = addDays(current, 1);
    current = setHours(current, 0);
    current = setMinutes(current, 0);
  }

  return current;
};

/**
 * Subtract working hours from a date
 */
export const subtractWorkingHours = (calendar: Calendar, date: Date, hours: number): Date => {
  if (hours <= 0) return date;
  
  let current = getPreviousWorkingTime(calendar, date);
  let remainingMinutes = hours * 60;
  
  while (remainingMinutes > 0) {
    const dayHours = getWorkingHoursForDate(calendar, current);
    if (dayHours.length === 0) {
      current = addDays(current, -1);
      current = setHours(current, 23);
      current = setMinutes(current, 59);
      continue;
    }

    const timeStr = format(current, 'HH:mm');
    let startIndex = dayHours.findIndex(h => timeStr > h.start);
    if (startIndex === -1) startIndex = dayHours.length - 1;

    for (let i = startIndex; i >= 0 && remainingMinutes > 0; i--) {
      const hour = dayHours[i];
      const hourStart = parseTimeOnDate(current, hour.start);
      const hourEnd = i === startIndex ? current : parseTimeOnDate(current, hour.end);
      const availableMinutes = differenceInMinutes(hourEnd, hourStart);
      
      if (availableMinutes >= remainingMinutes) {
        return addMinutes(hourEnd, -remainingMinutes);
      }
      
      remainingMinutes -= availableMinutes;
    }

    current = addDays(current, -1);
    current = setHours(current, 23);
    current = setMinutes(current, 59);
  }

  return current;
};

/**
 * Calculate working hours between two dates
 */
export const getWorkingHoursBetween = (calendar: Calendar, start: Date, finish: Date): number => {
  if (isAfter(start, finish)) return 0;
  
  let totalMinutes = 0;
  let current = new Date(start);
  const endDate = new Date(finish);
  
  while (isBefore(current, endDate) || current.getTime() === endDate.getTime()) {
    const dayHours = getWorkingHoursForDate(calendar, current);
    
    for (const hour of dayHours) {
      const hourStart = parseTimeOnDate(current, hour.start);
      const hourEnd = parseTimeOnDate(current, hour.end);
      
      const effectiveStart = isAfter(hourStart, current) ? hourStart : current;
      const effectiveEnd = isBefore(hourEnd, endDate) ? hourEnd : endDate;
      
      if (isBefore(effectiveStart, effectiveEnd)) {
        totalMinutes += differenceInMinutes(effectiveEnd, effectiveStart);
      }
    }
    
    current = addDays(current, 1);
    current = setHours(current, 0);
    current = setMinutes(current, 0);
  }
  
  return totalMinutes / 60;
};

const parseTimeOnDate = (date: Date, timeStr: string): Date => {
  const [h, m] = timeStr.split(':').map(Number);
  return setMinutes(setHours(new Date(date), h), m);
};

// ============================================
// Duration Formatting
// ============================================
export const formatDuration = (hours: number, unit: TimescaleUnit = TimescaleUnit.DAY): string => {
  const hoursPerDay = 8; // Standard
  const hoursPerWeek = 40;
  const hoursPerMonth = 173.33; // Average
  
  switch (unit) {
    case TimescaleUnit.HOUR:
      return `${hours.toFixed(1)}h`;
    case TimescaleUnit.DAY:
      return `${(hours / hoursPerDay).toFixed(1)}d`;
    case TimescaleUnit.WEEK:
      return `${(hours / hoursPerWeek).toFixed(1)}w`;
    case TimescaleUnit.MONTH:
      return `${(hours / hoursPerMonth).toFixed(1)}mo`;
    case TimescaleUnit.YEAR:
      return `${(hours / (hoursPerMonth * 12)).toFixed(1)}y`;
    default:
      return `${hours}h`;
  }
};

export const parseDuration = (str: string, unit: TimescaleUnit = TimescaleUnit.DAY): number => {
  const match = str.match(/^(\d+(?:\.\d+)?)\s*([hdwmy]?)$/i);
  if (!match) return 0;
  
  const value = parseFloat(match[1]);
  const u = (match[2] || 'd').toLowerCase();
  
  const hoursPerDay = 8;
  const hoursPerWeek = 40;
  const hoursPerMonth = 173.33;
  
  switch (u) {
    case 'h': return value;
    case 'd': return value * hoursPerDay;
    case 'w': return value * hoursPerWeek;
    case 'm': return value * hoursPerMonth;
    case 'y': return value * hoursPerMonth * 12;
    default: return value * hoursPerDay;
  }
};

// ============================================
// Float/Slack Calculations
// ============================================
export const calculateFreeFloat = (
  earlyFinish: Date,
  successorEarlyStart: Date,
  calendar: Calendar
): number => {
  return getWorkingHoursBetween(calendar, earlyFinish, successorEarlyStart);
};

export const calculateTotalFloat = (
  earlyStart: Date,
  lateStart: Date,
  calendar: Calendar
): number => {
  return getWorkingHoursBetween(calendar, earlyStart, lateStart);
};

// ============================================
// Dependency Date Calculations
// ============================================
export const calculateSuccessorDates = (
  predecessor: { earlyStart: Date; earlyFinish: Date; lateStart: Date; lateFinish: Date },
  dependencyType: DependencyType,
  lagHours: number,
  calendar: Calendar
): { earlyStart: Date; earlyFinish: Date; lateStart: Date; lateFinish: Date } => {
  let earlyStart: Date;
  let lateFinish: Date;

  switch (dependencyType) {
    case DependencyType.FS:
      // Finish to Start: Successor starts after predecessor finishes + lag
      earlyStart = addWorkingHours(calendar, predecessor.earlyFinish, lagHours);
      lateFinish = subtractWorkingHours(calendar, predecessor.lateFinish, lagHours);
      break;
    case DependencyType.SS:
      // Start to Start: Successor starts after predecessor starts + lag
      earlyStart = addWorkingHours(calendar, predecessor.earlyStart, lagHours);
      lateFinish = subtractWorkingHours(calendar, predecessor.lateStart, lagHours);
      break;
    case DependencyType.FF:
      // Finish to Finish: Successor finishes after predecessor finishes + lag
      earlyStart = addWorkingHours(calendar, predecessor.earlyFinish, lagHours);
      lateFinish = subtractWorkingHours(calendar, predecessor.lateFinish, lagHours);
      break;
    case DependencyType.SF:
      // Start to Finish: Successor finishes after predecessor starts + lag
      earlyStart = addWorkingHours(calendar, predecessor.earlyStart, lagHours);
      lateFinish = subtractWorkingHours(calendar, predecessor.lateStart, lagHours);
      break;
  }

  return { earlyStart, earlyFinish: earlyStart, lateStart: lateFinish, lateFinish };
};

// ============================================
// WBS Code Generation
// ============================================
export const generateWBSCode = (parentCode: string | null, siblingCount: number): string => {
  const nextNum = siblingCount + 1;
  return parentCode ? `${parentCode}.${nextNum}` : String(nextNum);
};

export const parseWBSCode = (code: string): number[] => {
  return code.split('.').map(n => parseInt(n, 10));
};

export const compareWBSCode = (a: string, b: string): number => {
  const aParts = parseWBSCode(a);
  const bParts = parseWBSCode(b);
  const maxLen = Math.max(aParts.length, bParts.length);
  
  for (let i = 0; i < maxLen; i++) {
    const aVal = aParts[i] || 0;
    const bVal = bParts[i] || 0;
    if (aVal !== bVal) return aVal - bVal;
  }
  return 0;
};

// ============================================
// Color Utilities for UI
// ============================================
export const ACTIVITY_TYPE_COLORS: Record<string, string> = {
  TASK: '#3b82f6',           // blue
  MILESTONE: '#f59e0b',      // amber
  START_MILESTONE: '#10b981', // emerald
  FINISH_MILESTONE: '#ef4444', // red
  WBS_SUMMARY: '#6366f1',    // indigo
  LEVEL_OF_EFFORT: '#8b5cf6', // violet
};

export const ACTIVITY_STATUS_COLORS: Record<string, string> = {
  NOT_STARTED: '#94a3b8',    // slate
  IN_PROGRESS: '#3b82f6',    // blue
  COMPLETED: '#10b981',      // emerald
  SUSPENDED: '#f59e0b',      // amber
};

export const CONSTRAINT_COLORS: Record<string, string> = {
  ASAP: '#64748b',
  ALAP: '#64748b',
  MUST_START_ON: '#ef4444',
  MUST_FINISH_ON: '#ef4444',
  START_ON_OR_AFTER: '#f59e0b',
  START_ON_OR_BEFORE: '#f59e0b',
  FINISH_ON_OR_AFTER: '#f59e0b',
  FINISH_ON_OR_BEFORE: '#f59e0b',
};

// ============================================
// Critical Path Helpers
// ============================================
export const isOnCriticalPath = (activity: Activity): boolean => {
  return activity.isCritical && activity.totalFloat <= 0;
};

export const getDrivingPath = (
  activityId: string,
  activities: Map<string, Activity>,
  dependencies: Map<string, { predecessorId: string; successorId: string; type: DependencyType; lag: number }>
): string[] => {
  const path: string[] = [activityId];
  let currentId = activityId;
  
  while (true) {
    const activity = activities.get(currentId);
    if (!activity || !activity.drivingPath?.length) break;
    
    const drivingId = activity.drivingPath[0];
    if (path.includes(drivingId)) break; // Cycle detection
    
    path.unshift(drivingId);
    currentId = drivingId;
  }
  
  return path;
};