"use client"
import react from "react";
import { Message } from "./model/Message"
import getResponse from "./network/chat";
import Chat from "./react_components/Chat";
import { Grid } from "@mui/material";
import ItemCollectionDisplay from "./react_components/ItemDisplay";

import { SearchConfig, ItemCollection } from "./model/ItemDomain";
import loadData from "./network/loadData";
import { BackendResponse } from "./model/ResponseDomain";

export default function Home() {
    const [messages, setMessages] = react.useState<Array<Message>>([])
    const inputAllowed = true

    const [_, setItems] = react.useState<ItemCollection>(new ItemCollection("", [], []))
    const [displayedItems, setDisplayedItems] = react.useState<ItemCollection>(new ItemCollection("", [], []))
    const [searchConfig, setFilterConfig] = react.useState<SearchConfig>(new SearchConfig([]))

    react.useEffect(() => {
        loadData("http://localhost:3000/resources/data.json")
            .then((data: ItemCollection) => {
                setItems(data)
                setDisplayedItems(data)
            })
    }, []);

    const handleNewMessage = (message: Message) => {
        setMessages(curr => [...curr, message])

        getResponse([...messages, message], displayedItems, searchConfig)
            .then((response: BackendResponse) => {
                setMessages(response.messages)
                setDisplayedItems(response.itemCollection)
                setFilterConfig(response.searchConfig)
            })
    }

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
                    <ItemCollectionDisplay
                        collection={displayedItems}
                        searchConfig={searchConfig}
                        style={{ height: "100%" }}
                    />
                }
            </Grid>
        </Grid >
    );
}

