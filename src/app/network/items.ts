import { ItemCollection } from "../model/ItemDomain";
import { z } from "zod";

export async function getAllCollections(): Promise<Array<ItemCollection>> {
    const response = await fetch("http://localhost:3000/api/item",
        {
            method: "GET",
            headers: { "Content-Type": "application/json" }
        }
    )
    if (!response.ok)
        throw new Error(`HTTP error! status: ${response.status}`);

    const body = await response.json();
    const schema = z.array(ItemCollection.schema);
    const parsedBody = schema.safeParse(body);
    if (!parsedBody.success) {
        console.error("Data validation failed:", parsedBody.error);
        throw Error("Invalid response format");
    }

    return parsedBody.data.map(item => ItemCollection.validate(item));
}
