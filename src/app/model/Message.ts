import { ChatRole } from "./ChatRole";
import { z } from "zod";

export class Message {
    public readonly role: ChatRole;
    public readonly content: string;
    public static schema = z.object({
        role: z.nativeEnum(ChatRole),
        content: z.string()
    })

    constructor(authorId: ChatRole, text: string) {
        this.role = authorId;
        this.content = text;
    }

    static isMessage(obj: any): obj is Message {
        return (
            obj.role !== undefined &&
            obj.content !== undefined &&
            typeof obj.content === "string"
        );
    }
}
