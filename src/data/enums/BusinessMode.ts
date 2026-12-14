export enum BusinessMode {
  PHYSICAL = 'Físico',
  VIRTUAL = 'Virtual',
  PHYSICAL_AND_VIRTUAL = 'Físico y virtual',
}

export const businessModeToDatabase = {
  [BusinessMode.PHYSICAL]: 'PHYSICAL',
  [BusinessMode.VIRTUAL]: 'VIRTUAL',
  [BusinessMode.PHYSICAL_AND_VIRTUAL]: 'PHYSICAL_AND_VIRTUAL',
} as const

export const databaseToBusinessMode = {
  PHYSICAL: BusinessMode.PHYSICAL,
  VIRTUAL: BusinessMode.VIRTUAL,
  PHYSICAL_AND_VIRTUAL: BusinessMode.PHYSICAL_AND_VIRTUAL,
} as const
