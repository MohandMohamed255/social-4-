import mongoose, { Types, type Model } from "mongoose"
import { AllowComment, Availabilty } from "../../common/enum/post.enum.js"



export interface IPost {
    _id:Types.ObjectId
    content:string,
    attachments:string[],
    createBy:Types.ObjectId,
    folderId:string,
    tags:Types.ObjectId[],
    likes:Types.ObjectId[],
    allowComment?:AllowComment,
    availability?:Availabilty
}

const PostSchema=new mongoose.Schema<IPost>({
    
    content:{
        type:String,
        required:function(this:IPost){
            return !this?.attachments?.length
        }
    },
    attachments:[String],
    folderId:{type:String,trim:true},
    createBy:{type:Types.ObjectId,ref:"User"},
    tags:[{type:Types.ObjectId,ref:"User"}],
    likes:[{type:Types.ObjectId,ref:"User"}],
    allowComment:{type:String,enum:AllowComment,default:AllowComment.allow},
    availability:{type:String,enum:Availabilty,default:Availabilty.global}

},{
    timestamps:true,
    strictQuery:true,
    toJSON:{virtuals:true},
    toObject:{virtuals:true},
})

PostSchema.virtual("comments",{
    ref:"Comment",
    localField:"_id",
    foreignField:"postId"
})

const PostModel: Model<IPost> =
    (mongoose.models.Post as Model<IPost>) || mongoose.model<IPost>("Post", PostSchema)

export default PostModel