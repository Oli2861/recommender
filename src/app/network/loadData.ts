import { ItemCollection, ItemCollectionSection } from "../model/ItemDomain";

export default async function getDataFromJson(): Promise<ItemCollection> {

    try {
        const response = await fetch("http://localhost:3000/resources/data.json",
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

        const itemCollection = new ItemCollection(
            parsedBody.data.title,
            (parsedBody.data.sectionsRaw || []) as Array<ItemCollectionSection>,
            (parsedBody.data.sections || []) as Array<ItemCollectionSection>
        )
        return itemCollection

    } catch (error) {
        console.error("Failed to load data:", error);
        throw error; // Re-throw the error for further handling if needed
    }

}

export async function ingestData(data: ItemCollection): Promise<void> {
    try {
        const response = await fetch("http://localhost:3000/api/item",
            {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify(data)
            }
        )
        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }
    } catch (error) {
        console.error("Failed to ingest data:", error);
        throw error;
    }
}
