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
        const data: ItemCollection = await response.json();
        if (!ItemCollection.isItemCollection(data)) {
            throw new Error("Invalid data format");
        }

        return data;
    } catch (error) {
        console.error("Failed to load data:", error);
        throw error; // Re-throw the error for further handling if needed
    }

}
