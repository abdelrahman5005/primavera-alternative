import { useEffect, useRef, useState, useMemo } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Search, Filter, Eye, EyeOff, Minimize2, Maximize2, AlertTriangle, Flag, Diamond } from 'lucide-react';
import { useProjectStore } from '../store/projectStore';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { Dropdown } from '../components/ui/Dropdown';
import { LoadingSpinner } from '../components/ui/LoadingSpinner';
import { format, addDays, startOfDay, endOfDay, startOfWeek, endOfWeek, startOfMonth, endOfMonth, eachDayOfInterval, eachWeekOfInterval, eachMonthOfInterval, isSameDay, isSameMonth, isSameYear } from 'date-fns';
import { clsx } from 'clsx';

const TIMESCALE_CONFIG = {
  HOUR: { unit: 'hour', format: 'HH:mm', step: 1, width: 60, headerFormat: 'HH:mm' },
  DAY: { unit: 'day', format: 'MMM d', step: 1, width: 120, headerFormat: 'EEE MMM d' },
  WEEK: { unit: 'week', format: 'wo', step: 1, width: 150, headerFormat: "'Week' w, yyyy" },
  MONTH: { unit: 'month', format: 'MMM yyyy', step: 1, width: 200, headerFormat: 'MMM yyyy' },
  QUARTER: { unit: 'quarter', format: "QQQ 'yy", step: 1, width: 250, headerFormat: "QQQ yyyy" },
  YEAR: { unit: 'year', format: 'yyyy', step: 1, width: 300, headerFormat: 'yyyy' },
} as const;

type TimescaleUnit = keyof typeof TIMESCALE_CONFIG;

interface GanttActivity {
  id: string;
  code: string;
  name: string;
  earlyStart?: Date;
  earlyFinish?: Date;
  lateStart?: Date;
  lateFinish?: Date;
  actualStart?: Date;
  actualFinish?: Date;
  remainingDuration: number;
  originalDuration: number;
  percentComplete: number;
  isCritical: boolean;
  status: string;
  type: string;
  wbsLevel: number;
  totalFloat: number;
  freeFloat: number;
  plannedStart?: Date;
  plannedFinish?: Date;
  targetStart?: Date;
  targetFinish?: Date;
  constraintType?: string;
  constraintDate?: Date;
  drivingPath?: string[];
}

