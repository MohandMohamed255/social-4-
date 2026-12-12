import * as z from "zod";
import { generalRules } from "../../common/utils/genralRule.js";
import { Types } from "mongoose";

export const createCommentSchema = {
  body: z.strictObject({
    content: z.string().min(1).trim().optional(),
    attachments: z.array(generalRules.file).optional(),
    postId: generalRules.id,
    commentId: generalRules.id.optional(),
    tags: z.array(generalRules.id).optional()

  })
    .superRefine((args, ctx) => {
      if (!args.content && !args.attachments?.length) {
        ctx.addIssue({
          code: "custom",
          message: "content is required",
          origin: ["content"]
        });
      }

      if (args?.tags?.length) {
        const uniqueTags = new Set(args.tags)
        if (args.tags.length !== uniqueTags.size) {
          ctx.addIssue({
            code: "custom",
            message: "Duplicate on tags id",
            origin: ["tags"]
          });
        }
      }

    })
}
export const updateCommentSchema = {
  params: z.strictObject({
    commentId: generalRules.id
  }),
  body: z.strictObject({
    content: z.string().min(1).trim()
  })
}
export const commentIdSchema = {
  params: z.strictObject({
    commentId: generalRules.id
  })
}