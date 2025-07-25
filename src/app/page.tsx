"use client"
import react from "react";
import { Message } from "./model/Message"
import getResponse from "./network/chat";
import Chat from "./react_components/Chat";
import { Grid } from "@mui/material";
import ItemCollectionDisplay from "./react_components/ItemDisplay";

import { filterCollection, FilterConfig, ItemCollection } from "./model/ItemDomain";
import loadData from "./network/loadData";
import { BackendResponse } from "./model/ResponseDomain";

export default function Home() {
    const [messages, setMessages] = react.useState<Array<Message>>([])
    const inputAllowed = true

    const [items, setItems] = react.useState<ItemCollection>(new ItemCollection("", []))
    const [displayedItems, setDisplayedItems] = react.useState<ItemCollection>(new ItemCollection("", []))
    const [filterConfig, setFilterConfig] = react.useState<FilterConfig>(new FilterConfig([]))

    react.useEffect(() => {
        loadData("http://localhost:3000/resources/data.json")
            .then((data: ItemCollection) => {
                setItems(data)
            })
    }, []);

    react.useEffect(() => {
        if (filterConfig === null || items === null) {
            setDisplayedItems(items)
        } else {
            const updated = filterCollection(filterConfig, items)
            setDisplayedItems(updated)
        }

    }, [filterConfig, items]);

    const handleNewMessage = (message: Message) => {
        setMessages(curr => [...curr, message])

        getResponse([...messages, message], displayedItems, filterConfig)
            .then((response: BackendResponse) => {
                setMessages(response.messages)
                setFilterConfig(response.filterConfig)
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
                        style={{ height: "100%" }}
                    />
                }
            </Grid>
        </Grid >
    );
}

