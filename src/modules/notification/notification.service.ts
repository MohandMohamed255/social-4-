import { type Request, type Response, type NextFunction } from 'express'
import { Types, type Model } from "mongoose"
import { AppError } from '../../common/utils/errorHandeling.js'
import { successResponse } from '../../common/utils/successResponse.js'
import NotificationModel, { type INotification } from '../../DB/models/notification.model.js'

class NotificationService {
    private readonly _notificationModel: Model<INotification> = NotificationModel

    constructor() { }

    getNotifications = successResponse(
        async (req: Request, res: Response, next: NextFunction) => {
            const page = Math.max(Number(req.query.page) || 1, 1)
            const limit = Math.min(Number(req.query.limit) || 20, 50)

            const [notifications, unreadCount, total] = await Promise.all([
                this._notificationModel
                    .find({ recipient: req.user._id })
                    .sort({ createdAt: -1 })
                    .skip((page - 1) * limit)
                    .limit(limit)
                    .populate("sender", "fName lName profileImage")
                    .lean(),
                this._notificationModel.countDocuments({ recipient: req.user._id, isRead: false }),
                this._notificationModel.countDocuments({ recipient: req.user._id })
            ])

            return {
                status: 200,
                data: { notifications, unreadCount, page, limit, total }
            }
        }
    )

    markAsRead = successResponse(
        async (req: Request, res: Response, next: NextFunction) => {
            const id = req.params.id as string

            const notification = await this._notificationModel.findOneAndUpdate(
                { _id: new Types.ObjectId(id), recipient: req.user._id },
                { isRead: true },
                { new: true }
            )
            if (!notification) throw new AppError("notification not found", 404)

            return { status: 200, data: notification }
        }
    )

    markAllAsRead = successResponse(
        async (req: Request, res: Response, next: NextFunction) => {
            const result = await this._notificationModel.updateMany(
                { recipient: req.user._id, isRead: false },
                { isRead: true }
            )
            return { status: 200, data: { modifiedCount: result.modifiedCount } }
        }
    )

    deleteNotification = successResponse(
        async (req: Request, res: Response, next: NextFunction) => {
            const id = req.params.id as string

            const result = await this._notificationModel.deleteOne({
                _id: new Types.ObjectId(id),
                recipient: req.user._id
            })
            if (!result.deletedCount) throw new AppError("notification not found", 404)

            return { status: 200, data: { message: "notification deleted" } }
        }
    )
}

export default new NotificationService()