import z from "zod"
import { Types } from "mongoose"

const objectId = z.string().refine((val) => Types.ObjectId.isValid(val), { message: "invalid id" })

export const notificationIdSchema = {
    params: z.strictObject({
        id: objectId
    })
}

export const getNotificationsSchema = {
    query: z.strictObject({
        page: z.coerce.number().int().min(1).optional(),
        limit: z.coerce.number().int().min(1).max(50).optional()
    })
}