import { Router } from "express"
import notificationService from "./notification.service.js"
import { authentication } from "../../common/middleware/authentication.js"
import * as NV from "./notification.validation.js"
import { Validation } from "../../common/middleware/validation.js"

const notificationRouter = Router()

notificationRouter.use(authentication)

notificationRouter.get("/", Validation(NV.getNotificationsSchema), notificationService.getNotifications)
notificationRouter.patch("/read-all", notificationService.markAllAsRead)          // لازم قبل /:id/read
notificationRouter.patch("/:id/read", Validation(NV.notificationIdSchema), notificationService.markAsRead)
notificationRouter.delete("/:id", Validation(NV.notificationIdSchema), notificationService.deleteNotification)

export default notificationRouter