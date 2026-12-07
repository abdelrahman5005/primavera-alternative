/**
 * Critical Path Method (CPM) Scheduling Engine
 * 
 * Implements:
 * - Forward Pass (Early Start / Early Finish)
 * - Backward Pass (Late Start / Late Finish)
 * - Float Calculation (Total Float, Free Float)
 * - Critical Path Identification
 * - Out-of-sequence progress handling
 * - Multiple calendars support
 * - All 4 dependency types (FS, SS, FF, SF) with lag
 */

import type {
  Activity,
  ActivityDependency,
  Calendar,
  ScheduleResult,
  ActivityScheduleData,
  ScheduleWarning,
  ScheduleError,
  DependencyType,
  ConstraintType,
  ActivityId,
  ProjectId,
  CalendarId,
} from '@primavera/shared';
import {
  addWorkingHours,
  subtractWorkingHours,
  getWorkingHoursBetween,
  getNextWorkingTime,
  getPreviousWorkingTime,
  isOnCriticalPath,
  DependencyType as DT,
  ConstraintType as CT,
} from '@primavera/shared';

interface ActivityNode {
  activity: Activity;
  calendar: Calendar;
  // Computed during scheduling
  earlyStart: Date;
  earlyFinish: Date;
  lateStart: Date;
  lateFinish: Date;
  totalFloat: number;
  freeFloat: number;
  isCritical: boolean;
  drivingPredecessorId?: ActivityId;
  outOfSequence: boolean;
  // Topological sort
  visited: boolean;
  visiting: boolean;
  predecessors: ActivityNode[];
  successors: ActivityNode[];
}

interface SchedulingContext {
  projectId: ProjectId;
  dataDate: Date;
  activities: Map<ActivityId, ActivityNode>;
  calendars: Map<CalendarId, Calendar>;
  dependencies: ActivityDependency[];
  warnings: ScheduleWarning[];
  errors: ScheduleError[];
}

export class CPMEngine {
  private context: SchedulingContext;

  constructor(
    projectId: ProjectId,
    dataDate: Date,
    activities: Activity[],
    calendars: Calendar[],
    dependencies: ActivityDependency[]
  ) {
    this.context = this.buildContext(projectId, dataDate, activities, calendars, dependencies);
  }

  private buildContext(
    projectId: ProjectId,
    dataDate: Date,
    activities: Activity[],
    calendars: Calendar[],
    dependencies: ActivityDependency[]
  ): SchedulingContext {
    const calendarMap = new Map<CalendarId, Calendar>();
    calendars.forEach(c => calendarMap.set(c.id, c));

    const activityMap = new Map<ActivityId, ActivityNode>();
    
    // Create nodes
    activities.forEach(a => {
      const cal = calendarMap.get(a.calendarId);
      if (!cal) {
        throw new Error(`Calendar not found: ${a.calendarId}`);
      }
      activityMap.set(a.id, {
        activity: a,
        calendar: cal,
        earlyStart: new Date(0),
        earlyFinish: new Date(0),
        lateStart: new Date(0),
        lateFinish: new Date(0),
        totalFloat: 0,
        freeFloat: 0,
        isCritical: false,
        outOfSequence: false,
        visited: false,
        visiting: false,
        predecessors: [],
        successors: [],
      });
    });

    // Build dependency graph
    dependencies.forEach(dep => {
      const pred = activityMap.get(dep.predecessorId);
      const succ = activityMap.get(dep.successorId);
      if (pred && succ) {
        pred.successors.push(succ);
        succ.predecessors.push(pred);
      }
    });

    return {
      projectId,
      dataDate,
      activities: activityMap,
      calendars: calendarMap,
      dependencies,
      warnings: [],
      errors: [],
    };
  }

