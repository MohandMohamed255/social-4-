import { Router } from "express";
import CS from './comment.service.js'
import * as CV from './comment.validation.js'
import { Validation } from "../../common/middleware/validation.js";
import { multerLocal } from "../../common/middleware/multer.js";
import { authentication } from "../../common/middleware/authentication.js";

const commentRouter=Router()

commentRouter.post("/",
    authentication,
    multerLocal({}).array("attachments",5),
    Validation(CV.createCommentSchema),
    CS.createComment
)
commentRouter.post("/:commentId/reply",
    authentication,
    multerLocal({}).array("attachments",5),
    Validation(CV.createCommentSchema),
    CS.createReplyComment
)
commentRouter.patch("/:commentId",
    authentication,
    Validation(CV.updateCommentSchema),
    CS.updateComment
)
commentRouter.delete("/:commentId",
    authentication,
    Validation(CV.commentIdSchema),
    CS.deleteComment
)




export default commentRouter