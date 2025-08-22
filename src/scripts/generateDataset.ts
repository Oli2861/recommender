import { getAzureClient, getClient } from "@/app/ai/Agent";
import { Item, ItemCollection, ItemCollectionSection } from "@/app/model/ItemDomain";
import { writeFile } from "fs";
import { zodTextFormat } from "openai/helpers/zod.mjs";
import { Image, ImageGenerateParamsNonStreaming, ImagesResponse } from "openai/resources/images.mjs";
import { ResponseInputItem } from "openai/resources/responses/responses.mjs";
import { z } from "zod";
import { BaseResponse, EngineParameters, getJson } from "serpapi";

const [client, modelName, _] = process.env.USE_AZURE === "true" ? getAzureClient() : getClient()

class ImageObtainError extends Error {
    constructor(message: string) {
        super(message);
        this.name = "ImageObtainError";
    }
}

async function generateCollection(
    instructions: string,
    numberOfSections: number,
    numberOfItemsPerSection: number,
    pathToStoreImages: string
): Promise<ItemCollection> {
    const messages: Array<ResponseInputItem> = [
        {
            role: "developer",
            content: `You are an expert in generating item collections based on the provided instructions. Your task is to create a collection that will be used to store items.`
        },
        {
            role: "user",
            content: instructions,
        }
    ]
    const schema = z.object({
        title: z.string(),
        description: z.string(),
    });
    const response = await client.responses.parse({
        model: modelName,
        input: messages,
        text: {
            format: zodTextFormat(schema, "ItemCollectionSchema"),
        },
    })
    const parsed = response.output_parsed
    if (!parsed) {
        throw new Error("Failed to parse response");
    }

    const collection = new ItemCollection(
        null,
        parsed.title,
        parsed.description,
        []
    )

    for (let i = 0; i < numberOfSections; i++) {
        const section = await generateSection(instructions, collection.xml(), numberOfItemsPerSection, pathToStoreImages);
        collection.sections.push(section);
    }

    return collection;
}

async function generateSection(
    instructions: string,
    collectionXML: string,
    numberOfItemsPerSection: number,
    pathToStoreImages: string
): Promise<ItemCollectionSection> {
    const messages: Array<ResponseInputItem> = [
        {
            role: "user",
            content: instructions,
        },
        {
            role: "developer",
            content: "You are an expert in generating item collection sections based on the provided collection XML and existing section XML. Your task is to create a section that will be added to the collection. A section contains relatively similar items that can be grouped together. The section should have a title, description, and a set of items that are relevant to the collection.",
        },
        {
            role: "user",
            content: `Collection: ${collectionXML}`,
        }
    ]

    const schema = z.object({
        title: z.string(),
        description: z.string(),
    })
    const response = await client.responses.parse({
        model: modelName,
        input: messages,
        text: {
            format: zodTextFormat(schema, "ItemCollectionSectionSchema"),
        },
    })
    const parsed = response.output_parsed
    if (!parsed) {
        throw new Error("Failed to parse response");
    }
    const section = new ItemCollectionSection(
        null,
        parsed.title,
        parsed.description,
        null,
        []
    )

    for (let i = 0; i < numberOfItemsPerSection; i++) {
        const itemXML = await generateItem(instructions, section.xml(), pathToStoreImages);
        if (!itemXML) {
            console.warn("Item generation returned null, skipping item creation.");
            continue;
        }
        section.items.push(itemXML);
    }

    return section;
}

async function generateImage(
    instructions: string,
    path: string
) {
    const params = {
        model: "gpt-image-1",
        prompt: instructions,
        n: 1,
        size: "1024x1024",
        stream: false,
    } satisfies ImageGenerateParamsNonStreaming;
    // @ts-ignore
    const response: ImagesResponse = await client.images.generate(params);
    if (!response || !response.data || response.data.length === 0) {
        throw new ImageObtainError("Failed to generate image");
    }
    const img: Image = response.data[0];
    const b64Json = img.b64_json;
    if (!b64Json) {
        throw new ImageObtainError("Image data is empty");
    }

    const imageBuffer = Buffer.from(b64Json, "base64");
    writeFile(
        path,
        imageBuffer,
        "base64",
        (err) => {
            if (err) {
                console.error("Error writing image file:", err);
            } else {
                console.log("Image saved as output.png");
            }
        }
    );
}


