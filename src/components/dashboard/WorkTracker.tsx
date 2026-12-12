'use client'
import './WorkTracker.scss'
import { Button } from '@payloadcms/ui'
import { useState } from 'react'

export const WorkTracker = () => {
  const [working, setWorking] = useState(false)

  return (
    <div className="work-tracker">
      <h2 className="dashboard-summary__heading">Work Tracker</h2>

      <div className="work-tracker__card">
        <div className="work-tracker__info">
          <p className="work-tracker__label">Today's Attendance</p>

          <h3 className="work-tracker__status">
            {working ? 'Working' : 'Not Signed In'}
          </h3>
        </div>

        <Button
          buttonStyle={working ? 'secondary' : 'primary'}
          onClick={() => setWorking(!working)}
        >
          {working ? 'Sign Out' : 'Sign In'}
        </Button>
      </div>
    </div>
  )
}