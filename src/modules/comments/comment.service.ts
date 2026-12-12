import { type Request, type Response, type NextFunction, response } from 'express'
import { Types, type Model } from "mongoose"
import { AppError } from '../../common/utils/errorHandeling.js'
import { s3Service } from '../../common/middleware/service/s3bucket.service.js'
import { successResponse } from '../../common/utils/successResponse.js'
import userModel, { type IUser } from '../../DB/models/user.model.js'
import postModel, { type IPost } from '../../DB/models/post.model.js'
import redisConnection from '../../DB/redis.connection.js'
import { randomUUID } from "crypto"
import notificationService from '../../common/middleware/service/notification.service.js'
import type { IComment } from '../../DB/models/comment.model.js'
import commentModel from '../../DB/models/comment.model.js'
import { PostAvailability } from '../../common/utils/post.availability.js'
import { AllowComment } from '../../common/enum/post.enum.js'
import type { HydratedDocument } from 'mongoose'
import NotificationModel, { type INotification } from '../../DB/models/notification.model.js'
import { NotificationType } from '../../common/enum/notification.js'



class CommentService {
    private readonly _userModel: Model<IUser> = userModel
    private readonly _postModel: Model<IPost> = postModel
    private readonly _commentModel: Model<IComment> = commentModel
    private readonly _notificationModel: Model<INotification> = NotificationModel
    private readonly s3Service = new s3Service()

    constructor() {
    }

    createComment = successResponse(
        async (req: Request, res: Response, next: NextFunction) => {
            let { content, tags, postId } = req.body
            const post = await this._postModel.findOne({

                _id: new Types.ObjectId(postId),
                $or: [...PostAvailability(req)],
                allowComment: AllowComment.allow
            })
            if (!post) throw new AppError("post not found or you cannot comment", 404)

            let mentions: Types.ObjectId[] = []
            let fcmTokens: string[] = []

            if (tags?.length) {
                const users = await this._userModel.find({
                    _id: { $in: tags }
                })
                if (users.length !== tags.length) {
                    throw new AppError("some of tag id not exist", 405)
                }
                for (const user of users) {
                    if (req.user._id.toString() == user.id) throw new AppError("you canot tag your self", 404)
                    const tokens = await redisConnection.getFCMs({ userId: user._id })
                    fcmTokens.push(...tokens)
                    mentions.push(user._id)
                }
            }
            const folderId = randomUUID()
            let keys: string[] = []
            if (req.files?.length) {
                keys = await this.s3Service.uploadFiles({
                    files: req.files as Express.Multer.File[],
                    path: `user/${req.user._id}/posts/${post.folderId}/comments/${folderId}`
                }) as string[]
            }
            const comment = await this._commentModel.create({
                content,
                tags: mentions,
                createBy: req.user._id,
                folderId,
                attachments: keys,
                postId: post._id
            })
            if (!comment) {
                await this.s3Service.deleteFiles(keys)
                throw new AppError("faild to create post", 404)
            }
            if (!post.createBy.equals(req.user._id)) {
                await this._notificationModel.create({
                    recipient: post.createBy,
                    sender: req.user._id,
                    type: NotificationType.comment,
                    postId: post._id,
                    commentId: comment._id,
                    message: `${req.user.fName} commented on your post`,
                })
            }

            if (fcmTokens?.length) {
                await notificationService.sendNotifications({
                    tokens: fcmTokens,
                    data: {
                        title: `${req.user.fName} tag you on post`,
                        body: "you have new tag on post "
                    }
                })
            }
            return {
                status: 201,
                data: comment
            }
        }
    )
    createReplyComment = successResponse(
        async (req: Request, res: Response, next: NextFunction) => {
            let { content, tags, postId } = req.body
            const { commentId } = req.params
            if (typeof commentId !== "string" || !Types.ObjectId.isValid(commentId)) {
                throw new AppError("invalid comment id", 400)
            }
            const comment = await this._commentModel
                .findOne({ _id: new Types.ObjectId(commentId) })
                .populate<{ postId: HydratedDocument<IPost> }>({
                    path: "postId",
                    match: {
                        allowComment: AllowComment.allow,
                        $or: [...PostAvailability(req)]
                    }
                })

            if (!comment?.postId) throw new AppError("post not found or you cannot comment", 404)

            const post = comment.postId

            let mentions: Types.ObjectId[] = []
            let fcmTokens: string[] = []

            if (tags?.length) {
                const users = await this._userModel.find({
                    _id: { $in: tags }
                })
                if (users.length !== tags.length) {
                    throw new AppError("some of tag id not exist", 405)
                }
                for (const user of users) {
                    if (req.user._id.toString() == user.id) throw new AppError("you canot tag your self", 404)
                    const tokens = await redisConnection.getFCMs({ userId: user._id })
                    fcmTokens.push(...tokens)
                    mentions.push(user._id)
                }
            }
            const folderId = randomUUID()
            let keys: string[] = []
            if (req.files?.length) {
                keys = await this.s3Service.uploadFiles({
                    files: req.files as Express.Multer.File[],
                    path: `user/${req.user._id}/posts/${post.folderId}/comments/${folderId}`
                }) as string[]
            }
            const Reply = await this._commentModel.create({
                content,
                tags: mentions,
                createBy: req.user._id,
                folderId,
                attachments: keys,
                postId: post._id,
                commentId: comment._id
            })
            if (!Reply) {
                await this.s3Service.deleteFiles(keys)
                throw new AppError("faild to create post", 404)
            }
            if (!comment.createBy.equals(req.user._id)) {
                await this._notificationModel.create({
                    recipient: comment.createBy,
                    sender: req.user._id,
                    type: NotificationType.reply,
                    postId: post._id,
                    commentId: Reply._id,
                    message: `${req.user.fName} replied to your comment`,
                })
            }

            if (fcmTokens?.length) {
                await notificationService.sendNotifications({
                    tokens: fcmTokens,
                    data: {
                        title: `${req.user.fName} tag you on post`,
                        body: "you have new tag on post "
                    }
                })
            }
            return {
                status: 201,
                data: comment
            }
        }
    )
    updateComment = successResponse(async (req: Request, res: Response, next: NextFunction) => {
        const commentId = req.params.commentId as string
        const comment = await this._commentModel.findOneAndUpdate(
            { _id: new Types.ObjectId(commentId), createBy: req.user._id },
            { content: req.body.content },
            { new: true }
        )
        if (!comment) throw new AppError("comment not found or not yours", 404)
        return { status: 200, data: comment }
    })
    deleteComment = successResponse(async (req: Request, res: Response, next: NextFunction) => {
        const commentId = req.params.commentId as string
        if (!Types.ObjectId.isValid(commentId)) throw new AppError("invalid comment id", 400)

        const comment = await this._commentModel
            .findById(new Types.ObjectId(commentId))
            .populate<{ postId: HydratedDocument<IPost> }>("postId")
        if (!comment) throw new AppError("comment not found", 404)

        const isCommentOwner = comment.createBy.equals(req.user._id)
        const isPostOwner = comment.postId.createBy.equals(req.user._id)
        if (!isCommentOwner && !isPostOwner) throw new AppError("you are not allowed to delete this comment", 403)

        const replyIds = await this._commentModel.find({ commentId: comment._id }).distinct("_id")
        const ids = [comment._id, ...replyIds]

        await Promise.all([
            this._commentModel.deleteMany({ _id: { $in: ids } }),
            this._notificationModel.deleteMany({ commentId: { $in: ids } }),
        ])

        return { status: 200, data: { message: "comment deleted" } }
    })



}

export default new CommentService()