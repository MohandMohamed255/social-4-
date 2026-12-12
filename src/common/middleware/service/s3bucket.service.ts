import { ObjectCannedACL, PutObjectCommand, S3Client ,GetObjectCommand, ListObjectsCommand, DeleteObjectsCommand, DeleteObjectCommand} from "@aws-sdk/client-s3";
import { Upload } from "@aws-sdk/lib-storage";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner"
import { randomUUID } from "crypto"
import { createReadStream } from "node:fs"
import { AWS_ACCESSIDKEY, AWS_SECERTACCESSIDKEY } from "../../../config/config.service.js";




export class s3Service {
    private readonly client:S3Client
     constructor() {
        this.client=new S3Client({
            region:"eu-north-1" ,
            credentials:{
                accessKeyId:AWS_ACCESSIDKEY!,
                secretAccessKey:AWS_SECERTACCESSIDKEY!
            }
        })


     }

     async uploadLargeFile(
        {ACL=ObjectCannedACL.private,path="General",file}
        :
        {ACL?:ObjectCannedACL,path?:string,file:Express.Multer.File}){
            // حجم فايلات كبير 
        const command=new Upload({
            client:this.client,
            params:{
             Bucket:"aws-mohand255-308374654904-eu-north-1-an",
            ACL,
            Key:`social_media_app/${path}/${randomUUID()}___${file.originalname}`,
            Body:createReadStream(file.path),
            ContentType:file.mimetype
            }
        })
       const result = await command.done()
        return result
     }
     async uploadFiles(
        {ACL=ObjectCannedACL.private,path="General",files,isLarge= false}
        :
        {ACL?:ObjectCannedACL,path?:string,files:Express.Multer.File[],isLarge?:boolean}){
        let keys
        if(isLarge){
            keys=await Promise.all(files.map((file)=>{
            return this.uploadLargeFile({file,path,ACL})
        }))
        }else {
            keys=await Promise.all(files.map((file)=>{
            return this.uploadFile({file,path,ACL})
        }))
        }
        return keys
     }
     async uploadFile(
        {ACL=ObjectCannedACL.private,path="General",file}
        :
        {ACL?:ObjectCannedACL,path?:string,file:Express.Multer.File}){
        const command=new PutObjectCommand({
            Bucket:"aws-mohand255-308374654904-eu-north-1-an",
            ACL,
            Key:`social_media_app/${path}/${randomUUID()}___${file.originalname}`,
            Body:createReadStream(file.path),
            ContentType:file.mimetype
        })

        await this.client.send(command)
        return command.input.Key
     }
     async getFile(Key:string){
        const command= new GetObjectCommand({
            Key,
            Bucket:"aws-mohand255-308374654904-eu-north-1-an"
        })
        return await this.client.send(command)
     }

     async getFiles(folderName:string){
        const command=new ListObjectsCommand({
            Bucket:"aws-mohand255-308374654904-eu-north-1-an",
            Prefix:`social_media_app/${folderName}`
        })
        return await this.client.send(command)
     }
     async deleteFile(Key:string){
        const command=new DeleteObjectCommand({
            Key,
            Bucket:"aws-mohand255-308374654904-eu-north-1-an"
        })
        return await this.client.send(command)
     }
     async deleteFiles(Keys:string[]){
        const mappedKeys=Keys.map((k)=>{
            return {Key:k}
        })
        const command=new DeleteObjectsCommand({
            Bucket:"aws-mohand255-308374654904-eu-north-1-an",
            Delete:{
                Objects:mappedKeys
            }
        })
        return await this.client.send(command)
     }

     async createPreSignedUrl({
    path,
    ContentType,
    fileName
}: {
    path: string,
    ContentType: string,
    fileName: string,
}) {
    const Key = `social_media_app/${path}/${randomUUID()}__${fileName}`
    const command = new PutObjectCommand({
        Bucket: "aws-mohand255-308374654904-eu-north-1-an",
        Key,
        ContentType
    })
    const url = await getSignedUrl(this.client, command, { expiresIn: 60*5 })
    return { url, Key }
}

async getPreSignedUrl({
    Key,
    expiresIn = 60*5,
    download
}: {
    Key: string,
    expiresIn?: number,
    download?: string | undefined
}) {
    const command = new GetObjectCommand({
        Key,
        Bucket: "aws-mohand255-308374654904-eu-north-1-an",
        ResponseContentDisposition:
            download === "true"
                ? `attachment; filename="${Key.split("/").pop()}"`
                : undefined
    })
    const url = await getSignedUrl(this.client, command, { expiresIn })
    return url
}





}