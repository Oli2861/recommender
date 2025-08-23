import { Message } from "./Message"
import { SearchConfig } from "./ItemDomain"
import { z } from "zod"

export class BackendRequest {
    public static schema = z.object({
        messages: z.array(Message.schema),
        searchConfig: SearchConfig.schema,
    })

    constructor(
        public messages: Array<Message>,
        public searchConfig: SearchConfig,
    ) { }
}
