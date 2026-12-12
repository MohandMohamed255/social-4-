import { Router } from "express";
import PS from './post.service.js'
import * as PV from './post.validation.js'
import { Validation } from "../../common/middleware/validation.js";
import { multerLocal } from "../../common/middleware/multer.js";
import { authentication } from "../../common/middleware/authentication.js";

const postRouter=Router()

postRouter.post("/",
    authentication,
    multerLocal({}).array("attachments",5),
    Validation(PV.createPostSchema),
    PS.createPost
)
postRouter.patch("/:postId",
    authentication,
    multerLocal({}).array("attachments",5),
    Validation(PV.updatePostSchema),
    PS.updatePost
)

postRouter.get("/",
    authentication,
    PS.getPosts
)

postRouter.put("/:postId/like",
    authentication,
    Validation(PV.likePostSchema),
    PS.likePost
)



export default postRouter