export function GanttPage() {
  const navigate = useNavigate();
  const { projectId } = useParams<{ projectId: string }>();
  const { 
    currentProject, 
    activities, 
    wbs, 
    fetchProject, 
    scheduleProject, 
    ganttViewState, 
    updateGanttViewState,
    selectedActivityIds,
    setSelectedActivities,
    toggleActivitySelection,
  } = useProjectStore();

  const [timescale, setTimescale] = useState<TimescaleUnit>('DAY');
  const [search, setSearch] = useState('');
  const [showCriticalOnly, setShowCriticalOnly] = useState(false);
  const [splitterPos, setSplitterPos] = useState(400);
  const ganttRef = useRef<HTMLDivElement>(null);
  const sidebarRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (projectId) fetchProject(projectId);
  }, [projectId, fetchProject]);

  // Merge activities with WBS for hierarchy
  const activityTree = useMemo(() => {
    const activityMap = new Map(activities.map(a => [a.id, { ...a, children: [] as any[] }]));
    const roots: any[] = [];
    
    activities.forEach(a => {
      const node = activityMap.get(a.id)!;
      if (a.wbsId) {
        // Find parent activity in same WBS or use WBS as parent
        const parent = activities.find(p => p.wbsId === a.wbsId && p.id !== a.id && p.type === 'WBS_SUMMARY');
        if (parent) {
          const parentNode = activityMap.get(parent.id);
          if (parentNode) parentNode.children.push(node);
        } else {
          roots.push(node);
        }
      } else {
        roots.push(node);
      }
    });
    
    return roots;
  }, [activities, wbs]);

  // Filter activities
  const filteredActivities = useMemo(() => {
    let result = activityTree;
    if (search) {
      const searchLower = search.toLowerCase();
      result = result.filter(a => 
        a.name.toLowerCase().includes(searchLower) || 
        a.code.toLowerCase().includes(searchLower)
      );
    }
    if (showCriticalOnly) {
      result = result.filter(a => a.isCritical);
    }
    return result;
  }, [activityTree, search, showCriticalOnly]);

  // Calculate date range
  const { startDate, endDate } = ganttViewState;
  const config = TIMESCALE_CONFIG[timescale];

  // Generate time columns
  const timeColumns = useMemo(() => {
    const columns: Date[] = [];
    let current = startOfDay(startDate);
    const end = endOfDay(endDate);
    
    while (current <= end) {
      columns.push(current);
      switch (timescale) {
        case 'HOUR': current = addDays(current, 1/24); break;
        case 'DAY': current = addDays(current, 1); break;
        case 'WEEK': current = addDays(current, 7); break;
        case 'MONTH': current = new Date(current.getFullYear(), current.getMonth() + 1, 1); break;
        case 'QUARTER': current = new Date(current.getFullYear(), current.getMonth() + 3, 1); break;
        case 'YEAR': current = new Date(current.getFullYear() + 1, 0, 1); break;
      }
    }
    return columns;
  }, [startDate, endDate, timescale]);

  // Calculate activity position
  const getActivityPosition = (activity: GanttActivity) => {
    if (!activity.earlyStart || !activity.earlyFinish) return { left: 0, width: 0 };
    
    const totalWidth = timeColumns.length * config.width;
    const totalTime = endDate.getTime() - startDate.getTime();
    const activityStart = activity.earlyStart.getTime() - startDate.getTime();
    const activityEnd = activity.earlyFinish.getTime() - startDate.getTime();
    
    const left = (activityStart / totalTime) * totalWidth;
    const width = Math.max(2, ((activityEnd - activityStart) / totalTime) * totalWidth);
    
    return { left: Math.max(0, left), width: Math.min(width, totalWidth - left) };
  };

  const getProgressWidth = (activity: GanttActivity) => {
    const pos = getActivityPosition(activity);
    return pos.width * (activity.percentComplete / 100);
  };

  const handleSchedule = async () => {
    await scheduleProject(currentProject!.id);
  };

  const handleTimescaleChange = (newScale: TimescaleUnit) => {
    setTimescale(newScale);
    updateGanttViewState({ timescale: newScale });
  };

  const handleScroll = (e: React.UIEvent<HTMLDivElement>) => {
    // Sync header scroll
    const header = ganttRef.current?.querySelector('.gantt-header') as HTMLElement;
    if (header) header.scrollLeft = e.currentTarget.scrollLeft;
  };

  if (!currentProject) {
    return <LoadingSpinner size="lg" />;
  }

  return (
    <div className="h-[calc(100vh-200px)] flex flex-col bg-white">
      {/* Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-4 p-4 border-b border-surface-200 bg-surface-50">
        <div className="flex items-center gap-2">
          <Button variant="secondary" size="icon" onClick={() => navigate(-1)}>
            <ChevronLeft className="w-4 h-4" />
          </Button>
          <h1 className="text-lg font-semibold text-surface-900">{currentProject.name}</h1>
          <span className="badge badge-primary text-xs">{currentProject.code}</span>
        </div>

        <div className="flex-1 flex items-center justify-center gap-4">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-surface-400" />
            <input
              type="text"
              placeholder="Filter activities..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="input pl-10 w-64"
            />
          </div>
          
          <div className="flex items-center gap-2 border border-surface-200 rounded-lg">
            {(['HOUR', 'DAY', 'WEEK', 'MONTH', 'QUARTER', 'YEAR'] as TimescaleUnit[]).map((scale) => (
              <button
                key={scale}
                onClick={() => handleTimescaleChange(scale)}
                className={clsx(
                  'px-3 py-1.5 text-sm font-medium transition-colors rounded',
                  timescale === scale
                    ? 'bg-primary-100 text-primary-700'
                    : 'text-surface-600 hover:bg-surface-100'
                )}
              >
                {scale}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" leftIcon={<Filter className="w-4 h-4" />}>
            Filters
          </Button>
          <label className="flex items-center gap-2 text-sm text-surface-600 cursor-pointer">
            <input
              type="checkbox"
              checked={showCriticalOnly}
              onChange={(e) => setShowCriticalOnly(e.target.checked)}
              className="w-4 h-4 rounded border-surface-300 text-primary-600 focus:ring-primary-500"
            />
            Critical Only
          </label>
          <Button variant="secondary" leftIcon={<AlertTriangle className="w-4 h-4" />} onClick={handleSchedule}>
            Schedule
          </Button>
        </div>
      </div>

      {/* Gantt Chart */}
      <div className="flex-1 flex overflow-hidden">
        {/* Sidebar - Activity Table */}
        <div
          ref={sidebarRef}
          className="border-r border-surface-200 bg-white overflow-y-auto flex-shrink-0"
          style={{ width: splitterPos, minWidth: 300, maxWidth: 800 }}
        >
          {/* Header */}
          <div className="sticky top-0 bg-white border-b border-surface-200 z-10">
            <div className="grid grid-cols-4 gap-2 px-4 py-2 text-xs font-medium text-surface-500 uppercase tracking-wider">
              <div className="w-[300px]">Activity</div>
              <div className="w-24">Duration</div>
              <div className="w-20">% Complete</div>
              <div className="w-24">Float</div>
            </div>
          </div>

          {/* Activity Rows */}
          <div className="p-2">
            {filteredActivities.map((activity, index) => (
              <ActivityRow
                key={activity.id}
                activity={activity}
                index={index}
                level={activity.wbsLevel || 0}
                isSelected={selectedActivityIds.includes(activity.id)}
                onSelect={() => toggleActivitySelection(activity.id)}
                onDoubleClick={() => {
                  if (activity.earlyStart) {
                    updateGanttViewState({ 
                      startDate: new Date(activity.earlyStart.getTime() - 5 * 24 * 60 * 60 * 1000) 
                    });
                  }
                }}
              />
            ))}
          </div>
        </div>

        {/* Splitter */}
        <div
          className="splitter splitter-vertical"
          style={{ left: splitterPos }}
          onMouseDown={(e) => {
            e.preventDefault();
            const startX = e.clientX;
            const startWidth = splitterPos;
            
            const handleMouseMove = (moveEvent: MouseEvent) => {
              const newWidth = Math.max(300, Math.min(800, startWidth + (moveEvent.clientX - startX)));
              setSplitterPos(newWidth);
            };
            
            const handleMouseUp = () => {
              document.removeEventListener('mousemove', handleMouseMove);
              document.removeEventListener('mouseup', handleMouseUp);
            };
            
            document.addEventListener('mousemove', handleMouseMove);
            document.addEventListener('mouseup', handleMouseUp);
          }}
        />

        {/* Gantt Chart Area */}
        <div className="flex-1 overflow-hidden relative">
          {/* Time Header */}
          <div className="gantt-header sticky top-0 z-20">
            <div className="flex" style={{ width: timeColumns.length * config.width }}>
              {timeColumns.map((date, index) => (
                <div
                  key={index}
                  className="border-r border-surface-200 text-center text-xs font-medium text-surface-500 py-2"
                  style={{ width: config.width, minWidth: config.width }}
                >
                  {format(date, config.headerFormat)}
                </div>
              ))}
            </div>
          </div>

          {/* Gantt Bars */}
          <div
            ref={ganttRef}
            className="gantt-container h-full"
            onScroll={handleScroll}
            style={{ width: timeColumns.length * config.width }}
          >
            {filteredActivities.map((activity, index) => (
              <GanttBarRow
                key={activity.id}
                activity={activity}
                index={index}
                columns={timeColumns}
                config={config}
                startDate={startDate}
                endDate={endDate}
                getPosition={getActivityPosition}
                getProgressWidth={getProgressWidth}
                isSelected={selectedActivityIds.includes(activity.id)}
              />
            ))}
            
            {/* Today Line */}
            <div
              className="absolute top-0 bottom-0 w-px bg-red-500 pointer-events-none"
              style={{ 
                left: ((new Date().getTime() - startDate.getTime()) / (endDate.getTime() - startDate.getTime())) * (timeColumns.length * config.width)
              }}
            />
          </div>
        </div>
      </div>
    </div>
  );
}

