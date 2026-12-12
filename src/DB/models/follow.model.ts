import mongoose, { type Model, type Types } from "mongoose"

export enum FollowStatus {
    pending = "pending",
    accepted = "accepted"
}

export interface IFollow {
    follower: Types.ObjectId
    following: Types.ObjectId
    status: FollowStatus
}

const followSchema = new mongoose.Schema<IFollow>({
    follower: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    following: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    status: { type: String, enum: Object.values(FollowStatus), default: FollowStatus.accepted }
}, { timestamps: true })

// يمنع تكرار نفس المتابعة
followSchema.index({ follower: 1, following: 1 }, { unique: true })

const followModel: Model<IFollow> =
    (mongoose.models.Follow as Model<IFollow>) || mongoose.model<IFollow>("Follow", followSchema)

export default followModel