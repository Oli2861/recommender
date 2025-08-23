import { SearchConfig } from "./ItemDomain"
import { Message } from "./Message"
import { z } from "zod"

export class BackendResponse {
    public readonly messages: Array<Message>
    public readonly searchConfig: SearchConfig

    public static schema = z.object({
        messages: z.array(Message.schema),
        searchConfig: SearchConfig.schema,
    })

    constructor(messages: Array<Message>, searchConfig: SearchConfig) {
        this.messages = messages
        this.searchConfig = searchConfig
    }

    static isResponse(obj: any): obj is BackendResponse {
        return (obj.message !== undefined
            && obj.searchConfig !== undefined
            && obj.messages.every((msg: any) => Message.isMessage(msg))
            && SearchConfig.isSearchConfig(obj.searchConfig)
        )
    }

    static validate(obj: any): BackendResponse {
        const parsed = BackendResponse.schema.safeParse(obj)
        if (!parsed.success) {
            throw new Error(`Invalid Response format: ${parsed.error.message}`)
        }
        return new BackendResponse(
            parsed.data.messages.map(m => Message.validate(m)),
            SearchConfig.validate(parsed.data.searchConfig)
        )
    }

}

