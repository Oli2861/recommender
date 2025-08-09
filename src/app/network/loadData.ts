import { ItemCollection, ItemCollectionSection } from "../model/ItemDomain";

export default async function getDataFromJson(): Promise<ItemCollection> {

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
        null,
        parsedBody.data.title,
        parsedBody.data.description,
        (parsedBody.data.sections || []) as Array<ItemCollectionSection>,
    )
    return itemCollection


}

export async function ingestData(data: ItemCollection): Promise<void> {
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
}
