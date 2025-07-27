import react from "react";
import { Box, Grid, List, ListItem, TextField, Typography } from "@mui/material";
import { Message } from "../model/Message";
import { ChatRole } from "../model/ChatRole";
import Markdown from "react-markdown";

function resolveColor(authorId: string): string {
    switch (authorId) {
        case "assistant":
            return "secondary.main";
        case "system":
            return "secondary.dark";
        case "indicator":
            return "background.light";
        default:
            return "primary.light";
    }
}

export function MessageList(
    {
        messages,
        style
    }: {
        messages: Array<Message>,
        style: any
    }
) {
    return (
        <Box
            sx={{
                overflow: "auto",
                ...style
            }}
        >
            <List
                className="no-scrollbar"
            >
                {
                    messages.map((message: Message, index: number) => (
                        <ListItem
                            key={`message_list_item_${index}`}
                            sx={{
                                margin: "1vw",
                                marginRight: message.role == ChatRole.USER ? "0vw" : "1vw",
                                marginLeft: message.role == ChatRole.USER ? "1vw" : "0vw",
                                float: message.role == ChatRole.USER ? "right" : "left",
                                width: "50%",
                                bgcolor: resolveColor(message.role),
                                boxShadow: 2,
                                borderRadius: 2
                            }}
                        >
                            <MessageDisplay message={message} />

                        </ListItem>
                    ))
                }
            </List >
        </ Box >
    )
}

function MessageDisplay({ message }: { message: Message }) {
    return (
        <Typography variant="body1">
            {message.content}
        </Typography >
    )
}

export function ChatInputDisplay(
    {
        handleNewMessage,
        inputAllowed,
        style
    }: {
        handleNewMessage: (message: Message) => void,
        inputAllowed: boolean,
        style: any
    }
) {
    const [text, setText] = react.useState<string>("")
    const onSend = () => {
        const newMsg = new Message(ChatRole.USER, text)
        handleNewMessage(newMsg)
        setText("")
    }
    const onInputChange = (event: any) => {
        if (inputAllowed)
            setText(event.target.value)
    }

    return (
        <Box
            sx={style}
            margin="1vh"
        >
            <TextField
                id="outlined-multiline-flexible"
                label="Enter your message"
                variant="outlined"
                value={text}
                fullWidth
                onChange={onInputChange}
                onKeyDown={(event) => {
                    if (event.key === "Enter" && event.shiftKey) {
                        return
                    } else if (event.key === "Enter") {
                        if (text !== "") onSend()
                    }
                }}

            />
        </Box>
    )
}

