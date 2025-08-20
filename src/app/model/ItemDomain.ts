import Fuse, { FuseResult } from "fuse.js"
import { z } from "zod";

export class SearchConfig {

    public static schema = z.object({
        queries: z.preprocess(
            (val) => Array.isArray(val) ? new Set(val as string[]) : val,
            z.set(z.string())
        ),
        topK: z.number().optional().default(40),
        collectionId: z.number()
    })
    constructor(
        public queries: Set<string>,
        public topK: number = 40,
        public collectionId: number,
        public fulltextSimilarityThreshold: number = 0.0,
        public semanticWeight: number = 0.5
    ) { }

    public toJSON() {
        console.log("called")
        return {
            queries: Array.from(this.queries),
            topK: this.topK,
            collectionId: this.collectionId,
            fulltextSimilarityThreshold: this.fulltextSimilarityThreshold
        }
    }

    static copy(searchConfig: SearchConfig, queries: Set<string>) {
        return new SearchConfig(queries, searchConfig.topK, searchConfig.collectionId, searchConfig.fulltextSimilarityThreshold)
    }

    static copyChangeId(searchConfig: SearchConfig, collectionId: number) {
        return new SearchConfig(searchConfig.queries, searchConfig.topK, collectionId, searchConfig.fulltextSimilarityThreshold)
    }


    static isSearchConfig(obj: any): obj is SearchConfig {
        return (
            obj.queries !== undefined &&
            obj.queries.every((q: any) => typeof q === "string")
        )
    }

    xml(): string {
        return `<searchConfig><queries>${Array.from(this.queries).map(q => `<query>${q}</query>`).join("")}</queries><topK>${this.topK}</topK></searchConfig>`;
    }

    static validate(obj: any): SearchConfig {
        const parseResult = SearchConfig.schema.safeParse(obj);
        if (!parseResult.success) {
            throw new Error(`Invalid SearchConfig format: ${parseResult.error.message}`);
        }
        return new SearchConfig(
            parseResult.data.queries,
            parseResult.data.topK,
            parseResult.data.collectionId
        );
    }
}

export class ItemAttribute {
    public static schema = z.object({
        id: z.number(),
        itemId: z.number(),
        attributeKey: z.string(),
        attributeValue: z.string(),
        keyEmbedding: z.array(z.number()).optional().nullable().default(null),
        valueEmbedding: z.array(z.number()).optional().nullable().default(null)
    })

    constructor(
        public id: number | null = null,
        public itemId: number | null = null,
        public readonly attributeKey: string,
        public readonly attributeValue: string,
        public keyEmbedding: number[] | null = null,
        public valueEmbedding: number[] | null = null
    ) {
    }

    xml(): string {
        return `<attribute><key>${this.attributeKey}</key><value>${this.attributeValue}</value></attribute>`;
    }
}

export class Item {

    public static schema = z.object({
        id: z.number().optional().nullable().default(null),
        title: z.string(),
        description: z.string(),
        imgURL: z.string(),
        fulltext_similarity: z.number().optional().default(0),
        semantic_similarity: z.number().optional().default(0),
        weighted_similarity: z.number().optional().default(0),
        attributes: z.array(ItemAttribute.schema).optional().default([]),
        sectionId: z.number().optional().nullable().default(null)
    })

    constructor(
        public id: number | null = null,
        public readonly title: string,
        public readonly description: string,
        public readonly imgURL: string,
        public fulltext_similarity: number = 0,
        public semantic_similarity: number = 0,
        public weighted_similarity: number = 0,
        public attributes: Array<ItemAttribute> = [],
        public sectionId: number | null = null
    ) {
    }

    xml(includeAttributes: boolean = false): string {
        return includeAttributes ?
            `<item><title>${this.title}</title><description>${this.description}</description><attributes>${this.attributes.map(attr => attr.xml()).join("")}</attributes><weight>${this.weighted_similarity}</weight></item>`
            : `<item><title>${this.title}</title><description>${this.description}</description><fulltext_similarity>${this.fulltext_similarity}</fulltext_similarity><semantic_similarity>${this.semantic_similarity}</semantic_similarity><weight>${this.weighted_similarity}</weight></item>`;
    }

    static isItem(obj: any): obj is Item {
        return (
            obj.title !== undefined &&
            typeof obj.title === "string" &&
            obj.description !== undefined &&
            typeof obj.description === "string" &&
            obj.imgURL !== undefined &&
            typeof obj.imgURL === "string"
        )
    }

