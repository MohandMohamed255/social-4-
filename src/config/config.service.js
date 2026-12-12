import dotenv from "dotenv";
import path from "node:path";

const env = process.env.NODE_ENV || "development";
dotenv.config({ path: path.resolve(`./src/config/.env.${env}`) });

export const PORT = Number(process.env.PORT) || 3000;
export const DB_URI = process.env.DB_URI;
export const DB_URI_ONLINE = process.env.DB_URI_ONLINE;
export const AWS_ACCESSIDKEY = process.env.AWS_ACCESSIDKEY;
export const AWS_SECERTACCESSIDKEY = process.env.AWS_SECERTACCESSIDKEY;
export const ACCESS_SECRET = process.env.ACCESS_SECRET;
export const REFRESH_SECRET=process.env.REFRESH_SECRET;