
import type { Endpoint, PayloadRequest } from 'payload'

const getWorkDate = (date: Date) => {
  const parts = new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date)

  const values = Object.fromEntries(
    parts.map(({ type, value }) => [type, value]),
  )

  // yyyy-mm-dd
  return `${values.year}-${values.month}-${values.day}`
}

const withTransaction = async <T>(
  req: PayloadRequest,
  callback: (transactionReq: { transactionID: string }) => Promise<T>,
): Promise<T> => {
  const transactionID = await req.payload.db.beginTransaction()

  if (transactionID == null) {
    throw new Error('Database transactions are not enabled.')
  }

  try {
    const result = await callback({ transactionID })

    await req.payload.db.commitTransaction(transactionID)

    return result
  } catch (error) {
    await req.payload.db.rollbackTransaction(transactionID)
    throw error
  }
}

export const workTrackerEndpoints: Endpoint[] = [
  {
    path: '/work-tracker/sign-in',
    method: 'post',
    handler: async (req) => {
      if (!req.user) {
        return Response.json(
          { message: 'Unauthorized' },
          { status: 401 },
        )
      }

      try {
        const result = await withTransaction(req, async (transactionReq) => {
          const employeeId = req.user!.id
          const now = new Date()
          const workDate = getWorkDate(now)

          const activeSession = await req.payload.find({
            collection: 'work-sessions',
            where: {
              and: [
                { employee: { equals: employeeId } },
                { status: { equals: 'active' } },
              ],
            },
            limit: 1,
            pagination: false,
            overrideAccess: true,
            req: transactionReq,
          })

          if (activeSession.docs.length > 0) {
            throw new Error('You already have an active session.')
          }

          let attendance = await req.payload.find({
            collection: 'attendance',
            where: {
              and: [
                { employee: { equals: employeeId } },
                { workDate: { equals: workDate } },
              ],
            },
            limit: 1,
            pagination: false,
            overrideAccess: true,
            req: transactionReq,
          })

          let attendanceId: string | number

          if (attendance.docs.length === 0) {
            const created = await req.payload.create({
              collection: 'attendance',
              data: {
                employee: employeeId,
                workDate,
                status: 'present',
                firstSignIn: now.toISOString(),
                totalWorkingMinutes: 0,
              },
              overrideAccess: true,
              req: transactionReq,
            })

            attendanceId = created.id
          } else {
            const existing = attendance.docs[0]
            attendanceId = existing.id

            if (!existing.firstSignIn) {
              await req.payload.update({
                collection: 'attendance',
                id: existing.id,
                data: {
                  firstSignIn: now.toISOString(),
                  status: 'present',
                },
                overrideAccess: true,
                req: transactionReq,
              })
            }
          }

          const session = await req.payload.create({
            collection: 'work-sessions',
            data: {
              employee: employeeId,
              attendance: attendanceId,
              signInAt: now.toISOString(),
              status: 'active',
            },
            overrideAccess: true,
            req: transactionReq,
          })

          return {
            attendanceId,
            sessionId: session.id,
            signInAt: now.toISOString(),
            workDate,
          }
        })

        return Response.json({
          success: true,
          message: 'Signed in successfully.',
          data: result,
        })
      } catch (error) {
        return Response.json(
          {
            success: false,
            message: error instanceof Error ? error.message : 'Sign-in failed.',
          },
          { status: 400 },
        )
      }
    },
  },
  {
    path: '/work-tracker/sign-off',
    method: 'post',
    handler: async (req) => {
      if (!req.user) {
        return Response.json(
          { message: 'Unauthorized' },
          { status: 401 },
        )
      }

      try {
        const result = await withTransaction(req, async (transactionReq) => {
          const employeeId = req.user!.id
          const now = new Date()

          const activeSession = await req.payload.find({
            collection: 'work-sessions',
            where: {
              and: [
                { employee: { equals: employeeId } },
                { status: { equals: 'active' } },
              ],
            },
            limit: 1,
            pagination: false,
            overrideAccess: true,
            req: transactionReq,
          })

          const session = activeSession.docs[0]

          if (!session) {
            throw new Error('No active session found.')
          }

          const signInTime = new Date(session.signInAt).getTime()
          const signOutTime = now.getTime()

          if (signOutTime <= signInTime) {
            throw new Error('Invalid session duration.')
          }

          await req.payload.update({
            collection: 'work-sessions',
            id: session.id,
            data: {
              signOutAt: now.toISOString(),
              status: 'completed',
            },
            overrideAccess: true,
            req: transactionReq,
          })

          const completedSessions = await req.payload.find({
            collection: 'work-sessions',
            where: {
              and: [
                { attendance: { equals: session.attendance } },
                { status: { equals: 'completed' } },
              ],
            },
            limit: 1000,
            pagination: false,
            overrideAccess: true,
            req: transactionReq,
          })

          const totalWorkingMinutes = completedSessions.docs.reduce(
            (total, item) => {
              if (!item.signInAt || !item.signOutAt) return total

              const duration =
                new Date(item.signOutAt).getTime() -
                new Date(item.signInAt).getTime()

              return total + Math.max(0, Math.floor(duration / 60000))
            },
            0,
          )

          await req.payload.update({
            collection: 'attendance',
            id: session.attendance,
            data: {
              lastSignOut: now.toISOString(),
              totalWorkingMinutes,
            },
            overrideAccess: true,
            req: transactionReq,
          })

          return {
            sessionId: session.id,
            signOutAt: now.toISOString(),
            totalWorkingMinutes,
          }
        })

        return Response.json({
          success: true,
          message: 'Signed off successfully.',
          data: result,
        })
      } catch (error) {
        return Response.json(
          {
            success: false,
            message: error instanceof Error ? error.message : 'Sign-off failed.',
          },
          { status: 400 },
        )
      }
    },
  },
]
