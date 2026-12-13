import type { CollectionConfig } from 'payload'
import { attendanceHooks } from './hooks'
import { Attendance as AttendanceSchema } from './schema'

export const Attendance: CollectionConfig = {
  ...AttendanceSchema,
  hooks: attendanceHooks,
}
