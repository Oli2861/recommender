import OpenAI from 'openai'
import { ChatRole } from "@/app/model/ChatRole"
import { Message } from "@/app/model/Message"
import { AzureOpenAI } from "openai/azure.js"
import { SearchConfig } from "@/app/model/ItemDomain"
import { addSearchTermTool, removeSearchTermTool, MyTools, addMultipleSearchTermsTool } from "./Tools";
import { ResponseFunctionToolCall, ResponseOutputItem, ResponseOutputRefusal, ResponseOutputText } from "openai/resources/responses/responses.mjs";
import { ResponseInputItem, Tool } from "openai/resources/responses/responses.js";
import { ItemService } from '../api/service/ItemService'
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

    handleToolCall(toolCall: ResponseFunctionToolCall, searchConfig: SearchConfig): [ResponseInputItem.FunctionCallOutput, string] {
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
            if (tool.name === "addSearchTerm" || tool.name === "removeSearchTerm" || tool.name === "addMultipleSearchTerms")
                args.searchConfig = searchConfig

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
            return [responseMsg, resultString];
        } catch (error) {
            console.error(`Error executing tool ${toolName}:`, error);
            throw new AgentError(`Error executing tool ${toolName}`);
        }
    }

    async respond(
        messages: Array<Message>,
        currentSearchConfig: SearchConfig,
        selectedCollectionId: number | null
    ): Promise<[Array<Message>, SearchConfig]> {
        if(selectedCollectionId === null)
            throw new AgentError("Selected collection ID is null. Please provide a valid collection ID.");
        const itemCollection = await this.itemService.getById(selectedCollectionId);
        if (!itemCollection)
            throw new AgentError(`Item collection with ID ${selectedCollectionId} not found.`);

        const history: Array<any> = messages.map((msg: Message) => { return { role: msg.role, content: msg.content } })

        while (true) {
            itemCollection.applySearchConfig(currentSearchConfig)

            const systemMessage = new Message(ChatRole.DEVELOPER, `You are an AI assistant that helps users find items based on their queries.\nYou can use tools the "addSearchTerm" tool to add queries to the search configuration and use "removeSearchTerm" to remove unsuitable queries. Queries are matched against the descriptions to **order** suitable items. Make sure that your queries lead to an ordering of the items that help the user to find suitable items fast (i.e. most relevant first).\n<SearchConfiguration>${currentSearchConfig.xml()}</SearchConfiguration><Collection>${itemCollection.allItems().map((item) => item.xml())}</Collection><CollectionWithOrdering>${itemCollection.searchResults.map((item) => item.xml())}</CollectionWithOrdering>`)
            history.push(systemMessage)

            console.debug("Current messages:", JSON.stringify(history, null, 4))
            const response = await this.client.responses.create({
                model: this.modelName,
                input: history,
                tools: this.toolSchemas,
            })
            const output: ResponseOutputItem = response.output[0]

            if (output.type === "message") {
                const text: string = output
                    .content
                    .map((item: ResponseOutputText | ResponseOutputRefusal) => item.type === "output_text" ? item.text : `The model refused to answer: ${item.refusal}`)
                    .join("\n")
                const newMessage = new Message(ChatRole.ASSISTANT, text)
                messages.push(newMessage)
                return [messages, currentSearchConfig]
            } else if (output.type === "function_call") {
                const [responseMsg, resultString] = this.handleToolCall(output, currentSearchConfig)
                console.log("Tool call result:", resultString)
                history.push(output)
                history.push(responseMsg)

                // const supplementaryMessage = new Message(ChatRole.SYSTEM, `Executed tool call: ${toolCall.function.name}\nwith arguments: ${toolCall.function.arguments}\n Result: ${resultString}`)
                // history.push(supplementaryMessage)
                continue
            } else {
                console.error("Unexpected response type:", output.type);
                throw new AgentError(`Unexpected response type: ${output.type}`);
            }
            throw new AgentError("Unexpected response format.");
        }

    }
}
