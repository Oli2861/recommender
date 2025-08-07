import { Item, SearchConfig } from "@/app/model/ItemDomain";
import { ItemRepository } from "../persistence/ItemRepository";

export class ItemService {
    constructor(
        private readonly itemRepository: ItemRepository,
    ) { }

    public async search(searchConfig: SearchConfig): Promise<Set<Item>> {
        const promises: Array<Promise<Array<Item>>> = searchConfig
            .queries
            .map((query => {
                return this.itemRepository.searchItem(query, searchConfig.topK)
            }))
        const results = await Promise.all(promises)
        const flattened: Array<Item> = results.flat()
        return new Set(flattened)
    }

    public async insert(item: Item): Promise<Item> {
        return this.itemRepository.insert(item);
    }
    public async getById(id: number): Promise<Item | null> {
        return this.itemRepository.getById(id);
    }
    public async getAll(): Promise<Item[]> {
        return this.itemRepository.getAll();
    }
}