  /**
   * Main scheduling entry point
   */
  public schedule(): ScheduleResult {
    const { activities, dataDate, warnings, errors } = this.context;

    // Validate: Check for circular dependencies
    this.detectCycles();

    if (errors.length > 0) {
      return this.buildResult();
    }

    // Forward Pass
    this.forwardPass();

    // Backward Pass
    this.backwardPass();

    // Calculate floats
    this.calculateFloats();

    // Identify critical path
    this.identifyCriticalPath();

    // Handle out-of-sequence progress
    this.handleOutOfSequence();

    // Apply constraints
    this.applyConstraints();

    return this.buildResult();
  }

  // ============================================
  // Cycle Detection (Tarjan's Algorithm)
  // ============================================
  private detectCycles(): void {
    const { activities, errors } = this.context;
    const stack: ActivityNode[] = [];
    const onStack = new Set<ActivityId>();
    const indices = new Map<ActivityId, number>();
    const lowlinks = new Map<ActivityId, number>();
    let index = 0;

    const strongConnect = (node: ActivityNode): void => {
      indices.set(node.activity.id, index);
      lowlinks.set(node.activity.id, index);
      index++;
      stack.push(node);
      onStack.add(node.activity.id);

      for (const succ of node.successors) {
        if (!indices.has(succ.activity.id)) {
          strongConnect(succ);
          lowlinks.set(node.activity.id, Math.min(
            lowlinks.get(node.activity.id)!,
            lowlinks.get(succ.activity.id)!
          ));
        } else if (onStack.has(succ.activity.id)) {
          lowlinks.set(node.activity.id, Math.min(
            lowlinks.get(node.activity.id)!,
            indices.get(succ.activity.id)!
          ));
        }
      }

      if (lowlinks.get(node.activity.id) === indices.get(node.activity.id)) {
        const cycle: ActivityNode[] = [];
        let w: ActivityNode;
        do {
          w = stack.pop()!;
          onStack.delete(w.activity.id);
          cycle.push(w);
        } while (w !== node);

        if (cycle.length > 1 || (cycle.length === 1 && cycle[0].successors.some(s => s.activity.id === cycle[0].activity.id))) {
          errors.push({
            code: 'CIRCULAR_DEPENDENCY',
            message: `Circular dependency detected involving ${cycle.length} activities`,
            activityId: cycle[0].activity.id,
          });
        }
      }
    };

    for (const node of activities.values()) {
      if (!indices.has(node.activity.id)) {
        strongConnect(node);
      }
    }
  }

  // ============================================
  // Forward Pass - Calculate Early Dates
  // ============================================
  private forwardPass(): void {
    const { activities, dataDate } = this.context;
    
    // Topological sort
    const sorted = this.topologicalSort();
    
    for (const node of sorted) {
      this.calculateEarlyDates(node, dataDate);
    }
  }

  private calculateEarlyDates(node: ActivityNode, dataDate: Date): void {
    const { activity, calendar, predecessors } = node;
    
    // Start with constraint date or data date
    let earlyStart = this.getConstraintEarlyStart(activity, dataDate);

    // Apply predecessor constraints
    for (const predNode of predecessors) {
      const dep = this.findDependency(predNode.activity.id, activity.id);
      if (!dep) continue;

      const predEarlyStart = predNode.earlyStart;
      const predEarlyFinish = predNode.earlyFinish;
      const predLateStart = predNode.lateStart;
      const predLateFinish = predNode.lateFinish;

      let candidateStart: Date;

      switch (dep.type) {
        case DT.FS:
          // Finish to Start: Start after predecessor finishes + lag
          candidateStart = addWorkingHours(predNode.calendar, predEarlyFinish, dep.lag);
          break;
        case DT.SS:
          // Start to Start: Start after predecessor starts + lag
          candidateStart = addWorkingHours(predNode.calendar, predEarlyStart, dep.lag);
          break;
        case DT.FF:
          // Finish to Finish: Finish after predecessor finishes + lag
          // So start = (predFinish + lag) - duration
          candidateStart = addWorkingHours(predNode.calendar, predEarlyFinish, dep.lag);
          candidateStart = subtractWorkingHours(calendar, candidateStart, activity.remainingDuration);
          break;
        case DT.SF:
          // Start to Finish: Finish after predecessor starts + lag
          candidateStart = addWorkingHours(predNode.calendar, predEarlyStart, dep.lag);
          candidateStart = subtractWorkingHours(calendar, candidateStart, activity.remainingDuration);
          break;
        default:
          candidateStart = earlyStart;
      }

      if (candidateStart > earlyStart) {
        earlyStart = candidateStart;
        node.drivingPredecessorId = predNode.activity.id;
      }
    }

    // Apply actual dates if started
    if (activity.actualStart) {
      if (activity.actualStart > earlyStart) {
        earlyStart = activity.actualStart;
      }
    }

    // Ensure earlyStart is working time
    earlyStart = getNextWorkingTime(calendar, earlyStart);

    // Calculate early finish
    const earlyFinish = addWorkingHours(calendar, earlyStart, activity.remainingDuration);

    node.earlyStart = earlyStart;
    node.earlyFinish = earlyFinish;
  }

