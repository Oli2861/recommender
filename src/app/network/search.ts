import { ItemCollection, SearchConfig } from "../model/ItemDomain";

export async function search(searchConfig: SearchConfig): Promise<ItemCollection> {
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
        const schema = ItemCollection.schema;
        const parseResult = schema.safeParse(body)
        if (!parseResult.success) {
            console.error("Data validation failed:", parseResult.error);
            throw Error("Invalid response format");
        }
        return ItemCollection.validate(parseResult.data);

    } catch (error) {
        console.error("Failed to search:", error);
        throw error;
    }
}
