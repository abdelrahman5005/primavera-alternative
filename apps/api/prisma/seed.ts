import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Seeding database...');

  // Create demo user
  const passwordHash = await bcrypt.hash('demo1234', 12);
  
  const user = await prisma.user.upsert({
    where: { email: 'demo@primavera.local' },
    update: {},
    create: {
      email: 'demo@primavera.local',
      passwordHash,
      name: 'Demo User',
      timezone: 'UTC',
      locale: 'en',
    },
  });

  console.log('✅ Created demo user:', user.email);

  // Create demo project
  const project = await prisma.project.upsert({
    where: { code: 'DEMO-001' },
    update: {},
    create: {
      code: 'DEMO-001',
      name: 'Office Building Construction',
      description: 'Sample construction project for demonstration',
      startDate: new Date('2026-01-01'),
      finishDate: new Date('2026-12-31'),
      currency: 'USD',
      status: 'ACTIVE',
      ownerId: user.id,
      defaultCalendarId: '', // Will be set after calendar creation
      dataDate: new Date('2026-01-01'),
      createdBy: user.id,
      updatedBy: user.id,
    },
  });

  console.log('✅ Created demo project:', project.code);

  // Create default calendar
  const calendar = await prisma.calendar.create({
    data: {
      projectId: project.id,
      name: 'Standard 5-Day Week',
      isDefault: true,
      workWeek: [
        { dayOfWeek: 1, workingHours: [{ start: '08:00', end: '12:00' }, { start: '13:00', end: '17:00' }], isNonWorking: false },
        { dayOfWeek: 2, workingHours: [{ start: '08:00', end: '12:00' }, { start: '13:00', end: '17:00' }], isNonWorking: false },
        { dayOfWeek: 3, workingHours: [{ start: '08:00', end: '12:00' }, { start: '13:00', end: '17:00' }], isNonWorking: false },
        { dayOfWeek: 4, workingHours: [{ start: '08:00', end: '12:00' }, { start: '13:00', end: '17:00' }], isNonWorking: false },
        { dayOfWeek: 5, workingHours: [{ start: '08:00', end: '12:00' }, { start: '13:00', end: '17:00' }], isNonWorking: false },
        { dayOfWeek: 6, workingHours: [], isNonWorking: true },
        { dayOfWeek: 0, workingHours: [], isNonWorking: true },
      ],
      exceptions: [],
    },
  });

  console.log('✅ Created default calendar');

  // Update project with default calendar
  await prisma.project.update({
    where: { id: project.id },
    data: { defaultCalendarId: calendar.id },
  });

  // Add user as project member
  await prisma.projectMember.create({
    data: {
      projectId: project.id,
      userId: user.id,
      role: 'OWNER',
    },
  });

  // Create WBS structure
  const wbsRoot = await prisma.wBSNode.create({
    data: {
      projectId: project.id,
      code: '1',
      name: 'Office Building Construction',
      level: 1,
      sortOrder: 0,
      isSummary: true,
      createdBy: user.id,
      updatedBy: user.id,
    },
  });

  const wbsPhases = await Promise.all([
    prisma.wBSNode.create({
      data: { projectId: project.id, parentId: wbsRoot.id, code: '1.1', name: 'Site Preparation', level: 2, sortOrder: 0, isSummary: true, createdBy: user.id, updatedBy: user.id },
    }),
    prisma.wBSNode.create({
      data: { projectId: project.id, parentId: wbsRoot.id, code: '1.2', name: 'Foundation', level: 2, sortOrder: 1, isSummary: true, createdBy: user.id, updatedBy: user.id },
    }),
    prisma.wBSNode.create({
      data: { projectId: project.id, parentId: wbsRoot.id, code: '1.3', name: 'Superstructure', level: 2, sortOrder: 2, isSummary: true, createdBy: user.id, updatedBy: user.id },
    }),
    prisma.wBSNode.create({
      data: { projectId: project.id, parentId: wbsRoot.id, code: '1.4', name: 'Enclosure', level: 2, sortOrder: 3, isSummary: true, createdBy: user.id, updatedBy: user.id },
    }),
    prisma.wBSNode.create({
      data: { projectId: project.id, parentId: wbsRoot.id, code: '1.5', name: 'Interior Fit-out', level: 2, sortOrder: 4, isSummary: true, createdBy: user.id, updatedBy: user.id },
    }),
    prisma.wBSNode.create({
      data: { projectId: project.id, parentId: wbsRoot.id, code: '1.6', name: 'MEP Systems', level: 2, sortOrder: 5, isSummary: true, createdBy: user.id, updatedBy: user.id },
    }),
    prisma.wBSNode.create({
      data: { projectId: project.id, parentId: wbsRoot.id, code: '1.7', name: 'Commissioning', level: 2, sortOrder: 6, isSummary: true, createdBy: user.id, updatedBy: user.id },
    }),
  ]);

  console.log('✅ Created WBS structure');

  // Create sample activities
  const activities = await Promise.all([
    // Site Preparation
    prisma.activity.create({
      data: {
        projectId: project.id,
        wbsId: wbsPhases[0].id,
        code: 'A1010',
        name: 'Mobilization',
        type: 'TASK',
        originalDuration: 40,
        remainingDuration: 40,
        calendarId: calendar.id,
        constraintType: 'ASAP',
        sortOrder: 0,
        createdBy: user.id,
        updatedBy: user.id,
      },
    }),
    prisma.activity.create({
      data: {
        projectId: project.id,
        wbsId: wbsPhases[0].id,
        code: 'A1020',
        name: 'Site Clearing & Grubbing',
        type: 'TASK',
        originalDuration: 80,
        remainingDuration: 80,
        calendarId: calendar.id,
        constraintType: 'ASAP',
        sortOrder: 1,
        createdBy: user.id,
        updatedBy: user.id,
      },
    }),
    prisma.activity.create({
      data: {
        projectId: project.id,
        wbsId: wbsPhases[0].id,
        code: 'A1030',
        name: 'Temporary Facilities Setup',
        type: 'TASK',
        originalDuration: 40,
        remainingDuration: 40,
        calendarId: calendar.id,
        constraintType: 'ASAP',
        sortOrder: 2,
        createdBy: user.id,
        updatedBy: user.id,
      },
    }),
    prisma.activity.create({
      data: {
        projectId: project.id,
        wbsId: wbsPhases[0].id,
        code: 'A1040',
        name: 'Survey & Layout',
        type: 'TASK',
        originalDuration: 24,
        remainingDuration: 24,
        calendarId: calendar.id,
        constraintType: 'ASAP',
        sortOrder: 3,
        createdBy: user.id,
        updatedBy: user.id,
      },
    }),
    // Foundation
    prisma.activity.create({
      data: {
        projectId: project.id,
        wbsId: wbsPhases[1].id,
        code: 'A2010',
        name: 'Excavation',
        type: 'TASK',
        originalDuration: 120,
        remainingDuration: 120,
        calendarId: calendar.id,
        constraintType: 'ASAP',
        sortOrder: 0,
        createdBy: user.id,
        updatedBy: user.id,
      },
    }),
    prisma.activity.create({
      data: {
        projectId: project.id,
        wbsId: wbsPhases[1].id,
        code: 'A2020',
        name: 'Footings & Foundations',
        type: 'TASK',
        originalDuration: 160,
        remainingDuration: 160,
        calendarId: calendar.id,
        constraintType: 'ASAP',
        sortOrder: 1,
        createdBy: user.id,
        updatedBy: user.id,
      },
    }),
    prisma.activity.create({
      data: {
        projectId: project.id,
        wbsId: wbsPhases[1].id,
        code: 'A2030',
        name: 'Foundation Walls',
        type: 'TASK',
        originalDuration: 120,
        remainingDuration: 120,
        calendarId: calendar.id,
        constraintType: 'ASAP',
        sortOrder: 2,
        createdBy: user.id,
        updatedBy: user.id,
      },
    }),
    prisma.activity.create({
      data: {
        projectId: project.id,
        wbsId: wbsPhases[1].id,
        code: 'A2040',
        name: 'Waterproofing & Backfill',
        type: 'TASK',
        originalDuration: 80,
        remainingDuration: 80,
        calendarId: calendar.id,
        constraintType: 'ASAP',
        sortOrder: 3,
        createdBy: user.id,
        updatedBy: user.id,
      },
    }),
    // Milestones
    prisma.activity.create({
      data: {
        projectId: project.id,
        wbsId: wbsRoot.id,
        code: 'MS-001',
        name: 'Project Start',
        type: 'START_MILESTONE',
        originalDuration: 0,
        remainingDuration: 0,
        calendarId: calendar.id,
        constraintType: 'MUST_START_ON',
        constraintDate: new Date('2026-01-01'),
        sortOrder: -1,
        createdBy: user.id,
        updatedBy: user.id,
      },
    }),
    prisma.activity.create({
      data: {
        projectId: project.id,
        wbsId: wbsRoot.id,
        code: 'MS-002',
        name: 'Foundation Complete',
        type: 'MILESTONE',
        originalDuration: 0,
        remainingDuration: 0,
        calendarId: calendar.id,
        constraintType: 'ASAP',
        sortOrder: 998,
        createdBy: user.id,
        updatedBy: user.id,
      },
    }),
    prisma.activity.create({
      data: {
        projectId: project.id,
        wbsId: wbsRoot.id,
        code: 'MS-003',
        name: 'Structure Topped Out',
        type: 'MILESTONE',
        originalDuration: 0,
        remainingDuration: 0,
        calendarId: calendar.id,
        constraintType: 'ASAP',
        sortOrder: 999,
        createdBy: user.id,
        updatedBy: user.id,
      },
    }),
    prisma.activity.create({
      data: {
        projectId: project.id,
        wbsId: wbsRoot.id,
        code: 'MS-004',
        name: 'Substantial Completion',
        type: 'FINISH_MILESTONE',
        originalDuration: 0,
        remainingDuration: 0,
        calendarId: calendar.id,
        constraintType: 'ASAP',
        sortOrder: 1000,
        createdBy: user.id,
        updatedBy: user.id,
      },
    }),
  ]);

  console.log('✅ Created sample activities');

  // Create dependencies (FS chain)
  const allActivities = await prisma.activity.findMany({
    where: { projectId: project.id, type: { notIn: ['MILESTONE', 'START_MILESTONE', 'FINISH_MILESTONE'] } },
    orderBy: { sortOrder: 'asc' },
  });

  for (let i = 0; i < allActivities.length - 1; i++) {
    await prisma.activityDependency.create({
      data: {
        projectId: project.id,
        predecessorId: allActivities[i].id,
        successorId: allActivities[i + 1].id,
        type: 'FS',
        lag: 0,
        isDriving: true,
      },
    });
  }

  // Link milestones
  const milestones = await prisma.activity.findMany({
    where: { projectId: project.id, type: { in: ['MILESTONE', 'START_MILESTONE', 'FINISH_MILESTONE'] } },
  });

  const startMilestone = milestones.find(m => m.code === 'MS-001');
  const foundationComplete = milestones.find(m => m.code === 'MS-002');
  const toppedOut = milestones.find(m => m.code === 'MS-003');
  const substantialComplete = milestones.find(m => m.code === 'MS-004');

  if (startMilestone && allActivities[0]) {
    await prisma.activityDependency.create({
      data: { projectId: project.id, predecessorId: startMilestone.id, successorId: allActivities[0].id, type: 'FS', lag: 0 },
    });
  }

  if (foundationComplete && allActivities[3]) { // Last foundation activity
    await prisma.activityDependency.create({
      data: { projectId: project.id, predecessorId: allActivities[3].id, successorId: foundationComplete!.id, type: 'FS', lag: 0 },
    });
  }

  console.log('✅ Created dependencies');

  // Create resources
  await Promise.all([
    prisma.resource.create({
      data: {
        projectId: project.id,
        code: 'LAB-001',
        name: 'General Laborer',
        type: 'LABOR',
        unitOfMeasure: 'hrs',
        maxUnitsPerTime: 10,
        standardRate: 45,
        overtimeRate: 67.5,
        calendars: [calendar.id],
      },
    }),
    prisma.resource.create({
      data: {
        projectId: project.id,
        code: 'LAB-002',
        name: 'Carpenter',
        type: 'LABOR',
        unitOfMeasure: 'hrs',
        maxUnitsPerTime: 5,
        standardRate: 65,
        overtimeRate: 97.5,
        calendars: [calendar.id],
      },
    }),
    prisma.resource.create({
      data: {
        projectId: project.id,
        code: 'EQP-001',
        name: 'Excavator',
        type: 'EQUIPMENT',
        unitOfMeasure: 'hrs',
        maxUnitsPerTime: 2,
        standardRate: 120,
        calendars: [calendar.id],
      },
    }),
    prisma.resource.create({
      data: {
        projectId: project.id,
        code: 'EQP-002',
        name: 'Crane',
        type: 'EQUIPMENT',
        unitOfMeasure: 'hrs',
        maxUnitsPerTime: 1,
        standardRate: 250,
        calendars: [calendar.id],
      },
    }),
    prisma.resource.create({
      data: {
        projectId: project.id,
        code: 'MAT-001',
        name: 'Concrete (cubic yard)',
        type: 'MATERIAL',
        unitOfMeasure: 'cy',
        maxUnitsPerTime: 100,
        standardRate: 130,
        calendars: [calendar.id],
      },
    }),
    prisma.resource.create({
      data: {
        projectId: project.id,
        code: 'MAT-002',
        name: 'Rebar (ton)',
        type: 'MATERIAL',
        unitOfMeasure: 'ton',
        maxUnitsPerTime: 50,
        standardRate: 800,
        calendars: [calendar.id],
      },
    }),
  ]);

  console.log('✅ Created resources');

  // Create roles
  await Promise.all([
    prisma.role.create({
      data: {
        projectId: project.id,
        code: 'PM',
        name: 'Project Manager',
        standardRate: 120,
        color: '#3b82f6',
      },
    }),
    prisma.role.create({
      data: {
        projectId: project.id,
        code: 'SUPER',
        name: 'Superintendent',
        standardRate: 95,
        color: '#10b981',
      },
    }),
    prisma.role.create({
      data: {
        projectId: project.id,
        code: 'ENG',
        name: 'Field Engineer',
        standardRate: 85,
        color: '#f59e0b',
      },
    }),
  ]);

  console.log('✅ Created roles');

  console.log('🎉 Seeding completed successfully!');
}

main()
  .catch((e) => {
    console.error('❌ Seeding failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });