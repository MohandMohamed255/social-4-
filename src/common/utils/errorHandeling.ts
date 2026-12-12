import type {Request , Response , NextFunction }  from 'express'


export class AppError extends Error {
            constructor(public message : any , public statusCode : number) {
                super(message)
                this.statusCode = statusCode || 500
            }
        }


export const GlobalErrorHandlng =(err:Error,req :Request, res:Response , next :NextFunction)=>{
        const statusCode=err["cause"] as unknown as number || 500
        res.status(statusCode).json({
            message:err.message,
            stack:err.stack,
            statusCode
        })
    }

    