import { Message } from "./Message"
import { SearchConfig } from "./ItemDomain"
import { z } from "zod"

export class BackendRequest {
    public static schema = z.object({
        messages: z.array(Message.schema),
        searchConfig: SearchConfig.schema,
        selectedCollectionId: z.number().optional(),
    })

    constructor(
        public messages: Array<Message>,
        public searchConfig: SearchConfig,
        public selectedCollectionId: number | null
    ) { }
}
