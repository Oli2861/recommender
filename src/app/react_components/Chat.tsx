import { Stack } from "@mui/material";
import { MessageList, ChatInputDisplay } from "./MessageList";
import { Message } from "../model/Message";

export default function Chat(
    {
        messages,
        handleNewMessage,
        inputAllowed ,
        style
    }:
        {
            messages: Array<Message>,
            handleNewMessage: (message: Message) => void,
            inputAllowed: boolean,
            style: React.CSSProperties
        }
) {
    return (
        <Stack
            sx={{
                margin: "0vh",
                padding: "1vh",
                boxSizing: "border-box", // makes sure the height includes the padding
                overflow: "hidden",
                ...style
            }}
        >
            <MessageList messages={messages} style={{ flexGrow: 1 }} />
            <ChatInputDisplay handleNewMessage={handleNewMessage} inputAllowed={inputAllowed} style={{ flexShrink: 0 }} />
        </Stack>
    )
}
