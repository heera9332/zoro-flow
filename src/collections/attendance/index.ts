import type { CollectionConfig } from 'payload'
import { Attendance as AttendanceSchema } from './schema'

export const Attendance: CollectionConfig = {
  ...AttendanceSchema,
}
