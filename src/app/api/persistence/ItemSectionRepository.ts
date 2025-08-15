import { Item, ItemCollectionSection } from "@/app/model/ItemDomain";
import { createInsertSchema } from 'drizzle-zod';
import { DB } from "./databaseClient";
import { zodTextFormat } from "openai/helpers/zod";
import { ItemRepository } from "./ItemRepository";
import { itemSectionTable } from "@/db/schema";
import { z } from 'zod';
import { ResponseInputItem } from "openai/resources/responses/responses.mjs";
import OpenAI from 'openai'

export class ItemCollectionSectionRepository {

    constructor(
        private readonly db: DB,
        private readonly itemRepository: ItemRepository,
        private readonly client: OpenAI,
        private readonly embeddingModelName: string,
        private readonly modelName: string
    ) { }

    private async getRelevantAttributes(section: ItemCollectionSection): Promise<Set<string>> {
        const systemMessage: ResponseInputItem = {
            role: "developer",
            content: "You are an expert in classification. Your task is to determine a suitable set of attributes that are useful to searchh the items in the section.",
        };

        const itemMessage: ResponseInputItem = {
            role: "user",
            content: section.xml()
        }
        const attributeSchema = z.object({
            attributes: z.array(z.string())
        });
        const response = await this.client.responses.parse({
            model: this.modelName,
            input: [systemMessage, itemMessage],
            text: {
                format: zodTextFormat(attributeSchema, "attributeSchema"),
            },
        });
        const parsed = response.output_parsed;
        if (!parsed || !Array.isArray(parsed.attributes)) {
            console.error("Failed to parse attributes from response:", response);
            throw new Error("Failed to parse attributes from response");
        }
        console.log(`Extraccted attributes: ${parsed.attributes.join(", ")} for section: ${section.titleItemSection}`);
        return new Set(parsed.attributes);
    }

    public async insert(section: ItemCollectionSection): Promise<ItemCollectionSection> {
        const generateAttributesFeatureFlag = false

        if(section.collectionId === null || section.collectionId === undefined) 
            throw new Error("ItemCollectionSection must have a collectionId");
        
        const parseResult = createInsertSchema(itemSectionTable).safeParse(section);
        if (!parseResult.success) {
            console.error(`Invalid ItemCollectionSection format: ${parseResult.error.message}`);
            throw new Error(`Invalid ItemCollectionSection format: ${parseResult.error.message}`);
        }


        const insertedSection = await this.db.insert(itemSectionTable).values(parseResult.data).returning();
        if (insertedSection.length === 0) {
            throw new Error("Failed to insert ItemCollectionSection");
        }

        let relevantAttributes
        if (generateAttributesFeatureFlag)
            relevantAttributes = await this.getRelevantAttributes(section);
        else
            relevantAttributes = new Set<string>()
        const sectionId = insertedSection[0].id;

        if (sectionId === null || sectionId === undefined) {
            throw new Error("Failed to insert ItemCollectionSection: sectionId is null or undefined");
        }
        const items = await Promise.all(
            section.items.map((currentItem: Item) => {
                currentItem.sectionId = sectionId;
                return this.itemRepository.insert(currentItem, relevantAttributes)
            })
        );

        section.id = sectionId;
        section.items = items;
        return section;
    }
}