async function saveImageToFile(
    imageUrl: string,
    directoryPath: string
): Promise<string> {

    const response = await fetch(imageUrl);
    if (!response.ok) {
        throw new ImageObtainError(`Failed to fetch image from ${imageUrl}`);
    }

    const buffer = await response.blob();
    const arrayBuffer = await buffer.arrayBuffer();
    const imageBuffer = Buffer.from(arrayBuffer);
    const fileName = `${Date.now()}-${Math.random().toString(36).substring(2, 15)}.png`;
    const filePath = `${directoryPath}${fileName}`;

    return new Promise((resolve, reject) => {
        writeFile(filePath, imageBuffer, (err) => {
            if (err) {
                console.error("Error writing image file:", err);
                reject(new ImageObtainError("Failed to save image to file"));
            } else {
                console.log("Image saved as", fileName);
                resolve(filePath);
            }
        });
    });
}

async function getImageThroughSearch(
    query: string,
    directoryPath: string,
    googleSearchLanguage: string = "en",
    googleSearchCountry: string = "us"
): Promise<string> {
    const params: EngineParameters = {
        engine: "google_images",
        google_domain: "google.com",
        q: query,
        hl: googleSearchLanguage,
        gl: googleSearchCountry,
        api_key: process.env.SERPAPI_KEY,
    }

    const jsonResponse: BaseResponse = await getJson(params)
    // console.info("Image search results:", jsonResponse);

    const schema = z.object({
        images_results: z.array(z.object({
            position: z.number(),
            thumbnail: z.string(),
            related_content_id: z.string(),
            serpapi_related_content_link: z.string(),
            source: z.string(),
            source_logo: z.string(),
            title: z.string(),
            link: z.string(),
            original: z.string(),
            original_width: z.number(),
            original_height: z.number(),
            is_product: z.boolean(),
        })),
    })

    const parsedResponse = schema.safeParse(jsonResponse);
    if (!parsedResponse.success) {
        console.error("Failed to parse response:", parsedResponse.error);
        throw new ImageObtainError("Failed to parse response from image search");
    }
    const imagesResults = parsedResponse.data.images_results;
    if (!imagesResults || imagesResults.length == 0)
        throw new ImageObtainError("No images found for the query");

    const firstImage = imagesResults[0];
    const imageUrl = firstImage.original;

    return await saveImageToFile(imageUrl, directoryPath);
}

async function generateItem(
    instructions: string,
    sectionXML: string,
    pathToStoreImages: string = "public/resources/"
): Promise<Item | null> {
    const messages: Array<ResponseInputItem> = [
        {
            role: "user",
            content: instructions,
        },
        {
            role: "developer",
            content: `You are an expert in generating items based on the provided section XML. Your task is to create an item that will be added to the section ${sectionXML}. You will generate a title, description, and an image search query for the item. The item should be relevant to the section. The image search query should be a concise description of the item that can be used to find an image for it.`,
        },
        {
            role: "user",
            content: `Section: ${sectionXML}`,
        }
    ]
    const schema = z.object({
        title: z.string(),
        description: z.string(),
        imageSearchQuery: z.string()
    })
    const response = await client.responses.parse({
        model: modelName,
        input: messages,
        text: {
            format: zodTextFormat(schema, "ItemSchema"),
        },
    })
    const parsed = response.output_parsed
    if (!parsed) {
        throw new Error("Failed to parse response");
    }

    try {
        let imageUrl = await getImageThroughSearch(parsed.imageSearchQuery, pathToStoreImages);
        if (imageUrl.startsWith("public"))
            imageUrl = imageUrl.slice("public".length)
        return new Item(
            null,
            parsed.title,
            parsed.description,
            imageUrl,
        )
    } catch (error) {
        console.error("Error obtaining image:", error);
        return null
    }

}

/*
getImageThroughSearch("schraube mit kleinem kopf")
    .then((filePath) => {
        console.log("Image saved at:", filePath);
    })
    .catch((error) => {
        console.error("Error:", error);
    });
    */

const pathToStoreResults = "public/resources/"
const itemCollection = await generateCollection("Generate a collection of notebooks for the purpose of a) Gaming, b) Work, c) Software Development in AI", 3, 6, pathToStoreResults);
// Save collection as json to file
writeFile(
    `${pathToStoreResults}itemCollection.json`,
    JSON.stringify(itemCollection, null, 4),
    (err) => {
        if (err) {
            console.error("Error writing item collection file:", err);
        } else {
            console.log("Item collection saved as itemCollection.json");
        }
    }
);
