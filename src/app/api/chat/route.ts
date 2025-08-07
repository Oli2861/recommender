import { BackendResponse } from '@/app/model/ResponseDomain'
import { BackendRequest } from '@/app/model/RequestDomain'
import { Agent } from '@/app/ai/Agent'
import { db } from "../persistence/databaseClient";
import { ItemRepository } from "../persistence/ItemRepository";
import { ItemService } from "../service/ItemService";

export async function POST(
    request: Request,
) {
    const payload = await request.json()
    const validatedRequest = BackendRequest.schema.safeParse(payload)
    if (!validatedRequest.success) {
        console.error(
            `Invalid request body: ${validatedRequest.error.message} - Payload: ${JSON.stringify(payload, null, 4)}`
        )
        return new Response(
            `Invalid request body: ${validatedRequest.error.message} - Payload: ${JSON.stringify(payload, null, 4)}`,
            {
                status: 400,
                headers: { "Content-Type": "text/plain" }
            }
        )
    }
    const { messages, searchConfig } = validatedRequest.data


    const agent = new Agent(new ItemService(new ItemRepository(db)))
    const [newMessages, newSearchConfig] = await agent.respond(messages, searchConfig)
    const response = new BackendResponse(newMessages, newSearchConfig)
    console.log(`Response: ${JSON.stringify(response, null, 4)}`)

    return new Response(
        JSON.stringify(response),
        {
            status: 200,
            headers: { "Content-Type": "application/json" }
        }
    )
}
