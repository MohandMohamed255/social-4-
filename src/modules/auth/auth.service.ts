import type {Request , Response , NextFunction }  from 'express'
import userModel, { type IUser } from '../../DB/models/user.model.js'
import type { Model } from "mongoose"
import { AppError } from '../../common/utils/errorHandeling.js'
import { signupSchema } from './auth.validat.js'
import type { HydratedDocument } from 'mongoose'
import  EmailService  from '../../common/middleware/service/send.email.js'
import followModel, { FollowStatus } from "../../DB/models/follow.model.js"
import { Compare, Hash } from '../../common/middleware/security/hash.js'
import { eventEmitter } from '../../common/utils/event.js'
import { emailTempled } from '../../common/utils/email.temal.js'
import  RedisService  from '../../DB/redis.connection.js'
import {randomUUID} from "crypto"
import jwt, { type JwtPayload } from "jsonwebtoken"
import { s3Service } from '../../common/middleware/service/s3bucket.service.js'
import { ACCESS_SECRET, REFRESH_SECRET } from '../../config/config.service.js'
import { successResponse } from '../../common/utils/successResponse.js'

// export const signup=async(req : Request , res : Response , next : NextFunction)=>{

// }

class AuthService {
    private readonly _userModel:Model<IUser>=userModel
    private readonly _followModel = followModel
    private readonly s3Service=new s3Service()
    constructor(){}
    signUp=async(req : Request , res:Response , next :NextFunction)=>{
        let {fName,lName,email,password,phone,gender,age,bio}:IUser = req.body
             const emailExists=await this._userModel.findOne({email} as any)
                 if(emailExists) throw new AppError("Email is already exists", 409)
                    const user=await this._userModel.create({
                        fName,
                        lName,
                        email,
                        password,
                        age,
                        phone,
                        bio
                    } as IUser)
        return res.status(201).json({message:"Done",user})
    }
    // ===========================================================================================

    signin = async (req: Request, res: Response, next: NextFunction) => {
    const { email, password }: IUser = req.body

    const blockTTL = await RedisService.ttl(`signin::block::${email}`)
    if (blockTTL !== undefined && blockTTL > 0) {
        throw new AppError(`Too many attempted fails. Try again after ${blockTTL} sec`, 429)
    }

    const user = await this._userModel.findOne({ email } as any)

    if (!user || !(await Compare(password, user.password))) {
        const attempts = (await RedisService.incr(`signin::max::${email}`)) ?? 0

        if (attempts === 1) {
            await RedisService.expire(`signin::max::${email}`, 60 * 15)
        }
        if (attempts >= 5) {
            await RedisService.setValue({
                key: `signin::block::${email}`,
                value: "1",
                ttl: 60 * 5
            })
            await RedisService.deleteKey(`signin::max::${email}`)
            throw new AppError("You reached the maximum login attempts. You are blocked for 5 minutes", 429)
        }

        throw new AppError("Invalid email or password", 400)
    }

    if (!user.isConfirmed) {
        throw new AppError("Please confirm your email", 400)
    }

    await RedisService.deleteKey(`signin::max::${email}`)

    const tokenId: string = randomUUID()
    const access_token: string = jwt.sign(
        { id: user._id, email: user.email },
        ACCESS_SECRET as string,
        { expiresIn: 60 * 5, issuer: "http://localhost:3000", jwtid: tokenId }
    )
    const refresh_token: string = jwt.sign(
        { id: user._id, email: user.email },
        REFRESH_SECRET as string,
        { expiresIn: "1d", jwtid: tokenId }
    )

    return res.status(200).json({ message: "Done", tokens: { access_token, refresh_token } })
}
    // ===========================================================================================

