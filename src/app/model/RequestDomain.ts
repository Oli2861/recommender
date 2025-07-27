import { Message } from "./Message"
import { SearchConfig, ItemCollection } from "./ItemDomain"
import { z } from "zod"

export class BackendRequest{
    public messages: Array<Message>
    public collection: ItemCollection
    public searchConfig: SearchConfig
    public static schema = z.object({
        messages: z.array(Message.schema),
        collection: ItemCollection.schema,
        searchConfig: SearchConfig.schema
    })

    constructor(messages: Array<Message>, collection: ItemCollection, searchConfig: SearchConfig) {
        this.messages = messages
        this.collection = collection
        this.searchConfig = searchConfig
    }
}
