import { EventEmitter } from "events"

export const eventEmitter = new EventEmitter()

eventEmitter.on("confirm-email", async (fn: () => Promise<void>): Promise<void> => {
    try {
        await fn()
    } catch (error) {
        console.log("confirm-email event failed:", error)
    }
})