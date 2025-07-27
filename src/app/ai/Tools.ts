import { SearchConfig } from "../model/ItemDomain";
import { FunctionTool } from "openai/resources/responses/responses.mjs";

export class MyTools implements FunctionTool {
    constructor(
        public name: string,
        public description: string,
        public parameters: { [key: string]: unknown } | null,
        public funtionReference: Function,
        public strict: boolean | null = true,
        public type: "function" = "function",

    ) { }

    get schema(): FunctionTool {
        return {
            name: this.name,
            type: "function",
            description: this.description,
            strict: true,
            parameters: {
                type: "object",
                properties: this.parameters,
                required: Object.keys(this.parameters || {}),
                additionalProperties: false
            }
        }
    }
}

export function addSearchTerm(searchTerm: string, searchConfig: SearchConfig): string {
    if (searchConfig.queries.includes(searchTerm))
        return "Search term: " + searchTerm + " is already in the search configuration. Do not add it again."

    searchConfig.queries.push(searchTerm)
    return "Added search term: " + searchTerm + " to the search configuration."
}

export const addSearchTermTool: MyTools = new MyTools(
    "addSearchTerm",
    "Adds a search term to the search configuration. Use this tool to adjust which items are displayed.",
    {
        searchTerm: {
            type: "string",
            description: "The search term to add."
        }
    },
    addSearchTerm
)


export function removeSearchTerm(searchTerm: string, searchConfig: SearchConfig): string {
    if (!searchConfig.queries.includes(searchTerm))
        return "Search term: " + searchTerm + " is not in the search configuration."

    searchConfig.queries = searchConfig.queries.filter((curr: string) => curr !== searchTerm)
    return "Added search term: " + searchTerm + " to the search configuration."
}

export const removeSearchTermTool: MyTools = new MyTools(
    "removeSearchTerm",
    "Removes a search term from the search configuration. Use this tool to adjust which items are displayed.",
    {
        searchTerm: {
            type: "string",
            description: "The search term to remove."
        }
    },
    removeSearchTerm
)

