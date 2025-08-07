import { Item, ItemAttribute } from "@/app/model/ItemDomain";
import { DB } from "./databaseClient";
import { itemAttributeTable, itemTable } from "@/db/schema";
import { createInsertSchema, createSelectSchema } from 'drizzle-zod';
import { eq, cosineDistance, gt, sql, desc } from 'drizzle-orm';
import OpenAI from 'openai'
import { getAzureClient, getClient } from "@/app/ai/Agent";
import { z } from 'zod';
import { zodTextFormat } from "openai/helpers/zod";
import { ResponseInputItem } from "openai/resources/responses/responses.mjs";

export class ItemRepository {
    private readonly client: OpenAI
    private readonly modelName: string;
    private readonly embeddingModelName: string;

    constructor(
        private readonly db: DB,
    ) {
        const [client, modelName, embeddingModelName] = process.env.USE_AZURE === "true" ? getAzureClient() : getClient()
        this.client = client as OpenAI
        this.embeddingModelName = embeddingModelName
        this.modelName = modelName

    }

    async insert(item: Item): Promise<Item> {
        const parseResult = createInsertSchema(itemTable).safeParse(item);
        if (!parseResult.success)
            throw new Error("ItemRepository: Invalid item data:", parseResult.error);

        const result = await this.db.insert(itemTable).values(parseResult.data).returning();
        if (result.length === 0)
            throw new Error("ItemRepository: No item was inserted");

        const id = result[0].id;
        item.id = id;

        const attributes: Array<ItemAttribute> = await this
            .generateAttributes(item)
            .then((attrs) => this.generateAttributeEmbeddingsMany(attrs))
            .then((attrs) => this.insertAttributesMany(attrs, id))
            .catch((error) => {
                console.error("ItemRepository: Error generating or inserting attributes:", error);
                throw error;
            });

        item.attributes = attributes;
        return item;
    }

    private async insertAttributesMany(
        itemAttributes: Array<ItemAttribute>,
        itemId: number
    ): Promise<Array<ItemAttribute>> {
        return Promise.all(itemAttributes.map(attr => this.insertAttributes(attr, itemId)))
    }

    private async insertAttributes(attribute: ItemAttribute, itemId: number): Promise<ItemAttribute> {
        attribute.itemId = itemId;
        const parseResult = createInsertSchema(itemAttributeTable).safeParse(attribute)
        if (!parseResult.success)
            throw new Error("ItemRepository: Invalid item attribute data:", parseResult.error);

        const result = await this.db.insert(itemAttributeTable).values(parseResult.data).returning();
        if (result.length === 0)
            throw new Error("ItemRepository: No attributes were inserted for item");
        const id = result[0].id;
        attribute.id = id;
        return attribute;
    }

    private async generateAttributes(item: Item): Promise<Array<ItemAttribute>> {
        const systemMessage: ResponseInputItem = {
            role: "system",
            content: `You are an expert in item classification. Your task is to generate attributes for the given item based on its title and description. The attributes should allow for searching and filtering items in a collection. Each attribute should have a name and a value, both of which are strings. The attributes should be relevant to the item and help in identifying its characteristics.`
        }
        const attributeSchema = z.object({
            attributes: z.array(z.object({
                name: z.string(),
                value: z.string()
            }))
        })
        const response = await this.client.responses.parse({
            model: this.modelName,
            input: [systemMessage],
            text: {
                format: zodTextFormat(attributeSchema, "attributeSchema"),
            },
        })
        const parsed = response.output_parsed
        if (parsed === null || parsed.attributes === undefined) {
            console.error("ItemRepository: Invalid response from AI for attributes generation:", response);
            throw new Error("ItemRepository: Invalid response from AI for attributes generation");
        }
        const attributes: Array<ItemAttribute> = parsed.attributes
            .map((generatedObj: { name: string, value: string }) => {
                return new ItemAttribute(
                    null,
                    item.id,
                    generatedObj.name,
                    generatedObj.value,
                    null,
                    null
                )
            })
        return attributes
    }

    private async generateAttributeEmbeddingsMany(
        itemAttributes: Array<ItemAttribute>
    ): Promise<Array<ItemAttribute>> {
        return Promise.all(itemAttributes.map(attr => this.generateAttributeEmbeddings(attr)))
    }
    private async generateAttributeEmbeddings(itemAttribute: ItemAttribute): Promise<ItemAttribute> {
        const keyEmbeddings = await this.client.embeddings.create({
            model: this.embeddingModelName,
            input: itemAttribute.attributeKey,
            encoding_format: "float"
        });
        const valueEmbeddings = await this.client.embeddings.create({
            model: this.embeddingModelName,
            input: itemAttribute.attributeValue,
            encoding_format: "float"
        });
        if (keyEmbeddings.data.length === 0 || valueEmbeddings.data.length === 0) {
            console.error("ItemRepository: No embeddings returned for item attribute:", itemAttribute);
            throw new Error("ItemRepository: No embeddings returned for item attribute");
        }
        itemAttribute.valueEmbedding = keyEmbeddings.data[0].embedding;
        itemAttribute.keyEmbedding = valueEmbeddings.data[0].embedding;
        return itemAttribute;
    }