  private getConstraintEarlyStart(activity: Activity, dataDate: Date): Date {
    switch (activity.constraintType) {
      case CT.MUST_START_ON:
      case CT.START_ON_OR_AFTER:
        return activity.constraintDate ? getNextWorkingTime(activity.calendarId as any, activity.constraintDate) : dataDate;
      case CT.MUST_FINISH_ON:
      case CT.FINISH_ON_OR_AFTER:
        if (activity.constraintDate) {
          return subtractWorkingHours(
            activity.calendarId as any,
            activity.constraintDate,
            activity.remainingDuration
          );
        }
        return dataDate;
      case CT.START_ON_OR_BEFORE:
      case CT.FINISH_ON_OR_BEFORE:
      case CT.ASAP:
      default:
        return dataDate;
    }
  }

  // ============================================
  // Backward Pass - Calculate Late Dates
  // ============================================
  private backwardPass(): void {
    const { activities, dataDate } = this.context;
    
    // Reverse topological sort
    const sorted = this.topologicalSort().reverse();
    
    // Find project finish (max early finish of activities with no successors)
    let projectLateFinish = dataDate;
    for (const node of activities.values()) {
      if (node.successors.length === 0) {
        if (node.earlyFinish > projectLateFinish) {
          projectLateFinish = node.earlyFinish;
        }
      }
    }

    // Apply project-level constraint if any
    // (In practice, project finish constraint would come from project settings)

    for (const node of sorted) {
      this.calculateLateDates(node, projectLateFinish);
    }
  }

  private calculateLateDates(node: ActivityNode, projectLateFinish: Date): void {
    const { activity, calendar, successors } = node;
    
    // Start with project late finish or constraint
    let lateFinish = this.getConstraintLateFinish(activity, projectLateFinish);

    // Apply successor constraints
    for (const succNode of successors) {
      const dep = this.findDependency(activity.id, succNode.activity.id);
      if (!dep) continue;

      const succLateStart = succNode.lateStart;
      const succLateFinish = succNode.lateFinish;

      let candidateFinish: Date;

      switch (dep.type) {
        case DT.FS:
          // Finish to Start: Finish before successor starts - lag
          candidateFinish = subtractWorkingHours(succNode.calendar, succLateStart, dep.lag);
          break;
        case DT.SS:
          // Start to Start: Start before successor starts - lag
          candidateFinish = subtractWorkingHours(succNode.calendar, succLateStart, dep.lag);
          candidateFinish = addWorkingHours(calendar, candidateFinish, activity.remainingDuration);
          break;
        case DT.FF:
          // Finish to Finish: Finish before successor finishes - lag
          candidateFinish = subtractWorkingHours(succNode.calendar, succLateFinish, dep.lag);
          break;
        case DT.SF:
          // Start to Finish: Start before successor finishes - lag
          candidateFinish = subtractWorkingHours(succNode.calendar, succLateFinish, dep.lag);
          candidateFinish = addWorkingHours(calendar, candidateFinish, activity.remainingDuration);
          break;
        default:
          candidateFinish = lateFinish;
      }

      if (candidateFinish < lateFinish) {
        lateFinish = candidateFinish;
      }
    }

    // Apply actual finish if completed
    if (activity.actualFinish) {
      if (activity.actualFinish < lateFinish) {
        lateFinish = activity.actualFinish;
      }
    }

    // Ensure lateFinish is working time
    lateFinish = getPreviousWorkingTime(calendar, lateFinish);

    // Calculate late start
    const lateStart = subtractWorkingHours(calendar, lateFinish, activity.remainingDuration);

    node.lateStart = lateStart;
    node.lateFinish = lateFinish;
  }

