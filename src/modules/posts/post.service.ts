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
import { Availabilty } from '../../common/enum/post.enum.js'
import type { IComment } from '../../DB/models/comment.model.js'
import commentModel from '../../DB/models/comment.model.js'
import type { INotification } from '../../DB/models/notification.model.js'
import NotificationModel from '../../DB/models/notification.model.js'
import { NotificationType } from '../../common/enum/notification.js'



class PostService {
    private readonly _userModel: Model<IUser> = userModel
    private readonly _postModel: Model<IPost> = postModel
    private readonly _commentModel: Model<IComment> = commentModel
    private readonly _notificationModel: Model<INotification> = NotificationModel

    private readonly s3Service = new s3Service()

    constructor() {

    }

    createPost = successResponse(
        async (req: Request, res: Response, next: NextFunction) => {
            let { content, allowComment, tags, availability } = req.body

            let mentions: Types.ObjectId[] = []
            let fcmTokens: string[] = []

            if (tags?.length) {
                const users = await this._userModel.find({
                    _id: { $in: tags }
                    // filter:{
                    //     _id:{$in:tags.map((id:string)=>new Types.ObjectId(id))}
                    // }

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
                    path: `user/${req.user._id}/posts/${folderId}`
                }) as string[]
            }
            const post = await this._postModel.create({
                content,
                allowComment,
                tags: mentions,
                availability,
                createBy: req.user._id,
                folderId,
                attachments: keys
            })
            if (!post) {
                await this.s3Service.deleteFiles(keys)
                throw new AppError("faild to create post", 404)
            }
            if (availability !== Availabilty.forme) {
                const friendIds: Types.ObjectId[] = (req.user.friends || []).filter(
                    (id: Types.ObjectId) => !mentions.some(m => m.equals(id))   
                )
                if (friendIds.length) {
                    await this._notificationModel.insertMany(friendIds.map(friendId => ({
                        recipient: friendId,
                        sender: req.user._id,
                        type: NotificationType.newPost,
                        postId: post._id,
                        message: `${req.user.fName} added a new post`,
                    })))
                }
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
                data: post
            }
        }
    )
    updatePost = successResponse(
        async (req: Request, res: Response, next: NextFunction) => {
            let { content, allowComment, tags, availability, removeTags, removeFiles } = req.body
            const { postId } = req.params

            const post = await this._postModel.findOne({
                filter: {
                    _id: postId,
                    createdBy: req.user._id
                }
            })

            if (!post) {
                throw new AppError("post not found or notAuth", 400)
            }
            if (removeFiles?.length) {
                const validFiles = removeFiles.filter((file: string) => {
                    return !post.attachments.includes(file)
                })
                if (validFiles.length) throw new AppError("some keys not exist", 403)
                await this.s3Service.deleteFiles(removeFiles)
                post.attachments = post.attachments.filter((key: string) => {
                    return !removeFiles.includes(key)
                })
            }

            const updatedTags = new Set(post.tags.map(id => id.toString()))
            removeTags?.forEach((element: string) => {
                updatedTags.delete(element)
            });

            let fcmTokens: string[] = []

            if (tags?.length) {
                const users = await this._userModel.find({
                    _id: { $in: tags }
                    // filter:{
                    //     _id:{$in:tags.map((id:string)=>new Types.ObjectId(id))}
                    // }

                })

                if (users.length !== tags.length) {
                    throw new AppError("some of tag id not exist", 405)
                }

                for (const user of users) {
                    if (req.user._id.toString() == user.id) throw new AppError("you canot tag your self", 404)
                    const tokens = await redisConnection.getFCMs({ userId: user._id })
                    fcmTokens.push(...tokens)
                    updatedTags.add(user._id.toString())
                }
            }

            post.tags = [...updatedTags].map((id) => Types.ObjectId.createFromHexString(id))

            if (req.files?.length) {
                let keys = await this.s3Service.uploadFiles({
                    files: req.files as Express.Multer.File[],
                    path: `user/${req.user._id}/posts/${post.folderId}`
                }) as string[]
                post.attachments.push(...keys)
            }

            if (availability != undefined) post.availability = availability
            if (allowComment != undefined) post.allowComment = allowComment
            if (content != undefined) post.content = content

            if (fcmTokens?.length) {
                await notificationService.sendNotifications({
                    tokens: fcmTokens,
                    data: {
                        title: `${req.user.fName} tag you on post`,
                        body: "you have new tag on post "
                    }
                })
            }

            await post.save()
            return {
                status: 200,
                data: post
            }
        }
    )

