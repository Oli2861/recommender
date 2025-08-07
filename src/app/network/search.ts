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
        return parseResult.data.items.map(item =>
            new Item(
                item.id,
                item.title,
                item.description,
                item.imgURL,
                item.weight,
                item.attributes.map(attr =>
                    new ItemAttribute(
                        attr.id,
                        attr.itemId,
                        attr.attributeKey,
                        attr.attributeValue
                    )
                ),
            )
        )

    } catch (error) {
        console.error("Failed to search:", error);
        throw error;
    }
}
