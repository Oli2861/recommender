import OpenAI from 'openai'
import { z } from 'zod';
import { ChatRole } from "@/app/model/ChatRole"
import { Message } from "@/app/model/Message"
import { AzureOpenAI } from "openai/azure.js"
import { Item, ItemCollection, SearchConfig } from "@/app/model/ItemDomain"
import { addSearchTermTool, removeSearchTermTool, MyTools, addMultipleSearchTermsTool } from "./Tools";
import { EasyInputMessage, ResponseFunctionToolCall, ResponseOutputItem, ResponseOutputRefusal, ResponseOutputText, ResponseReasoningItem } from "openai/resources/responses/responses.mjs";
import { ResponseInputItem, Tool } from "openai/resources/responses/responses.js";
import { ItemService } from '../api/service/ItemService'
import { zodTextFormat } from 'openai/helpers/zod.mjs';
import { Citation } from '../model/Citation';
class AgentError extends Error {
}

export function getClient(): [OpenAI, string, string] {
    const modelName: string | undefined = process.env.OPENAI_MODEL_NAME
    const embeddingModelName: string | undefined = process.env.OPENAI_EMBEDDING_MODEL_NAME
    const apiKey = process.env.OPENAI_API_KEY

    console.log("Environment Variables (OAI):", {
        apiKey: "***" + apiKey?.slice(-4),
        modelName,
        embeddingModelName
    });
    if (!apiKey || !modelName || !embeddingModelName) {
        throw Error([
            'Missing or invalid environment variables:',
            !apiKey && '- AZURE_OPENAI_API_KEY',
            !modelName && '- AZURE_OPENAI_LLM_DEPLOYMENT_NAME_gpt_4o',
            !embeddingModelName && '- OPENAI_EMBEDDING_MODEL_NAME'
        ].filter(Boolean).join('\n'));
    }

    return [
        new OpenAI({ apiKey: apiKey }),
        modelName,
        embeddingModelName
    ]
}

export function getAzureClient(): [AzureOpenAI, string, string] {
    const modelName: string | undefined = process.env.AZURE_OPENAI_LLM_DEPLOYMENT_NAME_gpt_4o
    const embeddingModelName: string | undefined = process.env.OPENAI_EMBEDDING_MODEL_NAME
    const apiVersion = process.env.AZURE_OPENAI_VERSION
    const apiKey = process.env.AZURE_OPENAI_API_KEY
    const endpoint = process.env.AZURE_OPENAI_ENDPOINT
    console.log("Environment Variables (Azure OAI):", {
        apiVersion,
        apiKey: "***" + apiKey?.slice(-4),
        endpoint,
        modelName,
        embeddingModelName
    });

    if (!apiVersion || !apiKey || !endpoint || !modelName || !embeddingModelName) {
        throw Error([
            'Missing or invalid environment variables:',
            !apiVersion && '- AZURE_OPENAI_VERSION',
            !apiKey && '- AZURE_OPENAI_API_KEY',
            !endpoint && '- AZURE_OPENAI_ENDPOINT',
            !modelName && '- AZURE_OPENAI_LLM_DEPLOYMENT_NAME_gpt_4o',
            !embeddingModelName && '- OPENAI_EMBEDDING_MODEL_NAME'
        ].filter(Boolean).join('\n'));
    }
    return [
        new AzureOpenAI({
            apiVersion: "2024-02-15-preview",
            apiKey: apiKey,
            endpoint: endpoint
        }),
        modelName,
        embeddingModelName
    ]
}

export class Agent {

    private readonly client: OpenAI
    private readonly modelName: string
    private readonly tools: Array<MyTools>
    private readonly toolSchemas: Array<Tool>

    constructor(
        private readonly itemService: ItemService
    ) {
        const [client, modelName, embeddingModelName] = process.env.USE_AZURE === "true" ? getAzureClient() : getClient()
        this.client = client as OpenAI
        this.modelName = modelName
        this.tools = [addSearchTermTool, addMultipleSearchTermsTool, removeSearchTermTool];
        this.toolSchemas = new Array()
        this.tools.map((tool: MyTools) => tool.schema).forEach((toolSchema: Tool) => this.toolSchemas.push(toolSchema))
    }

