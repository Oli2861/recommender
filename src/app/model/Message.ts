import { ChatRole } from "./ChatRole";

export class Message {
    public readonly role: ChatRole;
    public readonly content: string;

    constructor(authorId: ChatRole, text: string) {
        this.role = authorId;
        this.content = text;
    }
}
