import * as migration_20261206_073546_initial_schema from './20261206_073546_initial_schema';
import * as migration_20261206_092431_app_appearance from './20261206_092431_app_appearance';

export const migrations = [
  {
    up: migration_20261206_073546_initial_schema.up,
    down: migration_20261206_073546_initial_schema.down,
    name: '20261206_073546_initial_schema',
  },
  {
    up: migration_20261206_092431_app_appearance.up,
    down: migration_20261206_092431_app_appearance.down,
    name: '20261206_092431_app_appearance'
  },
];
