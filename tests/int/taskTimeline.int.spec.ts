import { describe, expect, it } from 'vitest'
import { DEFAULT_TASK_COLUMNS } from '@/collections/tasks/constants'
import {
  mapTasksToTimelineData,
  type TimelineTaskRecord,
} from '@/collections/tasks/components/timelineMapper'

describe('Task Timeline Mapper (Bryntum Calendar)', () => {
  it('maps tasks with start/due dates to assignee swimlanes and separates unscheduled tasks', () => {
    const tasks: TimelineTaskRecord[] = [
      {
        id: 1,
        title: 'Design API Schema',
        status: { id: 1, slug: 'in-progress', name: 'In Progress' },
        priority: 'high',
        startDate: '2026-12-07T09:00:00.000Z',
        dueDate: '2026-12-09T17:00:00.000Z',
        assignee: { id: 10, displayName: 'Sarah Chen', email: 'pm@zoroflow.com' },
        project: { id: 100, title: 'ZoroFlow Core' },
      },
      {
        id: 2,
        title: 'Deploy Hotfix',
        status: { id: 2, slug: 'todo', name: 'To Do' },
        priority: 'urgent',
        dueDate: '2026-12-10T12:00:00.000Z',
        assignee: null,
      },
      {
        id: 3,
        title: 'Completed Migration',
        status: { id: 3, slug: 'completed', name: 'Completed' },
        priority: 'low',
        startDate: '2026-12-05T08:00:00.000Z',
        dueDate: '2026-12-05T08:00:00.000Z',
        assignee: { id: 11, displayName: 'Alex Rivera', email: 'dev@zoroflow.com' },
      },
      {
        id: 4,
        title: 'Backlog Idea',
        status: { id: 2, slug: 'todo', name: 'To Do' },
        priority: 'medium',
        assignee: { id: 11, displayName: 'Alex Rivera', email: 'dev@zoroflow.com' },
      },
    ]

    const result = mapTasksToTimelineData(tasks, DEFAULT_TASK_COLUMNS)

    // Resources sorted alphabetically with Unassigned last
    expect(result.resources.map((r) => r.name)).toEqual([
      'Alex Rivera',
      'Sarah Chen',
      'Unassigned',
    ])

    // 3 scheduled events, 1 unscheduled task
    expect(result.events).toHaveLength(3)
    expect(result.unscheduledTasks.map((t) => t.id)).toEqual([4])

    const designEvent = result.events.find((e) => e.id === 1)!
    expect(designEvent.resourceId).toBe('10')
    expect(designEvent.eventColor).toBe('orange')
    expect(designEvent.allDay).toBe(false)
    expect(designEvent.projectName).toBe('ZoroFlow Core')

    const hotfixEvent = result.events.find((e) => e.id === 2)!
    expect(hotfixEvent.resourceId).toBe('unassigned')
    expect(hotfixEvent.eventColor).toBe('red')
    expect(hotfixEvent.allDay).toBe(true)

    const completedEvent = result.events.find((e) => e.id === 3)!
    expect(completedEvent.eventColor).toBe('teal')
    expect(completedEvent.allDay).toBe(true)
  })
})