    private async citationsForText(text: string, itemCollection: ItemCollection): Promise<Array<Citation>> {
        const itemText: string = itemCollection.allItems().map((item: Item) => item.xml(false, true)).join("\n")
        const textWithLineNumbers: string = text.split("\n").map((line: string, index: number) => `${index} | ${line}`).join("\n")

        const citationSchema = z.object({
            attributes: z.array(z.object({
                lineNumber: z.number(),
                relevantItems: z.array(z.string())
            }))
        })

        const response = await this.client.responses.parse({
            model: this.modelName,
            input: [
                {
                    role: "developer",
                    content: "You are an AI that helps to find relevant items from a given list for specific lines in a given text. For each line in the text, identify the most relevant items from the list that pertain to the content of that line. Return your results in a structured format, specifying the line number and the IDs of the relevant items. If no items are relevant for a particular line, return an empty array for that line."
                },
                {
                    role: "user",
                    content: `Items:\n${itemText}\n\nText with linue numbers:${textWithLineNumbers}`
                }
            ],
            text: {
                format: zodTextFormat(citationSchema, "citationSchema")
            }
        })

        const parsed = response.output_parsed
        if (parsed === null || parsed.attributes === undefined) {
            console.error("Agent: Invalid response from AI for citation generation:", response);
            throw new Error("Agent: Invalid response from AI for citation generation");
        }
        console.debug("Agent: Citation generation textWithLineNumbers: ", textWithLineNumbers);
        console.debug("Agent: Citation generation response:", JSON.stringify(parsed, null, 4));
        const citations: Array<Citation> = parsed.attributes
            .map((attr) => {
                const mappedItems: Array<Item | null> = attr.relevantItems
                    .map((itemId) => {
                        const foundItem = itemCollection.allItems().find((item) => item.id?.toString() === itemId)
                        if (!foundItem) {
                            console.warn(`Agent: Item with id ${itemId} not found in item collection.`);
                            return null
                        }
                        return foundItem
                    })
                    .filter((item): item is Item => item !== null)
                return {
                    lineNumber: attr.lineNumber,
                    relevantItems: mappedItems
                }
            })
            .map((curr) => Citation.validate(curr))
            .filter((citation) => citation.relevantItems.length > 0)
        return citations
    }


    handleToolCall(toolCall: ResponseFunctionToolCall, searchConfig: SearchConfig): [ResponseInputItem.FunctionCallOutput, string, boolean] {
        const toolName = toolCall.name
        const tool = this.tools.find(t => t.name === toolName);

        if (toolCall.id === undefined)
            throw new AgentError("Tool call id is undefined " + JSON.stringify(toolCall, null, 4));

        if (!tool) {
            console.error(`Tool ${toolName} not found`);
            throw new AgentError(`Tool ${toolName} not found`);
        }

        try {
            const args: any = JSON.parse(toolCall.arguments)
            let isRefreshSearchResults: boolean = false
            if (tool.name === "addSearchTerm" || tool.name === "removeSearchTerm" || tool.name === "addMultipleSearchTerms") {
                args.searchConfig = searchConfig
                isRefreshSearchResults = true
            }

            console.debug(`Executing tool ${toolName} with arguments:`, args);
            const result = tool.funtionReference(...Object.values(args));
            const resultString = JSON.stringify(result, null, 4);

            const responseMsg: ResponseInputItem.FunctionCallOutput = {
                call_id: toolCall.call_id,
                output: resultString,
                type: "function_call_output",
                id: null,
                status: "completed",
            };
            return [responseMsg, resultString, isRefreshSearchResults];
        } catch (error) {
            console.error(`Error executing tool ${toolName}:`, error);
            throw new AgentError(`Error executing tool ${toolName}`);
        }
    }

