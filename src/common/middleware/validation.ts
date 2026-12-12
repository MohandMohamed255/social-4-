import type { Request, Response, NextFunction } from 'express'
import type { ZodType } from 'zod'
import { AppError } from '../utils/errorHandeling.js'

type ReqType = keyof Request
type SchemaType = Partial<Record<ReqType, ZodType>>

export const Validation = (schema: SchemaType) => {
    return async (req: Request, res: Response, next: NextFunction) => {

        const ResultError: string[] = []

        if (req.file) req.body.attachment = req.file
        if (req.files) req.body.attachments = req.files

        for (const key of Object.keys(schema) as ReqType[]) {
            if (!schema[key]) continue

            const result = schema[key].safeParse(req[key])
            if (!result.success) {
                ResultError.push(
                    ...result.error.issues.map(
                        (issue) => `${String(key)}${issue.path.length ? "." + issue.path.join(".") : ""}: ${issue.message}`
                    )
                )
            }
        }

        if (ResultError.length > 0) {
            throw new AppError(ResultError.join(", "), 400)
        }

        next()
    }
}