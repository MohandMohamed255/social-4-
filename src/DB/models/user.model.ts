import mongoose, { type Model } from "mongoose";
import { Hash } from "../../common/middleware/security/hash.js";
import { AppError } from "../../common/utils/errorHandeling.js";
import EmailService from "../../common/middleware/service/send.email.js";
import { emailTempled } from "../../common/utils/email.temal.js";
import RedisService from "../redis.connection.js";
import { Types } from "mongoose";

enum User_Gender {
    male = "male",
    female = "female"
}
enum Role {
    admin = "admin",
    user = "user"
}
// انقلهم لملف ال enum 


export interface IUser {
    fName: string;
    lName: string;
    email: string;
    password: string;
    age: number;
    role?: Role;
    phone: string;
    gender?: User_Gender;
    isConfirmed?: boolean;
    profileImage?: string;
    bio?: string;
    isPrivate?: boolean;
    changeCredentialAt?: Date;
    friends: Types.ObjectId[];
}

const userSchema = new mongoose.Schema<IUser>({
    fName: { type: String, required: true, minLength: 3, maxLength: 15, trim: true },
    lName: { type: String, required: true, minLength: 3, maxLength: 15, trim: true },
    email: { type: String, required: true, trim: true, unique: true },
    password: { type: String, required: true, trim: true },
    age: { type: Number, min: 18, trim: true },
    role: { type: String, trim: true, default: Role.user },
    gender: { type: String, enum: [User_Gender.male, User_Gender.female], default: User_Gender.male },
    phone: String,
    isConfirmed: { type: Boolean, default: false },
    profileImage: String,
    bio: { type: String, trim: true, maxLength: 150 },
    isPrivate: { type: Boolean, default: false },
    changeCredentialAt: Date,
    friends: [{ type: Types.ObjectId, ref: "User" }]

}, {
    timestamps: true,
    strictQuery: true
})
userSchema.pre("save", async function () {
    console.log("====saved successfully=====");
    console.log(this);
    this.password = await Hash(this.password)


})
userSchema.post("save", async function (doc) {
    try {
        const otp: string = await EmailService.generate_otp()
        const otpHash: string = await Hash(otp)

        await RedisService.setValue({ key: `otp::${doc.email}`, value: otpHash, ttl: 60 * 4 })
        await RedisService.setValue({ key: `otp::max::${doc.email}`, value: 1, ttl: 60 * 4 })

        const sent = await EmailService.sendEmail({
            to: doc.email,
            subject: "Confirm email",
            html: emailTempled(otp)
        })
        console.log("email sent:", sent)
    } catch (error) {
        console.log("post save email failed:", error)
    }
})
userSchema.pre("validate", async function () {
    console.log("===== pre validate successflly ==== ");
    console.log(this);
    if (this.age < 20) throw new AppError("pre validate is here", 404)

})





const userModel: Model<IUser> = mongoose.models.User as Model<IUser> || mongoose.model<IUser>("User", userSchema)

export default userModel