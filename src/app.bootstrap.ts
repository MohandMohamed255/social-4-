import {PORT} from './config/config.service.js'
import express  from 'express'
import cors from 'cors'
import helmet from 'helmet'
import {rateLimit} from "express-rate-limit"
import type {Request , Response , NextFunction }  from 'express'
import authRouter from './modules/auth/auth.controller.js'
import Connection_DB from './DB/connectiondb.js'
import { GlobalErrorHandlng , AppError } from './common/utils/errorHandeling.js'
import  RedisService  from './DB/redis.connection.js'
import { s3Service } from './common/middleware/service/s3bucket.service.js'
import { pipeline } from "stream/promises"
import notificationService from './common/middleware/service/notification.service.js'
import postRouter from './modules/posts/post.controller.js'
import commentRouter from './modules/comments/comment.controller.js'
import { GraphQLInt, GraphQLNonNull, GraphQLObjectType, GraphQLSchema, GraphQLString } from 'graphql'
import { createHandler } from 'graphql-http/lib/use/http';
import notificationRouter from './modules/notification/notification.controller.js'
const app : express.Application=express();
const port = PORT
const limiter=rateLimit({
    windowMs:60*5*1000,
    limit:20,
    message:{
        success:false,
        message:"Too many requestes "
    }
})


const bootstrap=async()=>{
    const users=[
        {id:1,name:"Mohand",age:22,gender:"male"},
        {id:2,name:"seyam",age:24,gender:"male"},
        {id:3,name:"bassem",age:25,gender:"male"},
        {id:4,name:"khaled",age:21,gender:"male"},
    ]
    const schema=new GraphQLSchema({
        query:new GraphQLObjectType({
            name:"RootQueryType",
            fields:{
                hello:{
                    type: GraphQLString ,
                    resolve() {
                        return "Hello World"
                    }
                },
                hi:{
                    type:GraphQLString,
                    resolve(){
                        return "hi"
                    }
                },
                getUser:{
                    type: new GraphQLObjectType({
                        name:"Names",
                        fields:{
                            id:{type:GraphQLInt},
                            name:{type:GraphQLString},
                            age:{type:GraphQLInt},
                            gender:{type:GraphQLString}
                        }
                    }),
                    description:"this api to get users",
                    args:{
                        id:{type:new GraphQLNonNull(GraphQLInt)}
                    },
                    resolve:(parent,args)=>{
                        const {id}=args
                        return users.find(user=>user.id==id)

                    }
                }
            }
        })
    })
    app.use('/graphql', createHandler({ schema }));
    app.use(express.json())
    app.use(cors(),helmet(),limiter)
    
    app.get('/',(req: Request,res :Response ,next :NextFunction)=>{
        // res.send('Hello Hn')
        return res.status(200).json({message:"welcome on my app 😘 "})
    })
    await Connection_DB()
    await RedisService.connect()


    app.post('/send-notification', async (req: Request,res :Response ,next :NextFunction)=>{
        // console.log(req.body);
        await notificationService.sendNotification({
            token:req.body.token,
            data:{
                title:"EZ work",
                body:"b3d m3ana"
            }
        })
        
    })


    app.get("/upload",async (req: Request, res: Response, next: NextFunction) => {
        const {folderName}=req.query as {folderName:string}
        const data = await new s3Service().getFiles(folderName)
        res.status(200).json({data})
    })
    app.get("/delete", async (req: Request, res: Response, next: NextFunction) => {
        const {key} = req.query as {key:string}
        const data=await new s3Service().deleteFile(key)

        res.status(200).json({data})
    })
    app.delete("/delete", async (req: Request, res: Response, next: NextFunction) => {
        const {keys} = req.body as {keys:string}
        const data=await new s3Service().deleteFile(keys)

        res.status(200).json({data})
    })

    app.get("/upload/pre-signed/*path", async (req: Request, res: Response, next: NextFunction) => {
    const { path } = req.params as { path: string[] }
    const Key = path.join("/")
    const { download } = req.query as { download?: string }
    const url = await new s3Service().getPreSignedUrl({ Key, download })
    res.status(200).json({ url })
    })

    

    app.get("/upload/*path", async (req: Request, res: Response, next: NextFunction) => {
    const { path } = req.params as { path: string[] }
    const Key = path.join("/")
    const { download } = req.query
    const result = await new s3Service().getFile(Key)
    const stream = result.Body as NodeJS.ReadableStream
    res.setHeader("Content-type", result.ContentType!)
    res.setHeader("cross-origin-resource-policy", "cross-origin")
    if (download && download == "true") {
        res.setHeader("Content-Disposition", `attachment; filename="${path[path.length - 1]}"`)
    }
    await pipeline(stream, res)
    })


    
    
    
    

    app.use("/auth",authRouter)
    app.use("/posts",postRouter)
    app.use("/comments",commentRouter)
    app.use("/notifications",notificationRouter)

    

    app.use("{/*demo}",(req: Request,res :Response ,next :NextFunction)=>{
        throw new AppError(`URL :${req.originalUrl} with method ${req.method} not exsist`, 404)
    })
    
    app.use(GlobalErrorHandlng)

    app.listen(port,()=>{
        console.log(`Example app lis on port ${port}`);
        
    })

}

export default bootstrap