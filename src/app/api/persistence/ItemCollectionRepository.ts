import { DB } from "./databaseClient";
import { eq } from 'drizzle-orm';
import { ItemCollection, SearchConfig } from "@/app/model/ItemDomain";
import { itemCollectionTable } from '@/db/schema';
import { createInsertSchema } from "drizzle-zod";
import { ItemCollectionSectionRepository } from "./ItemSectionRepository";
import { ItemRepository } from "./ItemRepository";

export class ItemCollectionRepository {
    constructor(
        private readonly db: DB,
        private readonly itemSectionRepository: ItemCollectionSectionRepository,
        private readonly itemRepository: ItemRepository

    ) { }

    public async insert(collection: ItemCollection): Promise<ItemCollection> {
        const parseResult = createInsertSchema(itemCollectionTable).safeParse(collection);
        if (!parseResult.success) {
            console.error(`Invalid ItemCollection format: ${parseResult.error.message}`);
            throw new Error(`Invalid ItemCollection format: ${parseResult.error.message}`);
        }
        const insertedCollection = await this.db.insert(itemCollectionTable).values(parseResult.data).returning();
        if (insertedCollection.length === 0) {
            throw new Error("Failed to insert ItemCollection");
        }
        const collectionId = insertedCollection[0].id;
        collection.id = collectionId;

        const sections = await Promise.all(
            collection.sections.map(section => {
                section.collectionId = collectionId
                return this.itemSectionRepository.insert(section)
            })
        )
        collection.sections = sections;
        return collection;
    }

    public async search(searchConfig: SearchConfig): Promise<ItemCollection | null> {
        const collection = await this.getById(searchConfig.collectionId)
        if (collection === null)
            return null

        if (searchConfig.queries.size === 0) {
            // If no queries are provided, return the collection without search results
            collection.searchResults = collection.allItems()
            return collection;
        }

        const searchResults = await this.itemRepository.search(searchConfig)
        collection.searchResults = searchResults
        return collection
    }

    public async getAll(): Promise<ItemCollection[]> {
        const result = await this.db.query.itemCollectionTable.findMany({
            with: {
                sections: {
                    columns: {
                        id: true,
                        titleItemSection: true,
                        descriptionItemSection: true,
                        collectionId: true,
                    },
                    with: {
                        items: {
                            columns: {
                                id: true,
                                title: true,
                                description: true,
                                imgURL: true,
                                sectionId: true,
                            },
                            with: {
                                attributes: {
                                    columns: {
                                        id: true,
                                        itemId: true,
                                        attributeKey: true,
                                        attributeValue: true,
                                        keyEmbedding: false,
                                        valueEmbedding: false,
                                    }
                                }
                            }
                        }
                    }
                }
            }
        });


        return result.map(result => ItemCollection.validate(result));
    }

    public async getById(id: number): Promise<ItemCollection | null> {
        const result = await this.db.query.itemCollectionTable.findFirst({
            where: eq(itemCollectionTable.id, id),
            with: {
                sections: {
                    columns: {
                        id: true,
                        titleItemSection: true,
                        descriptionItemSection: true,
                        collectionId: true,
                    },
                    with: {
                        items: {
                            columns: {
                                id: true,
                                title: true,
                                description: true,
                                imgURL: true,
                                sectionId: true,
                            },
                            with: {
                                attributes: {
                                    columns: {
                                        id: true,
                                        itemId: true,
                                        attributeKey: true,
                                        attributeValue: true,
                                        keyEmbedding: false,
                                        valueEmbedding: false,
                                    }
                                }
                            }
                        }
                    }
                }
            }
        });

        if (!result) {
            console.warn(`ItemCollection with id ${id} not found`);
            return null;
        }

        return ItemCollection.validate(result)
    }
    public async getByTitle(title: string): Promise<Array<ItemCollection>> {
        const result = await this.db.query.itemCollectionTable.findMany({
            where: eq(itemCollectionTable.titleCollection, title),
            with: {
                sections: {
                    columns: {
                        id: true,
                        titleItemSection: true,
                        descriptionItemSection: true,
                        collectionId: true,
                    },
                    with: {
                        items: {
                            columns: {
                                id: true,
                                title: true,
                                description: true,
                                imgURL: true,
                                sectionId: true,
                            },
                            with: {
                                attributes: {
                                    columns: {
                                        id: true,
                                        itemId: true,
                                        attributeKey: true,
                                        attributeValue: true,
                                        keyEmbedding: false,
                                        valueEmbedding: false,
                                    }
                                }
                            }
                        }
                    }
                }
            }
        });

        if (!result) {
            console.log(`ItemCollection with title ${title} not found`);
            return [];
        }

        return result.map((r) => ItemCollection.validate(r))
    }
}
