import * as migration_20261206_073546_initial_schema from './20261206_073546_initial_schema';
import * as migration_20261206_092431_app_appearance from './20261206_092431_app_appearance';
import * as migration_20261207_140250_tasks_reported_to from './20261207_140250_tasks_reported_to';
import * as migration_20261207_141341_tasks_type from './20261207_141341_tasks_type';
import * as migration_20261207_145418_notifications_new_joinee from './20261207_145418_notifications_new_joinee';
import * as migration_20261212_144853 from './20261212_144853';
import * as migration_20261213_144653_update_work_tracker_constraints from './20261213_144653_update_work_tracker_constraints';
import * as migration_20261217_194717_notifications_task_status_changed from './20261217_194717_notifications_task_status_changed';

export const migrations = [
  {
    up: migration_20261206_073546_initial_schema.up,
    down: migration_20261206_073546_initial_schema.down,
    name: '20261206_073546_initial_schema',
  },
  {
    up: migration_20261206_092431_app_appearance.up,
    down: migration_20261206_092431_app_appearance.down,
    name: '20261206_092431_app_appearance',
  },
  {
    up: migration_20261207_140250_tasks_reported_to.up,
    down: migration_20261207_140250_tasks_reported_to.down,
    name: '20261207_140250_tasks_reported_to',
  },
  {
    up: migration_20261207_141341_tasks_type.up,
    down: migration_20261207_141341_tasks_type.down,
    name: '20261207_141341_tasks_type',
  },
  {
    up: migration_20261207_145418_notifications_new_joinee.up,
    down: migration_20261207_145418_notifications_new_joinee.down,
    name: '20261207_145418_notifications_new_joinee',
  },
  {
    up: migration_20261212_144853.up,
    down: migration_20261212_144853.down,
    name: '20261212_144853',
  },
  {
    up: migration_20261213_144653_update_work_tracker_constraints.up,
    down: migration_20261213_144653_update_work_tracker_constraints.down,
    name: '20261213_144653_update_work_tracker_constraints',
  },
  {
    up: migration_20261217_194717_notifications_task_status_changed.up,
    down: migration_20261217_194717_notifications_task_status_changed.down,
    name: '20261217_194717_notifications_task_status_changed'
  },
];
