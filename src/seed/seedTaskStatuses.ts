import type { Payload } from 'payload'
import { DEFAULT_TASK_COLUMNS } from '@/collections/tasks/constants'

export async function seedTaskStatuses(
  payload: Payload
): Promise<Record<string, string | number>> {
  const resultDocs: Record<string, string | number> = {}

  for (const col of DEFAULT_TASK_COLUMNS) {
    const existing = await payload.find({
      collection: 'task-statuses',
      where: {
        slug: {
          equals: col.value,
        },
      },
      depth: 0,
      limit: 1,
      overrideAccess: true,
    })

    if (existing.docs.length > 0) {
      const existingDoc = existing.docs[0]
      if (!existingDoc.isSystem) {
        await payload.update({
          collection: 'task-statuses',
          id: existingDoc.id,
          data: {
            isSystem: true,
          },
          overrideAccess: true,
        })
      }
      resultDocs[col.value] = existingDoc.id
      continue
    }

    const created = await payload.create({
      collection: 'task-statuses',
      data: {
        name: col.label,
        slug: col.value,
        order: col.order,
        isVisible: col.visible,
        color: col.color,
        isSystem: true,
      },
      overrideAccess: true,
    })
    resultDocs[col.value] = created.id
  }

  return resultDocs
}