    confirmEmail=async (req: Request, res: Response, next: NextFunction) => {
        let {email ,otp}:{email:string,otp:string}=req.body
        const otpValue:string |null =await RedisService.getvalue(`otp::${email}`)
        if(!otpValue) throw new AppError("OTP Expire",413)
        if(!(await Compare(otp,otpValue))) throw new AppError(`Invaild OTP`,409)
        
            const user=await this._userModel.findOneAndUpdate(
                {email,isConfirmed:false},
                {isConfirmed:true}
            )
            if(!user) {
                throw new AppError(`User not exsist or already confirmed`,400)
            }
             await RedisService.deleteKey(`otp::${email}`)

             return res.status(200).json({ message: "Your email has been confirmed successfully" })
    }
    // ===========================================================================================
    refreshToken=async (req: Request, res: Response, next: NextFunction) => {
        let {authorization}=req.headers;
        if(!authorization) throw new AppError(`Invalid token`,401)
        let decoded:JwtPayload
            try{
                decoded = jwt.verify(authorization, "3mkmohand") as JwtPayload
            } catch {
                throw new AppError("Invalid or expired token", 401)
            }
            if (!decoded.id) {
                throw new AppError("Invalid token", 401)
                }
            const user = await this._userModel.findOne({ _id: decoded.id } as any)
                if (!user) {
               throw new AppError("User not found", 404)
                    }

             const access_token: string = jwt.sign(
                { id: user._id, email: user.email },
               "mohand3mk",
               { expiresIn: 60 * 2, issuer: "http://localhost:3000" }
    )

    return res.status(200).json({ message: "Done", tokens: { access_token } })
    }
    // ===========================================================================================
        fPassword = async (req: Request, res: Response, next: NextFunction) => {
         const { email }: { email: string } = req.body
         const user = await this._userModel.findOne({ email, isConfirmed: true } as any)
            if (!user) {
                return res.status(200).json({ message: "Done" })
            }
             const otp: string = await EmailService.generate_otp()
            const otpHash: string = await Hash(otp)
            await RedisService.setValue({ key: `otp::forget::${email}`, value: otpHash, ttl: 60 * 4 })
        await EmailService.sendEmail({ 
            to:email,
            subject:"Forget Password",
            html:emailTempled(otp)
        })

        return res.status(200).json({ message: "Done" })
}
    // ===========================================================================================
    resetPassword = async (req: Request, res: Response, next: NextFunction) => {
    const { email, code, password }: { email: string, code: string, password: string } = req.body

    const otpValue: string | null = await RedisService.getvalue(`otp::forget::${email}`)
    if (!otpValue) {
        throw new AppError("OTP expire", 400)
    }

    if (!(await Compare(String(code), otpValue))) {
        throw new AppError("Invalid OTP", 400)
    }

    const user = await this._userModel.findOneAndUpdate(
        { email, isConfirmed: true } as any,
        {
            password: await Hash(password),
            changeCredentialAt: new Date()
        }
    )
    if (!user) {
        throw new AppError("User doesn't exist", 404)
    }

    await RedisService.deleteKey(`otp::forget::${email}`)

    return res.status(200).json({ message: "Your password has been updated" })
}
    // ===========================================================================================
        getProfile = async (req: Request, res: Response, next: NextFunction) => {
        const { password, ...safeUser } = (req as any).user.toObject()

        return res.status(200).json({ message: "Done", user: safeUser })
    }
    // ===========================================================================================
    getUserById = async (req: Request, res: Response, next: NextFunction) => {
        const { id } = req.params

        const user = await this._userModel
            .findById(id)
            .select("fName lName age gender bio profileImage isPrivate")
        if (!user) throw new AppError("User not found", 404)

        return res.status(200).json({ message: "Done", user })
    }

