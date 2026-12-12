import  { type App , initializeApp , cert} from "firebase-admin";
import { getMessaging } from "firebase-admin/messaging";
import { readFileSync} from "node:fs"
import { join } from "node:path";



class NotificationService{
    private client:App
    
    constructor(){
        const serviceAccountPath = join(
    process.cwd(),
    "src/config/mohand-app-9b484-firebase-adminsdk-fbsvc-c2100175d3.json"
                );
        this.client=initializeApp({
            credential: cert(
                JSON.parse(
                    readFileSync(serviceAccountPath,"utf-8")
                )
            )
});
    }

    async sendNotification({token , data }:{token:string,data:{title:string,body:string}}){
        return await getMessaging(this.client).send({
            token,
            data
        })
    }
    async sendNotifications({tokens , data }:{tokens:string[],data:{title:string,body:string}}){
        return await getMessaging(this.client).sendEachForMulticast({
            tokens,
            data
        })
    }
}


export default new NotificationService()