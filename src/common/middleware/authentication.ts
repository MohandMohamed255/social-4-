import type { Request, Response, NextFunction } from "express"
import jwt, { type JwtPayload } from "jsonwebtoken"
import userModel from "../../DB/models/user.model.js"
import RedisService from "../../DB/redis.connection.js"
import { AppError } from "../utils/errorHandeling.js"

const verifyToken = async (token: string) => {
    let verify: JwtPayload
    try {
        verify = jwt.verify(token, "mohand3mk") as JwtPayload
    } catch {
        throw new AppError("Invalid or expired token", 401)
    }
    if (!verify.id) throw new AppError("Invalid token", 400)

    const user = await userModel.findOne({ email: verify.email } as any)
    if (!user) throw new AppError("User not found", 404)

    if (!user.isConfirmed) throw new AppError("Please confirm your email", 400)

    if (user.changeCredentialAt && user.changeCredentialAt.getTime() > verify.iat! * 1000) {
        throw new AppError("Token expired, you should signin again", 400)
    }

    const revokedTTL = await RedisService.ttl(`revoke_token:${user._id}::${verify.jti}`)
    if (revokedTTL !== undefined && revokedTTL > 0) {
        throw new AppError("Token expired from this device, you should signin again", 400)
    }

    return { user, verify }
}

export const authentication = async (req: Request, res: Response, next: NextFunction) => {
    const token = req.headers.token
    if (!token || typeof token !== "string") {
        throw new AppError("Token not exists", 400)
    }

    const { user, verify } = await verifyToken(token)
    ;(req as any).user = user
    ;(req as any).verify = verify
    next()
}

export const optionalAuthentication = async (req: Request, res: Response, next: NextFunction) => {
    const token = typeof req.headers.token === "string" ? req.headers.token.trim() : ""
    if (!token) {
        ;(req as any).user = null
        ;(req as any).verify = null
        return next()
    }

    const { user, verify } = await verifyToken(token)
    ;(req as any).user = user
    ;(req as any).verify = verify
    next()
}