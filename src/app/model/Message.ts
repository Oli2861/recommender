import { ChatRole } from "./ChatRole";
import { z } from "zod";
import { Citation } from "./Citation";

export class Message {
    public static schema = z.object({
        role: z.nativeEnum(ChatRole),
        content: z.string(),
        citations: z.array(Citation.schema).optional().default([])
    })

    constructor(
        public readonly role: ChatRole,
        public readonly content: string,
        public citations: Array<Citation> = []
    ) {
    }

    citationsByLineNumber(): Map<number, Citation> {
        const map = new Map<number, Citation>();
        this.citations.forEach(citation => {
            map.set(citation.lineNumber, citation);
        });
        return map;
    }

    forTextGeneration(): object {
        return {
            role: this.role,
            content: this.content
        };
    }

    static isMessage(obj: any): obj is Message {
        return (
            obj.role !== undefined &&
            obj.content !== undefined &&
            typeof obj.content === "string"
        );
    }

    static validate(obj: any): Message {
        const parsed = Message.schema.safeParse(obj);
        if (!parsed.success) {
            throw new Error(`Invalid Message format: ${parsed.error.message}`);
        }
        return new Message(parsed.data.role, parsed.data.content, parsed.data.citations.map(c => Citation.validate(c)));
    }
}
