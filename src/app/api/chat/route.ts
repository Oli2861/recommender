import { BackendResponse } from '@/app/model/ResponseDomain'
import { BackendRequest } from '@/app/model/RequestDomain'
import { Agent } from '@/app/ai/Agent'
import { ItemService } from "../service/ItemService";
import { SearchConfig } from '@/app/model/ItemDomain';
import { Message } from '@/app/model/Message';

export async function POST(
    request: Request,
) {
    const payload = await request.json()
    const validatedRequest = BackendRequest.schema.safeParse(payload)
    if (!validatedRequest.success) {
        console.error(
            `chat post: Received invalid request body: ${validatedRequest.error.message} - Payload: ${JSON.stringify(payload, null, 4)}`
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


    const agent = new Agent(ItemService.factory())

    const [newMessages, newSearchConfig] = await agent.respond(
        messages.map(m => Message.validate(m)),
        SearchConfig.validate(searchConfig),
    )

    const response = new BackendResponse(newMessages, newSearchConfig)
    const responseStr = JSON.stringify(response, null, 4)
    console.log(`Response: ${responseStr}`)

    return new Response(
        responseStr,
        {
            status: 200,
            headers: { "Content-Type": "application/json" }
        }
    )
}
