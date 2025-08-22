import { Item, ItemAttribute, SearchConfig } from "@/app/model/ItemDomain";
import { DB } from "./databaseClient";
import { itemAttributeTable, itemCollectionTable, itemSectionTable, itemTable } from "@/db/schema";
import { createInsertSchema, createSelectSchema } from 'drizzle-zod';
import { eq, cosineDistance, gt, sql, and, or, SQLWrapper } from 'drizzle-orm';
import OpenAI from 'openai'
import { z } from 'zod';
import { zodTextFormat } from "openai/helpers/zod";
import { ResponseInputItem } from "openai/resources/responses/responses.mjs";

export class ItemRepository {


    constructor(
        private readonly db: DB,
        private readonly client: OpenAI,
        private readonly embeddingModelName: string,
        private readonly modelName: string
    ) { }

    async insert(
        item: Item,
        desiredAttributeKeys: Set<string>,
    ): Promise<Item> {
        if (item.sectionId === null || item.sectionId === undefined)
            throw new Error("ItemRepository: Section ID must be provided for item insertion");

        const descriptionEmbeddings = await this.client.embeddings.create({
            model: this.embeddingModelName,
            input: item.description,
            encoding_format: "float"
        });

        const row = {
            ...item,
            descriptionEmbedding: descriptionEmbeddings.data[0].embedding,
        };

        const parseResult = createInsertSchema(itemTable).safeParse(row);
        if (!parseResult.success) {
            console.error("ItemRepository: Invalid item data:", parseResult.error);
            console.log(`ItemRepository: Item data: ${JSON.stringify(item, null, 2)}`);
            throw new Error("ItemRepository: Invalid item data:", parseResult.error);
        }


        const result = await this.db.insert(itemTable).values(parseResult.data).returning();

        if (result.length === 0)
            throw new Error("ItemRepository: No item was inserted");

        const id = result[0].id;
        item.id = id;

        if (desiredAttributeKeys === null || desiredAttributeKeys === undefined) {
            console.warn("ItemRepository: No desired attribute keys provided, skipping attribute generation.");
            item.attributes = [];
            return item;
        }

        const attributes: Array<ItemAttribute> = await this
            .generateAttributes(item, desiredAttributeKeys)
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

    private async generateAttributes(item: Item, desiredAttributeKeys: Set<string>): Promise<Array<ItemAttribute>> {
        const systemMessage: ResponseInputItem = {
            role: "developer",
            content: `You are an expert in classification. Your task is to generate attributes for the given subject based on its title and description. The attributes should allow for searching and filtering in a collection. Each attribute should have a name and a value, both of which are strings. The name should be one of ${Array.from(desiredAttributeKeys).join(", ")}, and the value should be a attribute of the subject. If the subject does not have a value for the attribute, write "Not Applicable" as the value.`,
        }

        const itemMessage: ResponseInputItem = {
            role: "user",
            content: `Item title: ${item.title}\nItem description: ${item.description}`
        }
        const attributeSchema = z.object({
            attributes: z.array(z.object({
                name: z.string(),
                value: z.string()
            }))
        })
        const response = await this.client.responses.parse({
            model: this.modelName,
            input: [systemMessage, itemMessage],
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
            null, // Dont read embeddings
            null // Dont read embeddings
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
            0,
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
                0,
                0,
                itemAttributes
            ));
        }
        return items;
    }

