import { FilterConfig } from "./ItemDomain"
import { Message } from "./Message"
import { z } from "zod"

export class BackendResponse {
    public readonly messages: Array<Message>
    public readonly filterConfig: FilterConfig
    public static schema = z.object({
        messages: z.array(Message.schema),
        filterConfig: FilterConfig.schema
    })

    constructor(messages: Array<Message>, filterConfig: FilterConfig) {
        this.messages = messages
        this.filterConfig = filterConfig
    }

    static isResponse(obj: any): obj is BackendResponse {
        return (obj.message !== undefined
            && obj.filterConfig !== undefined
            && obj.messages.every((msg: any) => Message.isMessage(msg))
            && FilterConfig.isFilterConfig(obj.filterConfig)
        )
    }

}

