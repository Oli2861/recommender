import { Item, ItemAttribute } from "@/app/model/ItemDomain";
import { db } from "../persistence/databaseClient";
import { ItemRepository } from "../persistence/ItemRepository";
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

    const service = new ItemService(new ItemRepository(db))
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

    const items = await service.getAll()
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
    const validatedRequest = Item.schema.safeParse(payload)
    if (!validatedRequest.success) {
        console.error("POST: Invalid request body:", validatedRequest.error)
        return new Response(
            `Invalid request body: ${validatedRequest.error.message}`,
            {
                status: 400,
                headers: { "Content-Type": "text/plain" }
            }
        )
    }

    const item = new Item(
        validatedRequest.data.id,
        validatedRequest.data.title,
        validatedRequest.data.description,
        validatedRequest.data.imgURL,
        validatedRequest.data.weight,
        validatedRequest.data.attributes.map(attr => new ItemAttribute(
            attr.id,
            attr.itemId,
            attr.attributeKey,
            attr.attributeValue,
            attr.keyEmbedding,
            attr.valueEmbedding
        ))
    )

    const service = new ItemService(new ItemRepository(db))
    const insertedItem = await service.insert(item)
    return new Response(
        JSON.stringify(insertedItem),
        {
            status: 201,
            headers: { "Content-Type": "application/json" }
        }
    )
}
