"use client"
import react from "react";
import { Message } from "./model/Message"
import getResponse from "./network/chat";
import Chat from "./react_components/Chat";
import { Grid } from "@mui/material";
import { Item, ItemCollectionSection, ItemCollection } from "./model/ItemDomain";
import ItemCollectionDisplay from "./react_components/ItemDisplay";

const exampleCollection: ItemCollection = new ItemCollection(
    "Example Collection",
    [
        new ItemCollectionSection("Example Section 1", [
            new Item("Example Item 1", "This is an example item.", "https://images.unsplash.com/photo-1551963831-b3b1ca40c98e"),
            new Item("Example Item 2", "This is another example item.", "https://images.unsplash.com/photo-1551782450-a2132b4ba21d")
        ]),
        new ItemCollectionSection("Example Section 2", [
            new Item(
                "Example Item 3",
                "This is yet another example item. This is yet another example item. This is yet another example item. This is yet another example item.",
                "https://images.unsplash.com/photo-1522770179533-24471fcdba45"
            )
        ]),
        new ItemCollectionSection("Example Section 3", [
            new Item("Example Item 4", "This is the another example item.", "https://images.unsplash.com/photo-1506748686214-e9df14d4d9d0"),
            new Item("Example Item 5", "This is the last example item.", "https://images.unsplash.com/photo-1516802273409-68526ee1bdd6")
        ]),
        new ItemCollectionSection("Example Section 4", [
            new Item("Example Item 6", "This is the last example item.", "https://images.unsplash.com/photo-1518756131217-31eb79b20e8f")
        ]),
        new ItemCollectionSection("Example Section 5", [
            new Item("Example Item 7", "This is the last example item.", "https://images.unsplash.com/photo-1597645587822-e99fa5d45d25"),
            new Item("Example Item 8", "This is the last example item.", "https://images.unsplash.com/photo-1567306301408-9b74779a11af"),
            new Item("Example Item 9", "This is the last example item.", "https://images.unsplash.com/photo-1471357674240-e1a485acb3e1"),
            new Item("Example Item 10", "This is the last example item.", "https://images.unsplash.com/photo-1589118949245-7d38baf380d6")

        ]),
    ]

)

export default function Home() {

    const [items, setItems] = react.useState<ItemCollection>(exampleCollection)
    const [messages, setMessages] = react.useState<Array<Message>>([])
    const inputAllowed = true


    const handleNewMessage = (message: Message) => {
        setMessages(curr => [...curr, message])

        getResponse([...messages, message])
            .then((response: Message) => {
                setMessages(curr => [...curr, response])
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
                <ItemCollectionDisplay
                    collection={items}
                    style={{ height: "100%" }}
                />
            </Grid>
        </Grid >
    );
}

