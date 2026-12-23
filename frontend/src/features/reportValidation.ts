import type { Draft } from "./reportDraft"

export const limits = {
  title: [5, 120],
  description: [10, 800],
  conditions: [1, 400],
  steps: [12, 1500],
} as const

export type TextField = keyof typeof limits
const required = {
  title: "Enter a defect title.",
  description: "Describe the issue and its impact.",
  module: "Select the affected module.",
  environment: "Select the device you tested on.",
  severity: "Select the severity.",
  priority: "Select the priority.",
  conditions: "Enter the starting conditions or type None.",
  steps: "Enter the steps to reproduce the defect.",
  expected: "Select the expected result.",
} satisfies Record<keyof Draft, string>

export function validateReport(draft: Draft) {
  const errors: Partial<Record<keyof Draft, string>> = {}
  for (const key of Object.keys(required) as (keyof Draft)[]) {
    const value = draft[key].trim()
    if (!value) {
      errors[key] = required[key]
    } else if (key in limits) {
      const [min, max] = limits[key as TextField]
      // PostgreSQL length counts Unicode code points. HTML maxlength uses UTF-16 units.
      if (Array.from(value).length < min)
        errors[key] = "Use at least " + min + " characters, excluding spaces at the ends."
      else if (draft[key].length > max)
        errors[key] = "Shorten this field to " + max + " characters."
    }
  }
  return errors
}
