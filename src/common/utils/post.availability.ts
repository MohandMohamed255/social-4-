import type { Request } from "express";
import { Availabilty } from "../enum/post.enum.js";

export const PostAvailability=(req:Request)=>{
    return [
        { availability: Availabilty.global },
         { availability: Availabilty.forme, createBy: req.user._id },
             { availability: Availabilty.friends, createBy: { $in: [...(req.user.friends || []), req.user._id] } },
                {tags:{$in:[req.user._id]}}
    ]
}