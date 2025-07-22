"use client"
import react from "react";
import { MessageList, ChatInputDisplay } from "./react_components/MessageList";
import { Message } from "./model/Message"
import { Stack } from "@mui/material";
import getResponse from "./network/chat";

export default function Home() {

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
        <Stack
            sx={{
                margin: "0vh",
                padding: "1vh",
                height: "100vh",
                boxSizing: "border-box", // makes sure the height includes the padding
                overflow: "hidden"
            }}
        >
            <MessageList messages={messages} style={{ flexGrow: 1 }} />
            <ChatInputDisplay handleNewMessage={handleNewMessage} inputAllowed={inputAllowed} style={{ flexShrink: 0 }} />
        </Stack>
    );
}