// Activity Row Component
function ActivityRow({ 
  activity, 
  index, 
  level, 
  isSelected, 
  onSelect, 
  onDoubleClick 
}: { 
  activity: GanttActivity; 
  index: number; 
  level: number; 
  isSelected: boolean; 
  onSelect: () => void; 
  onDoubleClick: () => void;
}) {
  const statusColors = {
    NOT_STARTED: 'text-surface-400',
    IN_PROGRESS: 'text-blue-500',
    COMPLETED: 'text-green-500',
    SUSPENDED: 'text-yellow-500',
  };

  const typeIcons = {
    TASK: null,
    MILESTONE: <Diamond className="w-4 h-4 text-amber-500" />,
    START_MILESTONE: <Flag className="w-4 h-4 text-green-500" />,
    FINISH_MILESTONE: <Flag className="w-4 h-4 text-red-500" />,
    WBS_SUMMARY: <div className="w-4 h-4 bg-indigo-500 rounded" />,
    LEVEL_OF_EFFORT: <div className="w-4 h-4 bg-purple-500 rounded" />,
  };

  return (
    <div
      className={clsx(
        'gantt-row px-2 py-1.5 rounded cursor-pointer transition-colors',
        isSelected && 'bg-primary-50',
        activity.isCritical && 'border-l-2 border-l-red-500 pl-[calc(2px-2px)]'
      )}
      style={{ paddingLeft: 8 + level * 16 }}
      onClick={onSelect}
      onDoubleClick={onDoubleClick}
    >
      <div className="grid grid-cols-4 gap-2 items-center">
        <div className="flex items-center gap-2 min-w-0" style={{ width: '300px' }}>
          {typeIcons[activity.type as keyof typeof typeIcons] || null}
          <span className={clsx('font-mono text-xs text-surface-500', 'w-20 flex-shrink-0')}>{activity.code}</span>
          <span className={clsx('truncate text-sm', statusColors[activity.status as keyof typeof statusColors] || '')}>
            {activity.name}
          </span>
        </div>
        <div className="text-right text-sm text-surface-600 w-24">
          {activity.remainingDuration > 0 ? `${(activity.remainingDuration / 8).toFixed(1)}d` : '—'}
        </div>
        <div className="w-20">
          <div className="h-2 bg-surface-200 rounded-full overflow-hidden">
            <div 
              className="h-full bg-primary-500 transition-all" 
              style={{ width: `${activity.percentComplete}%` }}
            />
          </div>
        </div>
        <div className={clsx('text-right text-sm font-mono w-24', activity.isCritical ? 'text-red-600' : 'text-surface-600')}>
          {activity.totalFloat !== undefined ? `${activity.totalFloat.toFixed(1)}h` : '—'}
        </div>
      </div>
    </div>
  );
}

