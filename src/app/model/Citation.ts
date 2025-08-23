import { z } from "zod"
import { Item } from "./ItemDomain";

export class Citation {
    public static schema = z.object({
        lineNumber: z.number(),
        relevantItems: z.array(Item.schema)
    })

    constructor(
        public readonly lineNumber: number,
        public readonly relevantItems: Array<Item>
    ) { }

    static validate(obj: any): Citation {
        const parsed = Citation.schema.safeParse(obj)
        if (!parsed.success) {
            throw new Error(`Invalid Item format: ${parsed.error.message}`);
        }
        return new Citation(parsed.data.lineNumber, parsed.data.relevantItems.map(i => Item.validate(i)));
    }
}