    private async searchAttributes(
        query: string,
    ) {
        throw new Error("Item attributes arent currently used")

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

    private async keywordSearch(query: string, threshold: number, collectionId: number): Promise<Array<Item>> {
        if (!query || typeof query !== 'string') {
            console.warn("ItemRepository: Invalid query for keyword search");
            return [];
        }
        if (query.trim().length === 0) {
            console.warn("ItemRepository: Empty query for keyword search");
            return [];
        }

        const result = await this.db
            .select()
            .from(itemTable)
            .where(
                and(sql`ts_rank_cd(to_tsvector('english', description), plainto_tsquery('english', ${query}), 0) > ${threshold}`, eq(itemTable.sectionId, 1))
            )
            .then((arr) => arr.map(data => Item.validate(data)))
        console.log("ItemRepository: Keyword search results for query:", query, "->", result.length, "items found", JSON.stringify(result, null, 4));
        return result
    }

    async search(searchConfig: SearchConfig): Promise<Array<Item>> {
        if (!searchConfig || !searchConfig.queries || searchConfig.queries.size === 0) {
            console.warn("ItemRepository: Invalid search configuration");
            return [];
        }

        const queryEmbeddings: Array<Array<number>> = []
        for (const q of searchConfig.queries) {
            const embedding = await this.client.embeddings.create({
                model: this.embeddingModelName,
                input: q,
                encoding_format: "float"
            })
                .then(response => response.data[0].embedding);
            queryEmbeddings.push(embedding);
        }

        const queryResultSchema = z.array(
            z.object({
                id: z.number(),
                title: z.string(),
                description: z.string(),
                imgURL: z.string(),
                sectionId: z.number(),
                fulltext_similarity: z.number(),
                semantic_similarity: z.number(),
                weighted_similarity: z.number(),
            })
        );

        const queryTerm = Array.from(searchConfig.queries).join(" | ");
        const meanEmbedding = queryEmbeddings.reduce((acc, vec) => {
            return acc.map((val, index) => val + vec[index] / queryEmbeddings.length);
        }, new Array(queryEmbeddings[0].length).fill(0));

        const results = await this.db.execute(sql`
            WITH 
                fulltext_search AS (
                    SELECT 
                    id,
                    ts_rank_cd(to_tsvector('english', description), query, 0) AS description_similarity
                    FROM public.items, plainto_tsquery('english', ${queryTerm}) query
                ),
                semantic_search AS (
                    SELECT id,
                    (1 - (description_embedding <=> ${JSON.stringify(meanEmbedding)}::vector)) AS description_similarity
                    FROM public.items
                )
            SELECT 
                items.id,
                items.title,
                items.description,
                items."imgURL",
                items."sectionId",
                fulltext_search.description_similarity AS fulltext_similarity,
                semantic_search.description_similarity AS semantic_similarity,
                fulltext_search.description_similarity * ${1 - searchConfig.semanticWeight} + semantic_search.description_similarity * ${searchConfig.semanticWeight} AS weighted_similarity
            FROM public.items

            INNER JOIN fulltext_search ON items.id = fulltext_search.id
            INNER JOIN semantic_search ON items.id = semantic_search.id
            Left JOIN item_sections ON items."sectionId" = item_sections.id
            Left JOIN item_collections ON item_sections."collectionId" = item_collections.id

            WHERE item_collections.id = ${searchConfig.collectionId}
            ORDER BY weighted_similarity DESC
            LIMIT ${searchConfig.topK}
            `)
            .then((result) => {
                console.log("ItemRepository: Search results:", result);

                if (result.rows.length === 0) {
                    console.warn("ItemRepository: No items found for queries:", searchConfig.queries);
                    return [];
                }

                const rowsParsed = queryResultSchema.safeParse(result.rows);
                if (!rowsParsed.success) {
                    console.error("ItemRepository: Invalid search results format:", rowsParsed.error);
                    throw new Error("ItemRepository: Invalid search results format:", rowsParsed.error);
                }
                return rowsParsed.data.map(data => Item.validate(data));
            })
            .catch((error) => {
                console.error("ItemRepository: Error executing search query:", error);
                throw error;
            });

        console.log("ItemRepository: Search results for query:", searchConfig.queries, "->", results.length, "items found", JSON.stringify(results, null, 4));
        return results
    }

    async fullTextSearch(searchConfig: SearchConfig): Promise<Array<Item>> {
        const kwConditions: Array<SQLWrapper> = Array.from(searchConfig.queries)
            .map((q: string) =>
                sql`ts_rank_cd(to_tsvector('english', description), plainto_tsquery('english', ${q}), 0) > ${searchConfig.fulltextSimilarityThreshold}`

            )
        const result = await this.db
            .select(
                {
                    id: itemTable.id,
                    title: itemTable.title,
                    description: itemTable.description,
                    imgURL: itemTable.imgURL,
                }
            )
            .from(itemTable)
            .leftJoin(itemSectionTable, eq(itemTable.sectionId, itemSectionTable.id))
            .leftJoin(itemCollectionTable, eq(itemSectionTable.collectionId, itemCollectionTable.id))
            .where(
                and(
                    or(...kwConditions),
                    eq(itemCollectionTable.id, searchConfig.collectionId
                    )
                )
            )
            .then((arr) => arr.map(data => Item.validate(data)))


        return result
    }

    async searchItemSemantic(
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

