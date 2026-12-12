
import mongoose, { Types, type Model } from "mongoose"
import { NotificationType } from "../../common/enum/notification.js"


export interface INotification {
    _id: Types.ObjectId
    recipient: Types.ObjectId      
    sender: Types.ObjectId         
    type: NotificationType
    postId: Types.ObjectId
    commentId?: Types.ObjectId
    message: string
    isRead: boolean
    createdAt: Date
}

const NotificationSchema = new mongoose.Schema<INotification>({
    recipient: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    sender: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    type: { type: String, enum: Object.values(NotificationType), required: true },
    postId: { type: mongoose.Schema.Types.ObjectId, ref: "Post", required: true, index: true },
    commentId: { type: mongoose.Schema.Types.ObjectId, ref: "Comment" },
    message: { type: String, required: true },
    isRead: { type: Boolean, default: false },
}, { timestamps: true, strictQuery: true })

NotificationSchema.index({ recipient: 1, createdAt: -1 })

const NotificationModel: Model<INotification> =
    (mongoose.models.Notification as Model<INotification>) ||
    mongoose.model<INotification>("Notification", NotificationSchema)

export default NotificationModel