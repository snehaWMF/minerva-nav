/**
 * The three arms of the minmin A/B/C experiment. The arm lives in `?arm=` so a
 * link opens straight into one; the facilitator switches it from the control
 * panel.
 */
export type Arm = 'control' | 'v1' | 'v2'

export interface ArmInfo {
  value: Arm
  label: string
  description: string
}

export const ARMS: ArmInfo[] = [
  {
    value: 'control',
    label: 'Control',
    description: 'Minerva as live in production today (logged out)',
  },
  {
    value: 'v1',
    label: 'Treatment A — minmin v1',
    description: 'Minerva header; title row with save, edit, languages and discussions',
  },
  {
    value: 'v2',
    label: 'Treatment B — minmin v2',
    description: 'Minimal header with search field; quality and share chips',
  },
]

export const DEFAULT_ARM: Arm = 'control'

export function isArm(value: unknown): value is Arm {
  return ARMS.some((arm) => arm.value === value)
}
