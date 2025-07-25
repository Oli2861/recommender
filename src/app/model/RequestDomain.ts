import { Message } from "./Message"
import { FilterConfig, ItemCollection } from "./ItemDomain"
import { z } from "zod"

export class BackendRequest{
    public messages: Array<Message>
    public collection: ItemCollection
    public currentFilterConfig: FilterConfig
    public static schema = z.object({
        messages: z.array(Message.schema),
        collection: ItemCollection.schema,
        currentFilterConfig: FilterConfig.schema
    })

    constructor(messages: Array<Message>, collection: ItemCollection, currentFilterConfig: FilterConfig) {
        this.messages = messages
        this.collection = collection
        this.currentFilterConfig = currentFilterConfig
    }
}
