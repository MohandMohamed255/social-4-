import * as z from "zod";
import { AllowComment,Availabilty } from "../../common/enum/post.enum.js";
import { generalRules } from "../../common/utils/genralRule.js";

export const createPostSchema = {
  body: z.strictObject({
    content: z.string().min(1).trim().optional(),
    attachments: z.array(generalRules.file).optional(),
    allowComment: z.enum(AllowComment).default(AllowComment.allow),
    availability: z.enum(Availabilty).default(Availabilty.global),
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
export const updatePostSchema = {
  body: z.strictObject({
    content: z.string().min(1).trim().optional(),
    attachments: z.array(generalRules.file).optional(),
    allowComment: z.enum(AllowComment).default(AllowComment.allow),
    availability: z.enum(Availabilty).default(Availabilty.global),
    tags: z.array(generalRules.id).optional(),
    removeFiles:z.array(z.string()).optional(),
    removeTags:z.array(generalRules.id).optional()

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
export const likePostSchema = {
    params: z.strictObject({
        postId: z.string().regex(/^[0-9a-fA-F]{24}$/, "invalid post id")
    })
}