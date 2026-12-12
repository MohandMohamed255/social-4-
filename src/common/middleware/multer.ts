import multer from "multer"
import type { FileFilterCallback, StorageEngine } from "multer"
import { randomUUID } from "crypto"
import fs from "node:fs"
import { tmpdir } from "node:os"
import { resolve } from "node:path"
import type { Request } from "express"
import { AppError } from "../utils/errorHandeling.js"

interface MulterLocalOptions {
    customPath?: string
    customType?: string[]
}

export const multerLocal = ({
    customPath = "General",
    customType = []
}: MulterLocalOptions = {}): multer.Multer => {

    const fullPath: string = `uploads/${customPath}`
    if (!fs.existsSync(fullPath)) {
        fs.mkdirSync(fullPath, { recursive: true })
    }
    // ممكن نخليه يخزن ف ال memory by > multer.memoryStorage()
    const storage: StorageEngine = multer.diskStorage({
        destination: (req: Request, file: Express.Multer.File, cb) => {
            cb(null, fullPath)
            // destination:tmpdir()
        },
        filename: (req: Request, file: Express.Multer.File, cb) => {
            cb(null, randomUUID() + "_" + file.originalname)
        }
    })

    function fileFilter(
        req: Request,
        file: Express.Multer.File,
        cb: FileFilterCallback
    ): void {
        if (customType.length > 0 && !customType.includes(file.mimetype)) {
            cb(new AppError(`invalid file`,404))
        } else {
            cb(null, true)
        }
    }

    const upload = multer({ storage, fileFilter })
    return upload
}