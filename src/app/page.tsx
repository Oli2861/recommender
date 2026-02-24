"use client"
import react from "react";
import { Message } from "./model/Message"
import getResponse from "./network/chat";
import Chat from "./react_components/Chat";
import { Grid } from "@mui/material";

import { SearchConfig, ItemCollection, Item } from "./model/ItemDomain";
import { BackendResponse } from "./model/ResponseDomain";
import getDataFromJson, { ingestData } from "./network/loadData";
import { search } from "./network/search";
import { getAllCollections } from "./network/items";
import { hideScrollbarStyle } from "./utils/reactUtils";
import { ContextDisplay } from "./react_components/ContextDisplay";

export default function Home() {
    const [messages, setMessages] = react.useState<Array<Message>>([])
    const inputAllowed = true

    const [collection, setCollection] = react.useState<ItemCollection | null>(null)
    const [searchConfig, setFilterConfig] = react.useState<SearchConfig>(new SearchConfig(new Set(), 40, -1))

    const [availableCollection, setAvailableCollection] = react.useState<Array<ItemCollection>>([])
    const test = 0

    const onCollectionChange = (newCollection: ItemCollection | null) => {
        setCollection(newCollection)
        if (newCollection === null)
            return
        setFilterConfig((prev: SearchConfig) => {
            if (newCollection.id !== null)
                return SearchConfig.copyChangeId(prev, newCollection.id)
            else return prev
        })
    }

    const handleCollectionSelect = (name: string) => {
        const selected = availableCollection.find(c => c.titleCollection === name)
        if (!selected) {
            throw new Error(`Collection with name ${name} not found in available collections ${availableCollection.map(c => c.titleCollection).join(", ")}`);
        }
        onCollectionChange(selected);
    }

    react.useEffect(() => {
        getAllCollections()
            .then((collections: Array<ItemCollection>) => {
                setAvailableCollection(collections)
                onCollectionChange(collections.length > 0 ? collections[0] : null)
            })
    }, [])


    react.useEffect(() => {
        updateDisplayedItems()
    }, [searchConfig])


    const handleNewMessage = (message: Message) => {
        setMessages(curr => [...curr, message])

        const collectionId = collection?.id ?? null
        if (collectionId === null) {
            throw new Error("Collection ID is null")
        } else {
            searchConfig.collectionId = collectionId
            getResponse([...messages, message], searchConfig)
                .then((response: BackendResponse) => {
                    setMessages(response.messages)
                    setFilterConfig(response.searchConfig)
                })
        }

    }

    const updateDisplayedItems = () => {
        if (!collection)
            return
        if (collection.id === null)
            throw new Error("Collection ID is null")

        searchConfig.collectionId = collection.id
        search(searchConfig)
            .then((collection: ItemCollection) => {
                setCollection(collection)
                console.log("Updated displayed items with search config:", searchConfig, "and collection:", collection)
            })
            .catch((error) => {
                console.error("Error updating displayed items:", error);
            });
    }

    const ingestDataFromJson = async () => {
        const response = await getDataFromJson()
        ingestData(response)
            .then(() => {
                window.location.reload()
            })
        console.log("Ingested data from JSON.", response)
    }

    const onQueryDismiss = (query: string) => {
        setFilterConfig((prev: SearchConfig) => {
            const newQueries = prev.queries
            newQueries.delete(query)
            return SearchConfig.copy(searchConfig, newQueries)
        })
    }

    const onQueryAdd = (query: string) => {
        setFilterConfig((prev: SearchConfig) => {
            const newQueries = new Set(prev.queries)
            newQueries.add(query)
            return SearchConfig.copy(searchConfig, newQueries)
        })
    }

    const [shownItem, setShownItem] = react.useState<Item | null>(null);
    const onItemClick = (item: Item) => {
        setShownItem(item);
    }
    const onItemDismiss = () => {
        setShownItem(null);
    }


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
                    onNavigateToItem={onItemClick}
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
                    paddingTop: "1vh",
                    paddingBottom: "1vh",
                    overflowY: "hidden",
                }}
            >
                <ContextDisplay
                    availableCollections={availableCollection.map(c => c.titleCollection)}
                    searchConfig={searchConfig}
                    selectedCollection={collection?.titleCollection ?? ""}
                    setSelectedCollection={handleCollectionSelect}
                    displayedItems={collection ? collection.searchResults : null}
                    onQueryDismiss={onQueryDismiss}
                    onQueryAdd={onQueryAdd}
                    ingestDataFromJson={ingestDataFromJson}
                    onItemClick={onItemClick}
                    shownItem={shownItem}
                    onItemDismiss={onItemDismiss}
                    style={{
                        height: "98vh",
                        overflowY: "scroll",
                        ...hideScrollbarStyle
                    }}
                />
            </Grid>
        </Grid >
    );
}

