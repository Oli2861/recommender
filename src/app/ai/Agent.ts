import OpenAI from 'openai'
import { ChatRole } from "@/app/model/ChatRole"
import { Message } from "@/app/model/Message"
import { AzureOpenAI } from "openai/azure.js"
import { SearchConfig } from "@/app/model/ItemDomain"
import { addSearchTermTool, removeSearchTermTool, MyTools } from "./Tools";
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
        this.tools = [addSearchTermTool, removeSearchTermTool];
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
            if (tool.name === "addSearchTerm" || tool.name === "removeSearchTerm")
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

    async respond(messages: Array<Message>, currentSearchConfig: SearchConfig): Promise<[Array<Message>, SearchConfig]> {
        const read = await this.itemService.getAllItemCollections()
        if (read.length > 1 || read.length === 0) {
            throw new AgentError("Expected exactly one item collection, but found " + read.length);
        }
        const itemCollection = read[0]

        const history: Array<any> = messages.map((msg: Message) => { return { role: msg.role, content: msg.content } })

        console.log(JSON.stringify(this.tools, null, 4))

        while (true) {
            itemCollection.applySearchConfig(currentSearchConfig)

            // await this.itemService.search(currentSearchConfig)
            const systemMessage = new Message(ChatRole.DEVELOPER, `You are an AI assistant that helps users find items based on their queries.\nYou can use tools the "addSearchTerm" tool to add queries to the search configuration and use "removeSearchTerm" to remove unsuitable queries. Queries are matched against the descriptions to find suitable items.\nIf the users utterances are too broad to find suitable items, ask him to refine his intent.\n<SearchConfiguration>${currentSearchConfig.xml()}</SearchConfiguration><CompleteCollection>${itemCollection.allItems().map((item) => item.xml())}</CompleteCollection><DisplayedCollection>${itemCollection.searchResults.map((item) => item.xml())}</DisplayedCollection>`)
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
    /*

    async getDesirableProperties(messages: Array<Message>, currentSearchConfig: SearchConfig, collection: ItemCollection): Promise<SearchConfig> {
        const KeywordCollection = z.object({
            keywords: z.array(z.string())
        })
        const systemMessage = new Message(ChatRole.SYSTEM, `Background:A query is a keyword, desirable should include.\nTask: Derive a list of relevant keyword **query** the available items.\nCurrent queries: ${JSON.stringify(currentSearchConfig)}\nCurrently display: ${JSON.stringify(collection)}`)
        // const systemMessage = new Message(ChatRole.SYSTEM, `Task: Derive a list of relevant keyword to narrow down the users search`)

        const response = await this.client.responses.parse({
            model: this.modelName,
            input: [...messages, systemMessage],
            text: {
                format: zodTextFormat(KeywordCollection, "keyword_collection"),
            },
        })

        const parsedResponse = response.output_parsed
        if (!parsedResponse || !Array.isArray(parsedResponse.keywords)) {
            throw new AgentError("Failed to parse response from Azure OpenAI");
        }
        return new SearchConfig(parsedResponse.keywords)
    }

    async chatResponse(messages: Array<Message>, currentSearchConfig: SearchConfig, collection: ItemCollection): Promise<Message> {
        if (this.modelName === undefined)
            throw new Error("AZURE_OPENAI_LLM_DEPLOYMENT_NAME_gpt_4o is not set")

        const systemMessage = new Message(ChatRole.SYSTEM, `Current queries (Assistant-provided): ${JSON.stringify(currentSearchConfig)}\nCurrently display: ${JSON.stringify(collection)}`)
        const completion: ChatCompletion = await this.client.chat.completions.create(
            {
                model: this.modelName,
                messages: [...messages, systemMessage]
            }
        )

        const firstChoice = completion.choices[0].message.content
        if (firstChoice === null) {
            console.error("getResponse: Didnt get a chat completion back")
            throw new AgentError("Didnt get a chat completion back")
        }
        if (typeof firstChoice !== "string") {
            console.error("getResponse: Didnt get a string back")
            throw new AgentError("Didnt get a string back")
        }
        return new Message(ChatRole.ASSISTANT, firstChoice)
    }
    */
}
