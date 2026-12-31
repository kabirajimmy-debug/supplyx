import { z } from "zod"

export const createTaskSchema = z.object({ description: z.string().min(1, "Please enter a task description.") })

export const updateTaskSchema = z.object({
  completed: z.boolean().optional(),
  notes: z.string().optional(),
})
