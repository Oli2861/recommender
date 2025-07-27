import { SearchConfig, ItemCollection } from "./ItemDomain"
import { Message } from "./Message"
import { z } from "zod"

export class BackendResponse {
    public readonly messages: Array<Message>
    public readonly searchConfig: SearchConfig
    public readonly itemCollection: ItemCollection

    public static schema = z.object({
        messages: z.array(Message.schema),
        itemCollection: ItemCollection.schema,
        searchConfig: SearchConfig.schema,
    })

    constructor(messages: Array<Message>, searchConfig: SearchConfig, itemCollection: ItemCollection) {
        this.messages = messages
        this.searchConfig = searchConfig
        this.itemCollection = itemCollection
    }

    static isResponse(obj: any): obj is BackendResponse {
        return (obj.message !== undefined
            && obj.searchConfig !== undefined
            && obj.messages.every((msg: any) => Message.isMessage(msg))
            && SearchConfig.isSearchConfig(obj.searchConfig)
        )
    }

}