    getPosts = successResponse(
        async (req: Request, res: Response, next: NextFunction) => {
            const userId = req.user._id
            const posts = await this._postModel.find({
                $or: [
                    { availability: Availabilty.global },
                    { availability: Availabilty.forme, createBy: userId },
                    { availability: Availabilty.friends, createBy: { $in: [...(req.user.friends) || [], req.user._id] } },
                    { tags: { $in: [req.user._id] } }

                ]
            }
            ).populate([{
                path: "comments",
                match: {
                    commentId: { $exists: false }
                },
                populate: [{
                    path: "replies"
                }]
            }])

            // let docs=[]
            // for (const post of posts){
            //     const comments=await this._commentModel.find({
            //         postId:post._id,
            //         commentId:{$exists:false}
            //     })
            //     // post.comments=comments
            //     docs.push({...post.toObject(),comments})
            // }
            // let {page=1,limit=2}=req.query as {page:string,limit:string}
            // page=Number(page) || 1
            // limit=Number(limit) ||2

            // if(page<0) page =1
            // if(limit !=2 || limit<0) limit =2

            // const skip=(page-1)*limit

            // const post=await this._postModel.find({},null,{limit,skip})


            return {
                data: posts,
                status: 200
            }

        })

    // likePost=successResponse(
    //     async(req : Request , res:Response , next :NextFunction)=>{
    //         const {postId}=req.params ;
    //         const post = await this._postModel.findOne({
    //             filter:{
    //                 _id:postId
    //             }
    //         })
    //         if(!post)throw new AppError("post is not found",404)
    //             const isLike=post.likes.some((id)=>id.toString()==req.user._id.toString())
    //         const updateQuery=isLike?
    //         {$pull:{likes:req.user._id}} 
    //         : {$addToSet:{likes:req.user._id}}
    //         const data=await this._postModel.findOneAndUpdate({
    //             filter:{_id:postId},
    //             update:updateQuery
    //         })
    //         return {
    //             message:isLike? "unlike":"like",
    //             data,
    //             statusCode:200
    //         }
    //     }
    // )

    likePost = successResponse(
        async (req: Request, res: Response, next: NextFunction) => {
            const postId = req.params.postId as string
            const userId = new Types.ObjectId(req.user._id)

            if (!Types.ObjectId.isValid(postId)) {
                throw new AppError("invalid post id", 400)
            }

            const visible = {
                _id: new Types.ObjectId(postId),
                $or: [
                    { availability: Availabilty.global },
                    { availability: Availabilty.forme, createBy: userId },
                    { availability: Availabilty.friends, createBy: { $in: [...(req.user.friends || []), userId] } },
                ]
            }

            let post = await this._postModel
                .findOneAndUpdate(
                    { ...visible, likes: userId },
                    { $pull: { likes: userId } },
                    { new: true }
                )
                .populate("likes", "fName lName profileImage")
                .lean()

            let liked = false

            if (!post) {
                post = await this._postModel
                    .findOneAndUpdate(
                        visible,
                        { $addToSet: { likes: userId } },
                        { new: true }
                    )
                    .populate("likes", "fName lName profileImage")
                    .lean()

                if (!post) {
                    throw new AppError("post not found", 404)
                }
                liked = true
            }

            return {
                data: {
                    post,
                    liked,
                    likesCount: post.likes.length,
                },
                status: 200
            }
        }
    )
}

export default new PostService()