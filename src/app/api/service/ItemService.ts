import { ItemCollection, SearchConfig } from "@/app/model/ItemDomain";
import { ItemRepository } from "../persistence/ItemRepository";
import { ItemCollectionRepository } from "../persistence/ItemCollectionRepository";
import { db } from "../persistence/databaseClient";
import { getAzureClient, getClient } from "@/app/ai/Agent";
import OpenAI from "openai";
import { ItemCollectionSectionRepository } from "../persistence/ItemSectionRepository";

export class ItemService {
    constructor(
        private readonly itemCollectionRepository: ItemCollectionRepository,
    ) { }

    static factory() {
        const [client, modelName, embeddingModelName] = process.env.USE_AZURE === "true" ? getAzureClient() : getClient()
        const itemRepository = new ItemRepository(
            db,
            client as OpenAI,
            embeddingModelName,
            modelName
        );
        const itemCollectionRepository = new ItemCollectionRepository(
            db,
            new ItemCollectionSectionRepository(
                db,
                itemRepository,
                client as OpenAI,
                embeddingModelName,
                modelName
            ),
            itemRepository
        );
        return new ItemService(itemCollectionRepository);
    }

    public async search(searchConfig: SearchConfig): Promise<ItemCollection | null> {
        console.log(`Searching with config: ${JSON.stringify(searchConfig, null, 4)}`);
        return this.itemCollectionRepository.search(searchConfig);
    }

    public async insertCollection(item: ItemCollection): Promise<ItemCollection> {
        const res = await this.itemCollectionRepository.insert(item);
        console.log(`Inserted ItemCollection: ${JSON.stringify(res, null, 4)}`);
        return res;
    }
    public async getById(id: number): Promise<ItemCollection | null> {
        return this.itemCollectionRepository.getById(id);
    }
    public async getByTitle(title: string): Promise<Array<ItemCollection>> {
        return this.itemCollectionRepository.getByTitle(title);
    }
    public async getAllItemCollections(): Promise<Array<ItemCollection>> {
        return this.itemCollectionRepository.getAll();
    }
}

