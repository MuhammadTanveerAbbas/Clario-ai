/**
 * Toolkit tools: the UI task id (hyphenated) maps to the database tool name
 * (underscored) used by toolkit_results. Shared by the API route and the UI so
 * they can never drift apart.
 */

export const TOOLKIT_TASKS = {
  'angle-finder': 'angle_finder',
  'bio-builder': 'bio_builder',
  'hook-generator': 'hook_generator',
  repurposer: 'repurposer',
  'image-prompt': 'image_prompt',
} as const

export type ToolkitTask = keyof typeof TOOLKIT_TASKS

export function isToolkitTask(value: string): value is ToolkitTask {
  return Object.prototype.hasOwnProperty.call(TOOLKIT_TASKS, value)
}