    // ===========================================================================================
    follow = async (req: Request, res: Response, next: NextFunction) => {
    const id = String(req.params.id)
    const me = (req as any).user

    if (String(me._id) === id) {
        throw new AppError("You can't follow yourself", 400)
    }

    const target = await this._userModel.findById(id)
    if (!target) throw new AppError("User not found", 404)

    const exists = await this._followModel.findOne({ follower: me._id, following: id })
    if (exists) throw new AppError("Already following (or request pending)", 409)

    const status = target.isPrivate ? FollowStatus.pending : FollowStatus.accepted
    await this._followModel.create({ follower: me._id, following: id, status })

    return res.status(201).json({
        message: status === FollowStatus.pending ? "Follow request sent" : "Followed successfully"
    })
}

unfollow = async (req: Request, res: Response, next: NextFunction) => {
    const id = String(req.params.id)
    const me = (req as any).user

    const deleted = await this._followModel.findOneAndDelete({ follower: me._id, following: id })
    if (!deleted) throw new AppError("You are not following this user", 400)

    return res.status(200).json({ message: "Unfollowed successfully" })
}
// ===================================================================================
searchUsers = async (req: Request, res: Response, next: NextFunction) => {
    const me = (req as any).user
    const q = String(req.query.q ?? "").trim()
    const page = Math.max(Number(req.query.page) || 1, 1)
    const limit = Math.min(Math.max(Number(req.query.limit) || 10, 1), 50)

    if (!q) throw new AppError("Search query is required", 400)


    const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
    const regex = new RegExp(escaped, "i")

    const filter = {
        _id: { $ne: me._id },
        isConfirmed: true,
        $or: [{ fName: regex }, { lName: regex }]
    }

    const [users, total] = await Promise.all([
        this._userModel
            .find(filter as any)
            .select("fName lName profileImage bio isPrivate")
            .skip((page - 1) * limit)
            .limit(limit),
        this._userModel.countDocuments(filter as any)
    ])

    return res.status(200).json({
        message: "Done",
        page,
        limit,
        total,
        users
    })
}
// ===================================================================================
getSuggestions = async (req: Request, res: Response, next: NextFunction) => {
    const me = (req as any).user
    const limit = Math.min(Math.max(Number(req.query.limit) || 10, 1), 50)


    const myFollowing = await this._followModel.find({ follower: me._id } as any).select("following")
    const followingIds = myFollowing.map(f => f.following)


    const fof = await this._followModel.aggregate([
        { $match: { follower: { $in: followingIds }, status: FollowStatus.accepted } },
        { $group: { _id: "$following", mutuals: { $sum: 1 } } },
        { $match: { _id: { $nin: [...followingIds, me._id] } } },
        { $sort: { mutuals: -1 } },
        { $limit: limit }
    ])

    let ids = fof.map(f => f._id)

    if (ids.length < limit) {
        const extra = await this._userModel
            .find({
                _id: { $nin: [...followingIds, me._id, ...ids] },
                isConfirmed: true
            } as any)
            .sort({ createdAt: -1 })
            .limit(limit - ids.length)
            .select("_id")
        ids = [...ids, ...extra.map(u => u._id)]

    }

    const users = await this._userModel
        .find({ _id: { $in: ids } } as any)
        .select("fName lName profileImage bio isPrivate")

    return res.status(200).json({ message: "Done", users })
}
// =====================================================================================
updatePrivacy = async (req: Request, res: Response, next: NextFunction) => {
    const { isPrivate }: { isPrivate: boolean } = req.body
    const me = (req as any).user

    if (typeof isPrivate !== "boolean") {
        throw new AppError("isPrivate must be true or false", 400)
    }

    await this._userModel.findByIdAndUpdate(me._id, { isPrivate })

    if (!isPrivate) {
        await this._followModel.updateMany(
            { following: me._id, status: FollowStatus.pending } as any,
            { status: FollowStatus.accepted }
        )
    }

    return res.status(200).json({ message: `Account is now ${isPrivate ? "private" : "public"}` })
}
// =====================================================================================
uploadFile=async (req: Request, res: Response, next: NextFunction) =>{
    const key =await this.s3Service.uploadFile({
        file:req.file!,
        path:"users"

    })
    res.status(201).json({message:"done",key})
}
// =====================================================================================
uploadFileURL=async (req: Request, res: Response, next: NextFunction) =>{
    const {fileName,ContentType}=req.body
    
    const key =await this.s3Service.createPreSignedUrl({
        path:"attachment",
        fileName,
        ContentType
    })
    res.status(201).json({message:"done",key})
}
// =====================================================================================
test=successResponse(async (req: Request, res: Response, next: NextFunction) =>{
    const {fileName,ContentType}=req.body
    
    const {Key,url} =await this.s3Service.createPreSignedUrl({
        path:"attachment",
        fileName,
        ContentType
    })
    req.user.profileImage=Key
    await req.user.save()
    return {data:url}
})
}
export default new AuthService()