    private async agentLoop(
        history: Array<ResponseInputItem>,
        messages: Array<Message>,
        currentSearchConfig: SearchConfig,
    ): Promise<[Array<Message>, SearchConfig]> {
        let itemCollection = await this.itemService.search(currentSearchConfig)
        if (itemCollection === null) {
            throw new AgentError(`ItemCollection with id ${currentSearchConfig.collectionId} not found`);
        }

        let lastHistoryLength = 0;

        while (true) {
            const systemMessage: EasyInputMessage = {
                role: "developer",
                content: `You are an AI assistant that helps users find items based on their queries.\nYou can use tools the "addSearchTerm" tool to add queries to the search configuration and use "removeSearchTerm" to remove unsuitable queries. Queries are matched against the descriptions to **order** suitable items. Make sure that your queries lead to an ordering of the items that help the user to find suitable items fast (i.e. most relevant first). Make sure to sort the results before providing final answers towards the users questions.\n<SearchConfiguration>${currentSearchConfig.xml()}</SearchConfiguration><Collection>${itemCollection.allItems().map((item) => item.xml())}</Collection><CollectionWithOrdering>${itemCollection.searchResults.map((item) => item.xml())}</CollectionWithOrdering>`
            }
            history.push(systemMessage)

            if (history.length === lastHistoryLength) {
                console.error("Agent loop detected no progress in history length, exiting to prevent infinite loop. ", JSON.stringify(history, null, 4));
                throw new AgentError("Agent loop detected no progress in history length, exiting to prevent infinite loop.");
            }
            lastHistoryLength = history.length

            console.debug("Current messages:", JSON.stringify(history, null, 4))
            const response = await this.client.responses.create({
                model: this.modelName,
                input: history,
                tools: this.toolSchemas,
                // max_output_tokens: 500,
                reasoning: null
                // reasoning: {
                //     effort: null,
                // }
            })
            const outputItems: ResponseOutputItem[] = response.output
            console.debug("Agent received response:", JSON.stringify(response, null, 4))

            for (const [index, output] of outputItems.entries()) {

                if (output.type === "message") {

                    const text: string = output
                        .content
                        .map((item: ResponseOutputText | ResponseOutputRefusal) => item.type === "output_text" ? item.text : `The model refused to answer: ${item.refusal}`)
                        .join("\n")
                    // Add citations to the last message
                    const citations: Array<Citation> = await this.citationsForText(text, itemCollection)

                    const newMessage = new Message(ChatRole.ASSISTANT, text, citations)
                    messages.push(newMessage)
                    // Return to user
                    return [messages, currentSearchConfig]

                } else if (output.type === "reasoning") {

                    console.log("Processing reasoning step:", JSON.stringify(output, null, 4))
                    const content = output.content?.map((item) => item.text).join("\n") || ""
                    const summaries = output.summary.join("\n")

                    const isContentPresent = content.trim().length > 0
                    const isSummaryPresent = summaries.trim().length > 0


                    const text = isContentPresent || isSummaryPresent ? `Reasoning Summary: ${summaries}\nDetailed Reasoning: ${content}` : "Thinking... 🤔"

                    const citations: Array<Citation> = await this.citationsForText(text, itemCollection)
                    const reasoningMessage = new Message(ChatRole.SYSTEM, `${text}`, citations)

                    messages.push(reasoningMessage)
                    history.push(output)

                    if (output.status === "incomplete") {
                        if (response.incomplete_details?.reason === "max_output_tokens") {
                            const continueMessage = new Message(ChatRole.SYSTEM, `The previous reasoning step was incomplete due to max output tokens.`)
                            messages.push(continueMessage)
                            // Return with error to user
                            return [messages, currentSearchConfig]
                        } else {
                            throw new AgentError(`Reasoning step incomplete for unexpected reason: ${response.incomplete_details?.reason}`);
                        }
                    } else if (output.status === "in_progress") {
                        console.log("Reasoning step still in progress, continuing the loop to get more output.");
                        continue
                    } else if (output.status === "completed") {
                        // Return to user
                        return [messages, currentSearchConfig]
                    } else {
                        console.warn("Unexpected reasoning status:", JSON.stringify(output, null, 4));
                        if (index === outputItems.length - 1) {
                            throw new AgentError(`Unexpected reasoning status: ${output.status}`);
                        }
                        continue
                    }
                } else if (output.type === "function_call") {

                    const [responseMsg, resultString, isRefreshSearchResults] = this.handleToolCall(output, currentSearchConfig)
                    console.log("Tool call result:", resultString)

                    if (isRefreshSearchResults) {
                        itemCollection = await this.itemService.search(currentSearchConfig)
                        if (itemCollection === null) {
                            throw new AgentError(`ItemCollection with id ${currentSearchConfig.collectionId} not found after tool call`);
                        }
                    }

                    history.push(output)
                    history.push(responseMsg)

                    // const supplementaryMessage = new Message(ChatRole.SYSTEM, `Executed tool call: ${toolCall.function.name}\nwith arguments: ${toolCall.function.arguments}\n Result: ${resultString}`)
                    // history.push(supplementaryMessage)
                    continue
                } else {
                    console.error("Unexpected response type:", output.type);
                    throw new AgentError(`Unexpected response type: ${output.type}`);
                }
            }
        }
    }

    async respond(
        messages: Array<Message>,
        currentSearchConfig: SearchConfig,
    ): Promise<[Array<Message>, SearchConfig]> {
        const history: Array<any> = messages.map((msg: Message) => msg.forTextGeneration())
        return this.agentLoop(history, messages, currentSearchConfig);
    }
}