    private async getAllAttributesByItemId(itemId: number): Promise<Array<ItemAttribute>> {
        const itemAttributes = await this.db
            .select()
            .from(itemAttributeTable)
            .where(eq(itemAttributeTable.itemId, itemId))
            .then(rows => {
                const parsedAttributes = createSelectSchema(itemAttributeTable).array().safeParse(rows);
                if (!parsedAttributes.success)
                    throw new Error("ItemRepository: Invalid item attributes data:", parsedAttributes.error);

                return parsedAttributes.data;
            });
        return itemAttributes.map(attr => new ItemAttribute(
            attr.id,
            attr.itemId,
            attr.attributeKey,
            attr.attributeValue,
            attr.keyEmbedding || null,
            attr.valueEmbedding || null
        ));
    }


    async getById(id: number): Promise<Item | null> {
        const rows = await this.db
            .select()
            .from(itemTable)
            .where(eq(itemTable.id, id))

        const parsed = createSelectSchema(itemTable).safeParse(rows[0]);
        if (!parsed.success) {
            console.error("ItemRepository: Invalid item data:", parsed.error);
            throw new Error("ItemRepository: Invalid item data:", parsed.error);
        }

        const itemAttributes = await this.getAllAttributesByItemId(id)
            .catch(error => {
                console.error("ItemRepository: Error getting attributes for item:", error);
                throw error;
            });

        return parsed.data ? new Item(
            parsed.data.id,
            parsed.data.title,
            parsed.data.description,
            parsed.data.imgURL,
            0,
            itemAttributes
        ) : null;
    }

    async getAll(): Promise<Array<Item>> {
        const rows = await this.db.select().from(itemTable);
        const parsed = createSelectSchema(itemTable).array().safeParse(rows);
        if (!parsed.success) {
            console.error("ItemRepository: Invalid items data:", parsed.error);
            throw new Error("ItemRepository: Invalid items data:", parsed.error);
        }

        const items: Array<Item> = [];
        for (const row of parsed.data) {
            const itemAttributes = await this.getAllAttributesByItemId(row.id)
                .catch(error => {
                    console.error("ItemRepository: Error getting attributes for item:", error);
                    throw error;
                });
            items.push(new Item(
                row.id,
                row.title,
                row.description,
                row.imgURL,
                0,
                itemAttributes
            ));
        }
        return items;
    }

    private async searchAttributes(
        query: string,
    ) {
        const embeddingsResponse = await this.client.embeddings.create({
            model: this.embeddingModelName,
            input: query,
            encoding_format: "float"
        })
        const embeddings = embeddingsResponse.data[0].embedding;
        const similarityKeyEmbedding = sql<number>`1 - (${cosineDistance(itemAttributeTable.keyEmbedding, embeddings)})`;
        const similarityValueEmbedding = sql<number>`1 - (${cosineDistance(itemAttributeTable.valueEmbedding, embeddings)})`;

        const similarAttributes: {
            itemId: number;
            attributeKey: string;
            attributeValue: string;
            similarityKey: number;
            similarityValue: number;
        }[]
            = await this.db
                .select({
                    itemId: itemAttributeTable.itemId,
                    attributeKey: itemAttributeTable.attributeKey,
                    attributeValue: itemAttributeTable.attributeValue,
                    similarityKey: similarityKeyEmbedding,
                    similarityValue: similarityValueEmbedding,
                })
                .from(itemAttributeTable)
                .where(
                    gt(similarityKeyEmbedding, 0.7)
                    || gt(similarityValueEmbedding, 0.7)
                )

        if (similarAttributes.length === 0) {
            console.warn("ItemRepository: No similar attributes found for query:", query);
            return [];
        }
        return similarAttributes
    }

    async searchItem(
        query: string,
        k: number = -1
    ): Promise<Array<Item>> {
        if (!query || typeof query !== 'string') {
            console.warn("ItemRepository: Invalid query for attribute search");
            return [];
        }

        const cleanedQuery = query.trim()
        if (cleanedQuery.length === 0) {
            console.warn("ItemRepository: Empty query for attribute search");
            return [];
        }

        const similarAttributes = await this.searchAttributes(query)

        const toRetrieve = similarAttributes
            .map(attr => {
                return {
                    maxSimilarity: Math.max(attr.similarityKey, attr.similarityValue),
                    itemId: attr.itemId,
                }
            })
            .sort((a, b) => b.maxSimilarity - a.maxSimilarity)

        const uniqueItemIds = new Set<number>();

        for (const attr of toRetrieve) {
            if (!uniqueItemIds.has(attr.itemId)) {
                uniqueItemIds.add(attr.itemId);
            }
            if (k !== -1 && uniqueItemIds.size >= k) {
                break;
            }
        }

        const items = await this.getItemsByIds(Array.from(uniqueItemIds))
        return items.filter((item) => item !== null)
    }

    private async getItemsByIds(ids: Array<number>): Promise<Array<Item | null>> {
        const promises = ids.map(id => {
            return this.getById(id)
                .catch(error => {
                    console.error("ItemRepository: Error getting item by ID:", id, error);
                    return null;
                })
        })
        return await Promise.all(promises)
    }
}

