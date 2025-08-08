import { ItemCollection } from "@/app/model/ItemDomain";
import { ItemService } from "../service/ItemService";

export async function GET(request: Request) {
    if (request.method !== 'GET') {
        return new Response(
            `Method ${request.method} Not Allowed`,
            {
                status: 405,
                headers: { "Allow": "GET", "Content-Type": "text/plain" }
            }
        )
    }

    // See if a path variable is provided
    const url = new URL(request.url)
    const id: string | null = url.searchParams.get("id")

    const service = ItemService.factory()

    // Answer based on the presence of a id to search for
    if (id) {
        const item = await service.getById(parseInt(id))
        if (!item) {
            return new Response(
                `Item with id ${id} not found`,
                {
                    status: 404,
                    headers: { "Content-Type": "text/plain" }
                }
            )
        }
        return new Response(
            JSON.stringify(item),
            {
                headers: { "Content-Type": "application/json" }
            }
        )
    }

    const items = await service.getAllItemCollections()
    return new Response(
        JSON.stringify(items),
        {
            headers: { "Content-Type": "application/json" }
        }
    )
}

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
    const validatedRequest = ItemCollection.validate(payload)


    const inserted = await ItemService
        .factory()
        .insertCollection(validatedRequest)
    return new Response(
        JSON.stringify(inserted),
        {
            status: 201,
            headers: { "Content-Type": "application/json" }
        }
    )
}
