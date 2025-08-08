import { Item, ItemAttribute, SearchConfig } from "../model/ItemDomain";
import { z } from "zod";

export async function search(searchConfig: SearchConfig): Promise<Array<Item>> {
    try {
        const response = await fetch("http://localhost:3000/api/item/search",
            {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify(searchConfig)
            }
        )

        if (!response.ok)
            throw new Error(`HTTP error! status: ${response.status}`);


        const body = await response.json()
        const schema = z.object({
            items: z.array(Item.schema)
        })
        const parseResult = schema.safeParse(body)
        if (!parseResult.success) {
            console.error("Data validation failed:", parseResult.error);
            throw Error("Invalid response format");
        }
        return parseResult.data.items.map(item => Item.validate(item))

    } catch (error) {
        console.error("Failed to search:", error);
        throw error;
    }
}
