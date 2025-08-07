import { SearchConfig } from "@/app/model/ItemDomain"
import { db } from "../../persistence/databaseClient";
import { ItemService } from "../../service/ItemService"
import { ItemRepository } from "../../persistence/ItemRepository"

export async function POST(request: Request) {
    if (request.method !== 'POST') {
        return new Response(
            `Method ${request.method} Not Allowed`,
            {
                status: 405,
                headers: { "Allow": "POST", "Content-Type": "text/plain" }
            }
        )
    }
    const payload = await request.json()
    const validatedRequest = SearchConfig.schema.safeParse(payload)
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
    const searchConfig = new SearchConfig(validatedRequest.data.queries, validatedRequest.data.topK)
    const service = new ItemService(new ItemRepository(db))
    const response = await service.search(searchConfig)
    const responseData = JSON.stringify({ items: new Array(...response) })
    console.log(`Search response: ${responseData}`)
    return new Response(responseData, { status: 200, headers: { "Content-Type": "application/json" } })
}
