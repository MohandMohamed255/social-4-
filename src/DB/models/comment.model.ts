import mongoose, { Types ,type Model} from "mongoose"




export interface IComment {
    content:string,
    attachments:string[],
    createBy:Types.ObjectId,
    postId:Types.ObjectId,
    commentId:Types.ObjectId,
    folderId:string,
    tags:Types.ObjectId[],
    likes:Types.ObjectId[]
}

const CommentSchema=new mongoose.Schema<IComment>({
    content:{
        type:String,
        required:function(this:IComment){
            return !this?.attachments?.length
        }
    },
    attachments:[String],
    folderId:{type:String,trim:true},
    createBy:{type:Types.ObjectId,ref:"User" ,required:true},
    postId:{type:Types.ObjectId,ref:"Post",required:true},
    commentId:{type:Types.ObjectId,ref:"Comment"},
    tags:[{type:Types.ObjectId,ref:"User"}],
    likes:[{type:Types.ObjectId,ref:"User"}]

},{
    timestamps:true,
    strictQuery:true,
    toJSON:{virtuals:true},
    toObject:{virtuals:true}
})

CommentSchema.virtual("replies",{
    ref:"Comment",
    localField:"_id",
    foreignField:"commentId"
})


const commentModel:Model<IComment> =  mongoose.models.Comment as Model<IComment> || mongoose.model<IComment>("Comment",CommentSchema)

export default commentModel