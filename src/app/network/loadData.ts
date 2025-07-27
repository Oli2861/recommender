import { ItemCollection } from "../model/ItemDomain";

export default async function loadData(url: string): Promise<ItemCollection> {

    try {
        const response = await fetch(url,
            {
                method: "GET",
                headers: {
                    "Accept": "application/json"
                }
            }
        )
        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }

        const body = await response.json();
        const parsedBody = ItemCollection.schema.safeParse(body)
        if (!parsedBody.success) {
            console.error("Data validation failed:", parsedBody.error);
            throw Error("Invalid response format");
        }

        return parsedBody.data;
    } catch (error) {
        console.error("Failed to load data:", error);
        throw error; // Re-throw the error for further handling if needed
    }

}
