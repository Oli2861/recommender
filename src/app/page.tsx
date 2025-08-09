"use client"
import react from "react";
import { Message } from "./model/Message"
import getResponse from "./network/chat";
import Chat from "./react_components/Chat";
import { Button, Grid } from "@mui/material";
import { SimpleItemCollectionDisplay } from "./react_components/ItemDisplay";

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


    const handleNewMessage = (message: Message) => {
        setMessages(curr => [...curr, message])

        getResponse([...messages, message], searchConfig)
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

    const ingestDataFromJson = async () => {
        const response = await getDataFromJson()
        console.log("Ingested data from JSON.", response)
        ingestData(response)
    }

    react.useEffect(() => {
        getAllItems()
            .then((items: Array<ItemCollection>) => {
                if (items.length > 1)
                    throw new Error("Multiple item collections found, expected only one.")
                const usedCollection = items[0] // TODO: handle multiple collections
                console.log("Fetched items:", items)
                updateDisplayedItems(searchConfig, usedCollection)
            })
    }, [])

    const onQueryDismiss = (query: string) => {
        setFilterConfig((prev: SearchConfig) => {
            const newQueries = prev.queries
            newQueries.delete(query)
            return SearchConfig.copy(searchConfig, newQueries)
        })
    }

    react.useEffect(() => {
        /*
        async function updateSearchResults() {
            const results: Array<Item> = await search(searchConfig)
            setDisplayedItems(results)
            return results
        }
    
        updateSearchResults()
            .then((results) => console.log("Search results updated to:", JSON.stringify(results)))
            .catch((error) => { console.error("Error while updating search results:", error) })
        */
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
            {false &&
                <Button
                    variant="contained"
                    onClick={() => { ingestDataFromJson() }}
                >
                    Load Items
                </Button>
            }
            <Grid size={{ xs: 12, md: 4 }}>
                <Chat
                    messages={messages}
                    handleNewMessage={handleNewMessage}
                    inputAllowed={inputAllowed}
                    style={{
                        height: "100%",
                    }}
                />
            </Grid>
            <Grid size={{ xs: 12, md: 8 }}>
                {collection &&
                    <SimpleItemCollectionDisplay
                        collection={displayedItems}
                        searchConfig={searchConfig}
                        style={{
                            height: "100%",
                        }}
                        onQueryDismiss={onQueryDismiss}
                    />
                }
            </Grid>
        </Grid >
    );
}