  private getConstraintLateFinish(activity: Activity, projectLateFinish: Date): Date {
    switch (activity.constraintType) {
      case CT.MUST_FINISH_ON:
      case CT.FINISH_ON_OR_BEFORE:
        return activity.constraintDate ? getPreviousWorkingTime(activity.calendarId as any, activity.constraintDate) : projectLateFinish;
      case CT.MUST_START_ON:
      case CT.START_ON_OR_BEFORE:
        if (activity.constraintDate) {
          return addWorkingHours(
            activity.calendarId as any,
            activity.constraintDate,
            activity.remainingDuration
          );
        }
        return projectLateFinish;
      case CT.START_ON_OR_AFTER:
      case CT.FINISH_ON_OR_AFTER:
      case CT.ALAP:
      case CT.ASAP:
      default:
        return projectLateFinish;
    }
  }

  // ============================================
  // Float Calculations
  // ============================================
  private calculateFloats(): void {
    const { activities } = this.context;

    for (const node of activities.values()) {
      const { activity, calendar, earlyStart, earlyFinish, lateStart, lateFinish, successors } = node;

      // Total Float = Late Start - Early Start (in working hours)
      node.totalFloat = getWorkingHoursBetween(calendar, earlyStart, lateStart);

      // Free Float = min(Successor Early Start) - Early Finish (in working hours)
      let freeFloat = Infinity;
      
      for (const succNode of successors) {
        const dep = this.findDependency(activity.id, succNode.activity.id);
        if (!dep) continue;

        let succEarlyStart: Date;
        
        switch (dep.type) {
          case DT.FS:
            succEarlyStart = addWorkingHours(succNode.calendar, succNode.earlyStart, 0); // succ.earlyStart already includes lag
            break;
          case DT.SS:
            succEarlyStart = succNode.earlyStart;
            break;
          case DT.FF:
            succEarlyStart = subtractWorkingHours(succNode.calendar, succNode.earlyFinish, activity.remainingDuration);
            break;
          case DT.SF:
            succEarlyStart = subtractWorkingHours(succNode.calendar, succNode.earlyFinish, activity.remainingDuration);
            break;
          default:
            succEarlyStart = succNode.earlyStart;
        }

        const ff = getWorkingHoursBetween(calendar, earlyFinish, succEarlyStart);
        if (ff < freeFloat) {
          freeFloat = ff;
        }
      }

      node.freeFloat = freeFloat === Infinity ? node.totalFloat : freeFloat;
    }
  }

  // ============================================
  // Critical Path Identification
  // ============================================
  private identifyCriticalPath(): void {
    const { activities } = this.context;

    for (const node of activities.values()) {
      // Critical if total float <= tolerance (effectively zero)
      node.isCritical = node.totalFloat <= 0.001; // Small tolerance for floating point
      node.activity.isCritical = node.isCritical;
      node.activity.totalFloat = node.totalFloat;
      node.activity.freeFloat = node.freeFloat;
      node.activity.earlyStart = node.earlyStart;
      node.activity.earlyFinish = node.earlyFinish;
      node.activity.lateStart = node.lateStart;
      node.activity.lateFinish = node.lateFinish;
    }
  }

