"use client"
import react from "react";
import { Message } from "./model/Message"
import getResponse from "./network/chat";
import Chat from "./react_components/Chat";
import { Grid } from "@mui/material";
import { SimpleItemCollectionDisplay } from "./react_components/ItemDisplay";

import { SearchConfig, Item } from "./model/ItemDomain";
import { BackendResponse } from "./model/ResponseDomain";
import { search } from "./network/search";

export default function Home() {
    const [messages, setMessages] = react.useState<Array<Message>>([])
    const inputAllowed = true

    const [displayedItems, setDisplayedItems] = react.useState<Array<Item> | null>(null)
    const [searchConfig, setFilterConfig] = react.useState<SearchConfig>(new SearchConfig([]))


    const handleNewMessage = (message: Message) => {
        setMessages(curr => [...curr, message])

        getResponse([...messages, message], searchConfig)
            .then((response: BackendResponse) => {
                setMessages(response.messages)
                setFilterConfig(response.searchConfig)
            })
    }

    react.useEffect(() => {
        async function updateSearchResults() {
            const results: Array<Item> = await search(searchConfig)
            setDisplayedItems(results)
            return results
        }

        updateSearchResults()
            .then((results) => console.log("Search results updated to:", JSON.stringify(results)))
            .catch((error) => { console.error("Error while updating search results:", error) })

    }, [searchConfig])

    return (
        <Grid
            container
            spacing={2}
            sx={{
                height: "100%",
            }}
        >
            <Grid size={{ xs: 12, md: 4 }}>
                <Chat
                    messages={messages}
                    handleNewMessage={handleNewMessage}
                    inputAllowed={inputAllowed}
                    style={{
                        height: "100vh"
                    }}
                />
            </Grid>
            <Grid size={{ xs: 12, md: 8 }}>
                {displayedItems &&
                    <SimpleItemCollectionDisplay
                        collection={displayedItems}
                        searchConfig={searchConfig}
                        style={{ height: "100%" }}
                    />
                }
            </Grid>
        </Grid >
    );
}

