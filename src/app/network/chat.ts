import { SearchConfig, ItemCollection } from "../model/ItemDomain";
import { Message } from "../model/Message";
import { BackendRequest } from "../model/RequestDomain";
import { BackendResponse } from "../model/ResponseDomain";

export default async function getResponse(
    messages: Array<Message>,
    collection: ItemCollection,
    searchConfig: SearchConfig
): Promise<BackendResponse> {
    const response = await fetch("http://localhost:3000/api/chat",
        {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(new BackendRequest(messages, collection, searchConfig))
        }
    )

    if (!response.ok) {
        throw Error(`Error while getting a response: ${response.status}, ${await response.json()}`)
    }

    try {
        const body = await response.json()
        const parsedBody = BackendResponse.schema.safeParse(body);

        if (!parsedBody.success) {
            console.error("Response validation failed:", parsedBody.error);
            console.debug("Response body:", JSON.stringify(body, null, 4));
            throw Error("Invalid response format");
        }
        return parsedBody.data as BackendResponse;
    } catch (error) {
        console.error("Error while parsing response:", error);
        throw Error("Error while parsing response");
    }
}
