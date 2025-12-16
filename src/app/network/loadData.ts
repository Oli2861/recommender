import { ItemCollection, ItemCollectionSection } from "../model/ItemDomain";

export default async function getDataFromJson(
    collectionName: string | null = null
): Promise<Array<ItemCollection>> {
    const nameToFileMapping: Record<string, string> = {
        "Candidates": "data.json",
        "Generated": "itemCollection.json"
    }

    if (collectionName) {
        if (!(collectionName in nameToFileMapping)) {
            throw new Error(`Collection name ${collectionName} not found in mapping. Available collections: ${Object.keys(nameToFileMapping).join(", ")}`);
        }
        const fileName = nameToFileMapping[collectionName];
        try {
            const itemCollection = await getDataFromJsonFile(fileName);
            return [itemCollection];
        } catch (error) {
            console.error(`Failed to load data for ${collectionName}:`, error);
            throw error;
        }
    }

    const results: Array<ItemCollection> = [];
    for (const [name, fileName] of Object.entries(nameToFileMapping)) {
        try {
            const itemCollection = await getDataFromJsonFile(fileName);
            results.push(itemCollection);
            console.log("Found: ", fileName)
        } catch (error) {
            console.error(`Failed to load data for ${name}:`, error);
        }
    }
    return results;
}

async function getDataFromJsonFile(fileName: string): Promise<ItemCollection> {
    const response = await fetch("http://localhost:3000/resources/" + fileName,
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
        console.log(body)
        throw Error("Invalid response format");
    }

    const itemCollection = new ItemCollection(
        null,
        parsedBody.data.titleCollection,
        parsedBody.data.descriptionCollection,
        (parsedBody.data.sections || []) as Array<ItemCollectionSection>,
    )
    return itemCollection


}

export async function ingestData(data: Array<ItemCollection>): Promise<void> {
    for (const itemCollection of data) {
        try {
            await ingestDataSingle(itemCollection);
        } catch (error) {
            console.error(`Failed to ingest data for collection ${itemCollection.titleCollection}:`, error);
        }
    }
}
async function ingestDataSingle(data: ItemCollection): Promise<void> {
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
