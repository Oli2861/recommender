import Fuse, { FuseResult } from "fuse.js"
import { z } from "zod";

export class SearchConfig {
    public queries: Array<string>
    public static schema = z.object({
        queries: z.array(z.string())
    })
    constructor(queries: Array<string>) {
        this.queries = queries
    }

    static isSearchConfig(obj: any): obj is SearchConfig {
        return (
            obj.queries !== undefined &&
            Array.isArray(obj.queries) &&
            obj.queries.every((q: any) => typeof q === "string")
        )
    }
}

export class Item {
    public readonly title: string
    public readonly description: string
    public readonly imgURL: string
    public weight: number
    public static schema = z.object({
        title: z.string(),
        description: z.string(),
        imgURL: z.string(),
        weight: z.number()
    })

    constructor(title: string, description: string, imgURL: string) {
        this.title = title
        this.description = description
        this.imgURL = imgURL
        this.weight = 0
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
