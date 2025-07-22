export class Item {
    public readonly title: string
    public readonly description: string
    public readonly imgURL: string

    constructor(title: string, description: string, imgURL: string) {
        this.title = title
        this.description = description
        this.imgURL = imgURL
    }
}


export class ItemCollectionSection {
    public readonly title: string
    public readonly entries: Array<Item>

    constructor(title: string, entries: Array<Item>) {
        this.title = title
        this.entries = entries
    }

}

export class ItemCollection {
    public readonly title: string
    public readonly sections: Array<ItemCollectionSection>

    constructor(title: string, sections: Array<ItemCollectionSection>) {
        this.title = title
        this.sections = sections
    }

}
