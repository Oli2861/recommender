import { Stack } from "@mui/material";
import { MessageList, ChatInputDisplay } from "./MessageList";
import { Message } from "../model/Message";
import { Item } from "../model/ItemDomain";

export default function Chat(
    {
        messages,
        handleNewMessage,
        inputAllowed,
        onNavigateToItem,
        style
    }:
        {
            messages: Array<Message>,
            handleNewMessage: (message: Message) => void,
            inputAllowed: boolean,
            onNavigateToItem: (item: Item) => void,
            style: React.CSSProperties
        }
) {
    return (
        <Stack
            sx={{
                boxSizing: "border-box", // makes sure the height includes the padding
                overflow: "hidden",
                backgroundColor: "white",
                ...style
            }}
        >
            <MessageList messages={messages} style={{ flexGrow: 1 }} onNavigateToItem={onNavigateToItem} />
            <ChatInputDisplay handleNewMessage={handleNewMessage} inputAllowed={inputAllowed} style={{ flexShrink: 0 }} />
        </Stack>
    )
}
