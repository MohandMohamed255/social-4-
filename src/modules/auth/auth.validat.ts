import { Types } from "mongoose"
import * as z from "zod"



export const signupSchema={
    body:z.strictObject({
        fName:z.string().min(3,"The first name must be more than or equal 3 letters").max(15).trim(),
        lName:z.string().min(3,"The first name must be more than or equal 3 letters").max(15).trim(),
        email:z.string().email(),
        age:z.number(),
        password:z.string().regex(/^(?=.*[A-Za-z])(?=.*\d)[A-Za-z\d]/),
        cPassword:z.string().regex(/^(?=.*[A-Za-z])(?=.*\d)[A-Za-z\d]/),
        gender:z.enum(['male','female']),
        phone:z.string().regex(/^[0-9]{11}$/),
        bio:z.string(),
        friends: z.array(z.string().refine(Types.ObjectId.isValid)).optional()
        
    }).refine((val)=>{
        return val.password === val.cPassword
    },{
        message:"Password and confirm Password must be the same ",
        path:["cPassword"],
    })

}

export const signinSchema={
    body:z.strictObject({
        email:z.string().email(),
        password:z.string()
    })
}

export const confirmEmailSchema={
    body:z.strictObject({
        email:z.string().email(),
        otp:z.string().regex(/^[0-9]{4}$/)
    })
}
export const refreshtokenSchema = {
    headers: z.looseObject({
        authorization: z.string().min(10)
    })
}

// there is method called superRefine ((val,ctx)=>{})