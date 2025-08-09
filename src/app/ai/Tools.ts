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

function addSearchTerm(searchTerm: string, searchConfig: SearchConfig): string {
    if (searchConfig.queries.has(searchTerm))
        return "Search term: " + searchTerm + " is already in the search configuration. Do not add it again."

    searchConfig.queries.add(searchTerm)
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

function addMultipleSearchTerms(searchTerms: string[], searchConfig: SearchConfig): string {
    if (searchTerms.length === 0)
        return "No search terms provided to add."
    const addedTerms: string[] = [];
    const alreadyExists: string[] = [];
    for (const term of searchTerms) {
        if (searchConfig.queries.has(term)) {
            alreadyExists.push(term);
        } else {
            searchConfig.queries.add(term);
            addedTerms.push(term);
        }
    }
    let result = "";
    if (addedTerms.length > 0) {
        result += "Added search terms: " + addedTerms.join(", ") + " to the search configuration.\n";
    }
    if (alreadyExists.length > 0) {
        result += "Search terms: " + alreadyExists.join(", ") + " are already in the search configuration. Do not add them again.";
    }
    return result;
}

export const addMultipleSearchTermsTool: MyTools = new MyTools(
    "addMultipleSearchTerms",
    "Adds multiple search terms to the search configuration. Use this tool to adjust which items are displayed.",
    {
        searchTerms: {
            type: "array",
            items: {
                type: "string"
            },
            description: "The search terms to add."
        }
    },
    addMultipleSearchTerms
)

function removeSearchTerm(searchTerm: string, searchConfig: SearchConfig): string {
    if (!searchConfig.queries.has(searchTerm))
        return "Search term: " + searchTerm + " is not in the search configuration."

    searchConfig.queries.delete(searchTerm)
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

