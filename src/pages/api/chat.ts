import type { NextApiRequest, NextApiResponse } from 'next'
import { BackendResponse } from '@/app/model/ResponseDomain'
import { BackendRequest } from '@/app/model/RequestDomain'
import { Agent } from '@/app/ai/Agent'
import { ItemCollection } from '@/app/model/ItemDomain'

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
    const { messages, collection, searchConfig } = validatedRequest.data


    const agent = new Agent()
    const [newMessages, newSearchConfig, itemCollection] = await agent.respond(messages, searchConfig, collection as ItemCollection)
    const response = new BackendResponse(newMessages, newSearchConfig, itemCollection)
    console.log(`Response: ${JSON.stringify(response, null, 4)}`)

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
