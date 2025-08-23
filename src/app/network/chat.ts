import { SearchConfig } from "../model/ItemDomain";
import { Message } from "../model/Message";
import { BackendRequest } from "../model/RequestDomain";
import { BackendResponse } from "../model/ResponseDomain";

export default async function getResponse(
    messages: Array<Message>,
    searchConfig: SearchConfig,
): Promise<BackendResponse> {
    const response = await fetch("http://localhost:3000/api/chat",
        {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(new BackendRequest(messages, searchConfig))
        }
    )

    if (!response.ok) {
        throw Error(`Error while getting a response: ${response.status}, ${await response.json()}`)
    }

    const body = await response.json()
    return BackendResponse.validate(body);
}