  // ============================================
  // Out-of-Sequence Progress Handling
  // ============================================
  private handleOutOfSequence(): void {
    const { activities, dataDate, warnings } = this.context;

    for (const node of activities.values()) {
      const { activity, earlyStart, earlyFinish } = node;

      // Check if activity has actual progress but predecessors not finished
      if (activity.actualStart && activity.percentComplete > 0) {
        for (const predNode of node.predecessors) {
          const dep = this.findDependency(predNode.activity.id, activity.id);
          if (!dep) continue;

          let predFinishDate: Date;
          
          switch (dep.type) {
            case DT.FS:
              predFinishDate = predNode.earlyFinish;
              break;
            case DT.SS:
              predFinishDate = predNode.earlyStart;
              break;
            case DT.FF:
              predFinishDate = predNode.earlyFinish;
              break;
            case DT.SF:
              predFinishDate = predNode.earlyStart;
              break;
          }

          // Check if predecessor is driving and not complete
          if (predNode.activity.percentComplete < 100) {
            const predActualFinish = predNode.activity.actualFinish;
            if (!predActualFinish || predActualFinish > activity.actualStart!) {
              node.outOfSequence = true;
              activity.activityId = activity.id; // Type issue, but keeping for warning
              warnings.push({
                code: 'OUT_OF_SEQUENCE',
                message: `Activity ${activity.code} started before predecessor ${predNode.activity.code} completed`,
                activityId: activity.id,
                severity: 'WARNING',
              });
            }
          }
        }
      }

      // Check for remaining work in past
      if (activity.percentComplete > 0 && activity.percentComplete < 100) {
        if (activity.remainingDuration > 0 && earlyStart < dataDate) {
          warnings.push({
            code: 'REMAINING_WORK_IN_PAST',
            message: `Activity ${activity.code} has remaining work before data date`,
            activityId: activity.id,
            severity: 'WARNING',
          });
        }
      }
    }
  }

  // ============================================
  // Apply Constraints (Final Pass)
  // ============================================
  private applyConstraints(): void {
    const { activities, errors } = this.context;

    for (const node of activities.values()) {
      const { activity } = node;

      // Must Start On - hard constraint
      if (activity.constraintType === CT.MUST_START_ON && activity.constraintDate) {
        const constrainedStart = getNextWorkingTime(node.calendar, activity.constraintDate);
        if (Math.abs(node.earlyStart.getTime() - constrainedStart.getTime()) > 1000) {
          // Adjust dates to honor constraint
          node.earlyStart = constrainedStart;
          node.earlyFinish = addWorkingHours(node.calendar, constrainedStart, activity.remainingDuration);
          // Recalculate floats for this activity
          node.totalFloat = getWorkingHoursBetween(node.calendar, node.earlyStart, node.lateStart);
        }
      }

      // Must Finish On - hard constraint
      if (activity.constraintType === CT.MUST_FINISH_ON && activity.constraintDate) {
        const constrainedFinish = getPreviousWorkingTime(node.calendar, activity.constraintDate);
        if (Math.abs(node.earlyFinish.getTime() - constrainedFinish.getTime()) > 1000) {
          node.earlyFinish = constrainedFinish;
          node.earlyStart = subtractWorkingHours(node.calendar, constrainedFinish, activity.remainingDuration);
          node.totalFloat = getWorkingHoursBetween(node.calendar, node.earlyStart, node.lateStart);
        }
      }

      // Check for constraint violations
      if (activity.constraintType === CT.START_ON_OR_AFTER && activity.constraintDate) {
        if (node.earlyStart < activity.constraintDate) {
          errors.push({
            code: 'CONSTRAINT_VIOLATION',
            message: `Activity ${activity.code} violates Start On or After constraint`,
            activityId: activity.id,
          });
        }
      }

      if (activity.constraintType === CT.FINISH_ON_OR_BEFORE && activity.constraintDate) {
        if (node.earlyFinish > activity.constraintDate) {
          errors.push({
            code: 'CONSTRAINT_VIOLATION',
            message: `Activity ${activity.code} violates Finish On or Before constraint`,
            activityId: activity.id,
          });
        }
      }
    }
  }

