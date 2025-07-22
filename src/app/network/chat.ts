import { Message } from "../model/Message";

export default async function getResponse(messages: Array<Message>): Promise<Message> {
    const response = await fetch("http://localhost:3000/api/chat",
        {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ messages: messages })
        }
    )

    if (!response.ok)
        throw Error(`Error while getting a response: ${response.status}, ${await response.json()}`)

    const body = await response.json()

    if (!body || typeof body.message !== "object") {
        throw Error("Unexpected response object, message property not found")
    }

    return body.message as Message
}
