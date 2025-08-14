"use client"
import react from "react";
import { Message } from "./model/Message"
import getResponse from "./network/chat";
import Chat from "./react_components/Chat";
import { Grid } from "@mui/material";
import { CollectionName, CollectionDisplay } from "./react_components/ItemDisplay";

import { SearchConfig, Item, ItemCollection } from "./model/ItemDomain";
import { BackendResponse } from "./model/ResponseDomain";
import getDataFromJson, { ingestData } from "./network/loadData";
import { getAllItems } from "./network/items";

export default function Home() {
    const [messages, setMessages] = react.useState<Array<Message>>([])
    const inputAllowed = true

    const [collection, setCollection] = react.useState<ItemCollection | null>(null)
    const [searchConfig, setFilterConfig] = react.useState<SearchConfig>(new SearchConfig(new Set()))
    const [displayedItems, setDisplayedItems] = react.useState<Array<Item>>([])

    const availableCollections: Array<CollectionName> = ["Candidates", "Essential Home Improvement Tools and Materials"]
    const [selectedCollection, setSelectedCollection] = react.useState<CollectionName>("Candidates")


    const handleNewMessage = (message: Message) => {
        setMessages(curr => [...curr, message])

        getResponse([...messages, message], searchConfig, collection?.id ?? null)
            .then((response: BackendResponse) => {
                setMessages(response.messages)
                setFilterConfig(response.searchConfig)
            })
    }

    const updateDisplayedItems = (searchConfig: SearchConfig, collection: ItemCollection) => {
        collection.applySearchConfig(searchConfig)
        setCollection(collection)
        setDisplayedItems(collection.searchResults)
        console.log("Updated displayed items with search config:", searchConfig, "and collection:", collection)
    }

    const ingestDataFromJson = async (collectionName: string) => {
        const response = await getDataFromJson(collectionName)
        console.log("Ingested data from JSON.", response)
        ingestData(response)
    }

    react.useEffect(() => {
        getAllItems()
            .then((items: Array<ItemCollection>) => {
                const titleMatches = items
                    .filter((collection: ItemCollection) => collection.title === selectedCollection)

                if (titleMatches.length === 1) {
                    updateDisplayedItems(searchConfig, titleMatches[0])
                } else {
                    console.warn("No matching collection found for title:", selectedCollection, "Available collections:", items.map(c => c.title))
                    setCollection(null)
                }
            })
    }, [selectedCollection])

    const onQueryDismiss = (query: string) => {
        setFilterConfig((prev: SearchConfig) => {
            const newQueries = prev.queries
            newQueries.delete(query)
            return SearchConfig.copy(searchConfig, newQueries)
        })
    }

    react.useEffect(() => {
        if (collection)
            updateDisplayedItems(searchConfig, collection)

    }, [searchConfig])

    return (
        <Grid
            container
            spacing={2}
            height="99vh"
            padding="1vh"
        >
            <Grid size={{ xs: 12, md: 5 }}>
                <Chat
                    messages={messages}
                    handleNewMessage={handleNewMessage}
                    inputAllowed={inputAllowed}
                    style={{
                        height: "98vh",
                    }}
                />
            </Grid>
            <Grid
                size={{ xs: 12, md: 7 }}
                style={{
                    textAlign: "center",
                    height: "98vh",
                    overflow: "scroll",
                    paddingTop: "1vh",
                }}
            >
                <CollectionDisplay
                    searchConfig={searchConfig}
                    availableCollections={availableCollections}
                    selectedCollection={selectedCollection}
                    setSelectedCollection={setSelectedCollection}
                    displayedItems={displayedItems}
                    onQueryDismiss={onQueryDismiss}
                    ingestDataFromJson={ingestDataFromJson}
                />
            </Grid>
        </Grid >
    );
}

