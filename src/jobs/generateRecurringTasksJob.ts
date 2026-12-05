import type { TaskConfig } from 'payload'
import { runScheduledTaskSeriesGeneration } from '@/services/taskSeriesService'

export const generateRecurringTasksJob: TaskConfig<'generateRecurringTasks'> = {
  slug: 'generateRecurringTasks',
  label: 'Generate Scheduled Recurring Tasks',
  inputSchema: [
    {
      name: 'asOfDate',
      type: 'text',
    },
  ],
  outputSchema: [
    {
      name: 'processedSeries',
      type: 'number',
      required: true,
    },
    {
      name: 'createdTasks',
      type: 'number',
      required: true,
    },
  ],
  schedule: [
    {
      cron: '0 * * * *',
      queue: 'default',
    },
  ],
  handler: async ({ input, req }) => {
    const asOfDate =
      input?.asOfDate && !Number.isNaN(new Date(input.asOfDate).getTime())
        ? new Date(input.asOfDate)
        : new Date()

    const result = await runScheduledTaskSeriesGeneration({
      payload: req.payload,
      req,
      asOfDate,
    })

    return {
      output: result,
    }
  },
}
