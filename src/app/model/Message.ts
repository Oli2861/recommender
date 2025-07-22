import { ChatRole } from "./ChatRole";

export class Message {
    role: ChatRole;
    content: string;

    constructor(authorId: ChatRole, text: string) {
        this.role = authorId;
        this.content = text;
    }
}