// Gantt Bar Row Component
function GanttBarRow({ 
  activity, 
  index, 
  columns, 
  config, 
  startDate, 
  endDate, 
  getPosition, 
  getProgressWidth,
  isSelected 
}: { 
  activity: GanttActivity; 
  index: number; 
  columns: Date[]; 
  config: any; 
  startDate: Date; 
  endDate: Date; 
  getPosition: (a: GanttActivity) => { left: number; width: number };
  getProgressWidth: (a: GanttActivity) => number;
  isSelected: boolean;
}) {
  const pos = getPosition(activity);
  const progressWidth = getProgressWidth(activity);
  const rowTop = index * 36 + 2; // 32px row height + 2px gap + 2px header offset

  if (!activity.earlyStart || !activity.earlyFinish) return null;

  const isMilestone = activity.type === 'MILESTONE' || activity.type === 'START_MILESTONE' || activity.type === 'FINISH_MILESTONE';
  const isSummary = activity.type === 'WBS_SUMMARY';

  return (
    <div
      className={clsx('gantt-row', isSelected && 'bg-primary-50', activity.isCritical && 'border-l-2 border-l-red-500')}
      style={{ top: rowTop, height: 32 }}
    >
      {/* Baseline Bar */}
      {activity.plannedStart && activity.plannedFinish && (
        <div className="gantt-bar gantt-bar-baseline" style={{ 
          left: getPosition({ ...activity, earlyStart: activity.plannedStart, earlyFinish: activity.plannedFinish }).left,
          width: getPosition({ ...activity, earlyStart: activity.plannedStart, earlyFinish: activity.plannedFinish }).width,
          top: 8,
        }} />
      )}

      {/* Main Bar */}
      {isMilestone ? (
        <div
          className={clsx('gantt-bar gantt-bar-milestone', activity.isCritical ? 'gantt-bar-critical' : '')}
          style={{ left: pos.left + pos.width / 2 - 6, top: 4 }}
        >
          {activity.percentComplete === 100 && <div className="w-full h-full bg-green-500 rotate-45" />}
        </div>
      ) : (
        <>
          <div
            className={clsx('gantt-bar', activity.isCritical ? 'gantt-bar-critical' : 'gantt-bar-task', isSummary && 'gantt-bar-summary')}
            style={{ left: pos.left, width: pos.width, top: 4 }}
          >
            {/* Progress */}
            {activity.percentComplete > 0 && (
              <div
                className="absolute top-0 left-0 h-full bg-green-500/60 rounded"
                style={{ width: progressWidth }}
              />
            )}
            {/* Label */}
            <span className="absolute left-1 top-0 text-xs text-white truncate" style={{ width: pos.width - 8 }}>
              {activity.name}
            </span>
          </div>
          
          {/* Dependencies would be drawn here with SVG */}
        </>
      )}

      {/* Actual dates markers */}
      {activity.actualStart && (
        <div className="absolute w-px h-full bg-green-500" style={{ left: getPosition({ ...activity, earlyStart: activity.actualStart, earlyFinish: activity.actualStart }).left }} />
      )}
      {activity.actualFinish && (
        <div className="absolute w-px h-full bg-green-700" style={{ left: getPosition({ ...activity, earlyStart: activity.actualFinish, earlyFinish: activity.actualFinish }).left }} />
      )}
    </div>
  );
}