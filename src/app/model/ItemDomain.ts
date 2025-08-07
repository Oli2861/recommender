import Fuse, { FuseResult } from "fuse.js"
import { z } from "zod";

export class SearchConfig {

    public static schema = z.object({
        queries: z.array(z.string()),
        topK: z.number().optional().default(40)
    })
    constructor(
        public queries: Array<string>,
        public topK: number = 40
    ) { }

    static isSearchConfig(obj: any): obj is SearchConfig {
        return (
            obj.queries !== undefined &&
            Array.isArray(obj.queries) &&
            obj.queries.every((q: any) => typeof q === "string")
        )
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
}

export class Item {

    public static schema = z.object({
        id: z.number().optional().nullable(),
        title: z.string(),
        description: z.string(),
        imgURL: z.string(),
        weight: z.number().optional().default(0),
        attributes: z.array(ItemAttribute.schema).optional().default([]),
    })

    constructor(
        public id: number | null = null,
        public readonly title: string,
        public readonly description: string,
        public readonly imgURL: string,
        public weight: number = 0,
        public attributes: Array<ItemAttribute> = []
    ) {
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
}


export class ItemCollectionSection {
    public readonly title: string
    public readonly entries: Array<Item>
    public static schema = z.object({
        title: z.string(),
        entries: z.array(Item.schema)
    })

    constructor(title: string, entries: Array<Item>) {
        this.title = title
        this.entries = entries
    }

    static isItemCollectionSection(obj: any): obj is ItemCollectionSection {
        return (
            obj.title !== undefined &&
            typeof obj.title === "string" &&
            Array.isArray(obj.entries) &&
            obj.entries.every((entry: any) => Item.isItem(entry))
        )
    }

}

export class ItemCollection {
    public static schema = z.object({
        title: z.string(),
        sections: z.array(ItemCollectionSection.schema),
        sectionsRaw: z.array(ItemCollectionSection.schema)
    })

    constructor(
        public readonly title: string,
        public readonly sectionsRaw: Array<ItemCollectionSection>,
        public sections: Array<ItemCollectionSection>

    ) {
    }

    static isItemCollection(obj: any): obj is ItemCollection {
        return (
            obj.title !== undefined &&
            typeof obj.title === "string" &&
            Array.isArray(obj.sections) &&
            obj.sections.every((section: any) => ItemCollectionSection.isItemCollectionSection(section))
        )
    }

    static applyFilter(searchConfig: SearchConfig, collection: ItemCollection) {
        collection.sections = collection.sectionsRaw.map((section: ItemCollectionSection) => {
            return filterSection(searchConfig, section)
        })
    }

}

export function filterSection(searchConfig: SearchConfig, section: ItemCollectionSection): ItemCollectionSection {
    // const newEntries = this.entries.filter(item => item.isFiltererd(searchConfig))
    const fuse: Fuse<Item> = new Fuse(
        section.entries,
        {
            keys: ["title", "description"],
            includeScore: true,
        }
    )

    const all: Set<Item> = new Set()
    for (const filter of searchConfig.queries) {
        const res: Array<FuseResult<Item>> = fuse.search(filter)
        const items = res.map(r => r.item)
        items.forEach((item: Item) => {
            if (all.has(item))
                all.forEach((curr: Item) => {
                    if (curr == item)
                        curr.weight++
                })
            else
                all.add(item)
        })
    }

    const results = Array.from(all).sort((a: Item, b: Item) => a.weight - b.weight)
    return new ItemCollectionSection(section.title, results)
}
