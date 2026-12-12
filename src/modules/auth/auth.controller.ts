import { Router } from "express";
import AS from "./auth.service.js"
import { Validation } from "../../common/middleware/validation.js";
import { confirmEmailSchema, refreshtokenSchema, signinSchema, signupSchema } from "./auth.validat.js";
import { authentication } from "../../common/middleware/authentication.js";
import { multerLocal } from "../../common/middleware/multer.js";
const authRouter=Router()

authRouter.post("/signup",Validation(signupSchema),AS.signUp)
authRouter.get("/signin",Validation(signinSchema),AS.signin)
authRouter.patch("/confirmEmail",Validation(confirmEmailSchema),AS.confirmEmail)
authRouter.get("/refresh-token",Validation(refreshtokenSchema),AS.refreshToken)
authRouter.patch("/forget-password",AS.fPassword)
authRouter.patch("/rest-password",AS.resetPassword)
authRouter.get("/profile",authentication,AS.getProfile)
authRouter.post("/upload",multerLocal({}).single("attachment"),AS.uploadFile)
authRouter.post("/upload-url",multerLocal({}).single("attachment"),AS.uploadFileURL)

authRouter.post("/test",authentication,multerLocal({}).single("attachment"),AS.test)

authRouter.patch("/privacy", authentication, AS.updatePrivacy)
authRouter.get("/search",authentication,AS.searchUsers)
authRouter.get("/suggest",authentication,AS.getSuggestions)
authRouter.get("/:id",AS.getUserById)
authRouter.post("/:id/follow", authentication, AS.follow)
authRouter.delete("/:id/follow", authentication, AS.unfollow)





export default authRouter