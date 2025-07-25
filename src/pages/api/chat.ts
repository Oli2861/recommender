import type { NextApiRequest, NextApiResponse } from 'next'
import { ChatRole } from "@/app/model/ChatRole"
import { Message } from "@/app/model/Message"
import { AzureOpenAI } from "openai/azure.js"
import { ChatCompletion } from "openai/resources.js"
import { FilterConfig, ItemCollection } from "@/app/model/ItemDomain"
import { zodResponseFormat, zodTextFormat } from "openai/helpers/zod";
import { z } from "zod";
import { BackendResponse } from '@/app/model/ResponseDomain'
import { BackendRequest } from '@/app/model/RequestDomain'

class GenerationError extends Error {
}


const modelName: string | undefined = process.env.AZURE_OPENAI_LLM_DEPLOYMENT_NAME_gpt_4o

function getClient() {
    const apiVersion = process.env.AZURE_OPENAI_VERSION
    const apiKey = process.env.AZURE_OPENAI_API_KEY
    const endpoint = process.env.AZURE_OPENAI_ENDPOINT
    console.log("Environment Variables:", {
        apiVersion,
        apiKey: "***" + apiKey?.slice(-4),
        endpoint,
        modelName
    });

    if (!apiVersion || !apiKey || !endpoint || !modelName) {
        throw Error([
            'Missing or invalid environment variables:',
            !apiVersion && '- AZURE_OPENAI_VERSION',
            !apiKey && '- AZURE_OPENAI_API_KEY',
            !endpoint && '- AZURE_OPENAI_ENDPOINT',
            !modelName && '- AZURE_OPENAI_LLM_DEPLOYMENT_NAME_gpt_4o'
        ].filter(Boolean).join('\n'));
    }
    return new AzureOpenAI({
        apiVersion: "2024-02-15-preview",
        apiKey: apiKey,
        endpoint: endpoint
    })
}

const client = getClient()

async function test() {
    const Step = z.object({
        explanation: z.string(),
        output: z.string(),
    });

    const MathReasoning = z.object({
        steps: z.array(Step),
        final_answer: z.string(),
    });

    if (modelName === undefined)
        throw new GenerationError("AZURE_OPENAI_LLM_DEPLOYMENT_NAME_gpt_4o is not set")
    const completion = await client.chat.completions.parse({
        model: modelName,
        messages: [
            { role: "system", content: "You are a helpful math tutor. Guide the user through the solution step by step." },
            { role: "user", content: "how can I solve 8x + 7 = -23" },
        ],
        response_format: zodResponseFormat(MathReasoning, "math_reasoning"),
    });

    const math_reasoning = completion.choices[0].message

    // If the model refuses to respond, you will get a refusal message
    if (math_reasoning.refusal) {
        console.log(math_reasoning.refusal);
    } else {
        console.log(math_reasoning.parsed);
    }
}

async function getDesirableProperties(messages: Array<Message>, currentFilterConfig: FilterConfig, collection: ItemCollection): Promise<FilterConfig> {
    test()

    const KeywordCollection = z.object({
        keywords: z.array(z.string())
    })
    const systemMessage = new Message(ChatRole.SYSTEM, `Task: Derive a list of relevant keyword to narrow down the users search.\nCurrent filters: ${JSON.stringify(currentFilterConfig)}\nCurrently display: ${JSON.stringify(collection)}`)
    // const systemMessage = new Message(ChatRole.SYSTEM, `Task: Derive a list of relevant keyword to narrow down the users search`)

    const response = await client.responses.parse({
        model: modelName,
        input: [...messages, systemMessage],
        text: {
            format: zodTextFormat(KeywordCollection, "keyword_collection"),
        },
    })
    
    const parsedResponse = response.output_parsed
    if (!parsedResponse || !Array.isArray(parsedResponse.keywords)) {
        throw new GenerationError("Failed to parse response from Azure OpenAI");
    }
    return new FilterConfig(parsedResponse.keywords)
}

async function chatResponse(messages: Array<Message>, currentFilterConfig: FilterConfig, collection: ItemCollection): Promise<Message> {
    if (modelName === undefined)
        throw new Error("AZURE_OPENAI_LLM_DEPLOYMENT_NAME_gpt_4o is not set")

    const systemMessage = new Message(ChatRole.SYSTEM, `Current filters (Assistant-provided): ${JSON.stringify(currentFilterConfig)}\nCurrently display: ${JSON.stringify(collection)}`)
    const completion: ChatCompletion = await client.chat.completions.create(
        {
            model: modelName,
            messages: [...messages, systemMessage]
        }
    )

    const firstChoice = completion.choices[0].message.content
    if (firstChoice === null) {
        console.error("getResponse: Didnt get a chat completion back")
        throw new GenerationError("Didnt get a chat completion back")
    }
    if (typeof firstChoice !== "string") {
        console.error("getResponse: Didnt get a string back")
        throw new GenerationError("Didnt get a string back")
    }
    return new Message(ChatRole.ASSISTANT, firstChoice)
}


export default async function handler(
    req: NextApiRequest,
    res: NextApiResponse
) {

    if (req.method !== 'POST') {
        res.setHeader('Allow', ['POST'])
        res.status(405).json({ error: `Method ${req.method} Not Allowed` })
        return
    }
    const validatedRequest = BackendRequest.schema.safeParse(req.body)
    if (!validatedRequest.success) {
        console.error("getResponse: Invalid request body:", validatedRequest.error)
        res.status(400).json({ error: "Invalid request body" })
        return
    }
    const { messages, collection, currentFilterConfig } = validatedRequest.data

    const filterConfig = await getDesirableProperties(messages, currentFilterConfig, collection)
    const responseMsg = await chatResponse(messages, filterConfig, collection)
    const response = new BackendResponse([...messages, responseMsg], filterConfig)

    try {
        res.status(200).json(response)
    } catch (error: any) {
        console.error("getResponse: Encountered an error while getting a completion: " + error)
        if (error.message === undefined) {
            console.error("getResponse: Error message is undefined, using 'Unknown error'")
            res.status(500).json({ error: `Encountered an error while obtaining a response: ${error.toString()}` })
        } else {
            const errorMessage = error.message
            res.status(500).json({ error: `Encountered an error while obtaining a response: ${errorMessage}` })
        }
    }
}
