import Fuse, { FuseResult } from "fuse.js"
import { z } from "zod";

export class FilterConfig {
    public readonly filters: Array<string>
    public static schema = z.object({
        filters: z.array(z.string())
    })
    constructor(filters: Array<string>) {
        this.filters = filters
    }

    static isFilterConfig(obj: any): obj is FilterConfig {
        return (
            obj.filters !== undefined &&
            Array.isArray(obj.filters) &&
            obj.filters.every((filter: any) => typeof filter === "string")
        )
    }
}

export class Item {
    public readonly title: string
    public readonly description: string
    public readonly imgURL: string
    public static schema = z.object({
        title: z.string(),
        description: z.string(),
        imgURL: z.string()
    })

    constructor(title: string, description: string, imgURL: string) {
        this.title = title
        this.description = description
        this.imgURL = imgURL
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
    public readonly title: string
    public readonly sections: Array<ItemCollectionSection>
    public static schema = z.object({
        title: z.string(),
        sections: z.array(ItemCollectionSection.schema)
    })

    constructor(title: string, sections: Array<ItemCollectionSection>) {
        this.title = title
        this.sections = sections
    }

    static isItemCollection(obj: any): obj is ItemCollection {
        return (
            obj.title !== undefined &&
            typeof obj.title === "string" &&
            Array.isArray(obj.sections) &&
            obj.sections.every((section: any) => ItemCollectionSection.isItemCollectionSection(section))
        )
    }

}

export function filterCollection(filterConfig: FilterConfig, collection: ItemCollection): ItemCollection {
    if (filterConfig.filters.length === 0) {
        return collection;
    }
    const newSections = collection
        .sections
        .map(section => filterSection(filterConfig, section))
        .filter(section => section.entries.length > 0)
    return new ItemCollection(collection.title, newSections);
}

function filterSection(filterConfig: FilterConfig, section: ItemCollectionSection): ItemCollectionSection {
    // const newEntries = this.entries.filter(item => item.isFiltererd(filterConfig))
    const fuse: Fuse<Item> = new Fuse(
        section.entries,
        {
            keys: ["title", "description"],
            includeScore: true,
        }
    )
    const results: Set<Item> = new Set()
    for (const filter of filterConfig.filters) {
        const res: Array<FuseResult<Item>> = fuse.search(filter)
        res.map(r => r.item).forEach(i => results.add(i))
    }
    return new ItemCollectionSection(section.title, Array.from(results));
}
