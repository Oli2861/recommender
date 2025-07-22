import type { NextApiRequest, NextApiResponse } from 'next'
import { ChatRole } from "@/app/model/ChatRole"
import { Message } from "@/app/model/Message"
import { AzureOpenAI } from "openai/azure.js"
import { ChatCompletion } from "openai/resources.js"

class GenerationError extends Error {
}


function getClient() {
    const apiVersion = process.env.AZURE_OPENAI_VERSION
    const apiKey = process.env.AZURE_OPENAI_API_KEY
    const endpoint = process.env.AZURE_OPENAI_ENDPOINT
    console.log("Environment Variables:", {
        apiVersion,
        apiKey: "***" + apiKey?.slice(-4),
        endpoint
    });

    if (!apiVersion || !apiKey || !endpoint) {
        throw Error([
            'Missing or invalid environment variables:',
            !apiVersion && '- AZURE_OPENAI_VERSION',
            !apiKey && '- AZURE_OPENAI_API_KEY',
            !endpoint && '- AZURE_OPENAI_ENDPOINT'
        ].filter(Boolean).join('\n'));
    }
    return new AzureOpenAI({
        apiVersion: "2024-02-15-preview",
        apiKey: apiKey,
        endpoint: endpoint
    })
}

const client = getClient()


export default async function handler(
    req: NextApiRequest,
    res: NextApiResponse
) {

    if (req.method !== 'POST') {
        res.setHeader('Allow', ['POST'])
        res.status(405).json({ error: `Method ${req.method} Not Allowed` })
    }
    if (req.body === undefined || req.body.messages === undefined)
        res.status(400).json({ error: "Invalid request body" })


    const messages: Array<Message> = req.body.messages
    console.log(`Prompt: ${messages}`)
    if (messages.length < 1)
        res.status(400).json({ error: "Empty messages array" })


    const modelName: string | undefined = process.env.AZURE_OPENAI_LLM_DEPLOYMENT_NAME_gpt_4o
    if (modelName === undefined)
        throw new Error("AZURE_OPENAI_LLM_DEPLOYMENT_NAME_gpt_4o is not set")

    try {

        const completion: ChatCompletion = await client.chat.completions.create(
            {
                model: modelName,
                messages: messages
            }
        )

        const firstChoice = completion.choices[0].message.content
        if (firstChoice === null) {
            console.error("getResponse: Didnt get a chat completion back")
            throw new GenerationError("Didnt get a chat completion back")
        }

        res.status(200).json({ message: new Message(ChatRole.ASSISTANT, firstChoice) })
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