    static validate(obj: any): Item {
        const parseResult = Item.schema.safeParse(obj);
        if (!parseResult.success) {
            throw new Error(`Invalid Item format: ${parseResult.error.message}`);
        }
        return new Item(
            parseResult.data.id,
            parseResult.data.title,
            parseResult.data.description,
            parseResult.data.imgURL,
            parseResult.data.fulltext_similarity,
            parseResult.data.semantic_similarity,
            parseResult.data.weighted_similarity,
            parseResult.data.attributes.map(attr => new ItemAttribute(
                attr.id,
                attr.itemId,
                attr.attributeKey,
                attr.attributeValue,
                attr.keyEmbedding,
                attr.valueEmbedding
            )),
            parseResult.data.sectionId
        );
    }
}

export class ItemCollectionSection {
    public static schema = z.object({
        id: z.number().optional().nullable().default(null),
        titleItemSection: z.string(),
        descriptionItemSection: z.string(),
        collectionId: z.number().optional().nullable().default(null),
        items: z.array(Item.schema)
    })

    constructor(
        public id: number | null = null,
        public readonly titleItemSection: string,
        public readonly descriptionItemSection: string,
        public collectionId: number | null = null,
        public items: Array<Item>
    ) { }


    static validate(obj: any): ItemCollectionSection {
        const parseResult = ItemCollectionSection.schema.safeParse(obj);
        if (!parseResult.success)
            throw new Error(`Invalid ItemCollectionSection format: ${parseResult.error.message}`);
        return new ItemCollectionSection(
            parseResult.data.id,
            parseResult.data.titleItemSection,
            parseResult.data.descriptionItemSection,
            parseResult.data.collectionId,
            parseResult.data.items.map(entry => Item.validate(entry))
        );
    }

    xml(): string {
        return `<section><title>${this.titleItemSection}</title><description>${this.descriptionItemSection}</description><items>${this.items.map(item => item.xml()).join("")}</items></section>`;
    }

}

export class ItemCollection {
    public static schema = z.object({
        id: z.number().optional().nullable().default(null),
        titleCollection: z.string(),
        descriptionCollection: z.string(),
        sections: z.array(ItemCollectionSection.schema),
        searchResults: z.array(Item.schema).optional().default([])
    })

    constructor(
        public id: number | null = null,
        public readonly titleCollection: string,
        public readonly descriptionCollection: string,
        public sections: Array<ItemCollectionSection>,
        public searchResults: Array<Item> = []
    ) {
    }

    static validate(obj: any): ItemCollection {
        const parseResult = ItemCollection.schema.safeParse(obj);
        if (!parseResult.success)
            throw new Error(`Invalid ItemCollection format: ${parseResult.error.message} at ${JSON.stringify(obj)}`);
        return new ItemCollection(
            parseResult.data.id,
            parseResult.data.titleCollection,
            parseResult.data.descriptionCollection,
            parseResult.data.sections.map(section => ItemCollectionSection.validate(section)),
            parseResult.data.searchResults.map(item => Item.validate(item))
        );
    }

    allItems(): Array<Item> {
        return this.sections.flatMap(section => section.items);
    }

    xml(): string {
        return `<collection><title>${this.titleCollection}</title><description>${this.descriptionCollection}</description><sections>${this.sections.map(section => section.xml()).join("")}</sections></collection>`;
    }

    applySearchConfig(searchConfig: SearchConfig): Array<Item> {
        const items = this.sections.flatMap(section => section.items);
        this.searchResults = applySearchConfig(searchConfig, items);
        return this.searchResults
    }

}

function resetWeights(items: Array<Item>): void {
    items.forEach(item => {
        item.weighted_similarity = 0;
    })
}
export function applySearchConfig(searchConfig: SearchConfig, items: Array<Item>): Array<Item> {
    resetWeights(items);

    const fuse: Fuse<Item> = new Fuse(
        items,
        {
            keys: ["title", "description"],
            includeScore: true,
        }
    )

    const all: Set<Item> = new Set(items)
    for (const filter of searchConfig.queries) {
        const res: Array<FuseResult<Item>> = fuse.search(filter)
        const items = res.map(r => r.item)
        items.forEach((item: Item) => {
            if (all.has(item))
                all.forEach((curr: Item) => {
                    if (curr == item)
                        curr.weighted_similarity++
                })
            else
                all.add(item)
        })
    }

    return Array.from(all).sort((a: Item, b: Item) => b.weighted_similarity - a.weighted_similarity)
}