  // ============================================
  // Helper Methods
  // ============================================
  private topologicalSort(): ActivityNode[] {
    const { activities } = this.context;
    const visited = new Set<ActivityId>();
    const result: ActivityNode[] = [];

    const visit = (node: ActivityNode): void => {
      if (visited.has(node.activity.id)) return;
      visited.add(node.activity.id);
      
      for (const pred of node.predecessors) {
        visit(pred);
      }
      
      result.push(node);
    };

    for (const node of activities.values()) {
      visit(node);
    }

    return result;
  }

  private findDependency(predId: ActivityId, succId: ActivityId): ActivityDependency | undefined {
    return this.context.dependencies.find(
      d => d.predecessorId === predId && d.successorId === succId
    );
  }

  private buildResult(): ScheduleResult {
    const { projectId, dataDate, activities, warnings, errors } = this.context;
    
    const activityScheduleData = new Map<ActivityId, ActivityScheduleData>();
    let projectEarlyStart = new Date(8640000000000000); // Max date
    let projectEarlyFinish = new Date(-8640000000000000); // Min date
    let projectLateStart = new Date(8640000000000000);
    let projectLateFinish = new Date(-8640000000000000);
    const criticalPath: ActivityId[] = [];

    for (const [id, node] of activities) {
      activityScheduleData.set(id, {
        activityId: id,
        earlyStart: node.earlyStart,
        earlyFinish: node.earlyFinish,
        lateStart: node.lateStart,
        lateFinish: node.lateFinish,
        totalFloat: node.totalFloat,
        freeFloat: node.freeFloat,
        isCritical: node.isCritical,
        drivingPredecessorId: node.drivingPredecessorId,
        outOfSequence: node.outOfSequence,
      });

      if (node.earlyStart < projectEarlyStart) projectEarlyStart = node.earlyStart;
      if (node.earlyFinish > projectEarlyFinish) projectEarlyFinish = node.earlyFinish;
      if (node.lateStart < projectLateStart) projectLateStart = node.lateStart;
      if (node.lateFinish > projectLateFinish) projectLateFinish = node.lateFinish;

      if (node.isCritical) {
        criticalPath.push(id);
      }
    }

    // Sort critical path by early start
    criticalPath.sort((a, b) => {
      const aNode = activities.get(a);
      const bNode = activities.get(b);
      return aNode && bNode ? aNode.earlyStart.getTime() - bNode.earlyStart.getTime() : 0;
    });

    const projectTotalFloat = getWorkingHoursBetween(
      activities.values().next().value?.calendar || activities.values().next().value!.calendar,
      projectEarlyStart,
      projectLateFinish
    );

    return {
      projectId,
      dataDate,
      calculatedAt: new Date(),
      activities: activityScheduleData,
      projectEarlyStart,
      projectEarlyFinish,
      projectLateStart,
      projectLateFinish,
      projectTotalFloat,
      criticalPath,
      warnings,
      errors,
    };
  }
}

// ============================================
// Export factory function
// ============================================
export const scheduleProject = (
  projectId: ProjectId,
  dataDate: Date,
  activities: Activity[],
  calendars: Calendar[],
  dependencies: ActivityDependency[]
): ScheduleResult => {
  const engine = new CPMEngine(projectId, dataDate, activities, calendars, dependencies);
  return engine.schedule();
};