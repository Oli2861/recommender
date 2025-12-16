import react from "react";
import { Box, Grid, List, ListItem, TextField, Button, Typography } from "@mui/material";
import { Message } from "../model/Message";
import { ChatRole } from "../model/ChatRole";
import MuiMarkdown from 'mui-markdown';
import { hideScrollbarStyle } from "../utils/reactUtils";
import { Citation } from "../model/Citation";
import React from "react";
import { Item } from "../model/ItemDomain";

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
        style,
        onNavigateToItem
    }: {
        messages: Array<Message>,
        style: any,
        onNavigateToItem: (item: Item) => void
    }
) {
    const listRef = react.useRef<HTMLDivElement>(null);
    // Scroll to the bottom of the list whenever messages change
    react.useEffect(() => {
        if (listRef.current) {
            listRef.current.scrollTop = listRef.current.scrollHeight;
        }
    }, [messages.length]);


    return (
        <Box
            ref={listRef}
            marginY={1}
            sx={{
                overflowY: "scroll",
                ...hideScrollbarStyle,
                ...style
            }}
        >
            <List>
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
                            {message.citations.length > 0 ?
                                <MessageDisplayWithCitations message={message} onNavigateToItem={onNavigateToItem} />
                                :
                                <MessageDisplay message={message} />
                            }

                        </ListItem>
                    ))
                }
            </List >
        </ Box >
    )
}

function CitationDisplay(
    {
        citation,
        onNavigateToItem
    }: {
        citation: Citation,
        onNavigateToItem: (item: Item) => void
    }
) {
    return (
        <Box
            sx={{
                alignSelf: "flex-end",
            }}
        >
            {
                citation.relevantItems.map((item, index) => (
                    <Button
                        key={`citation_button_${index}`}
                        variant="outlined"
                        size="small"
                        color="inherit"
                        onClick={() => { onNavigateToItem(item) }}
                        sx={{ margin: 0.5 }}
                    >
                        {item.title}
                    </Button>
                ))
            }
        </Box>
    )
}

function MessageDisplayWithCitations(
    {
        message,
        onNavigateToItem
    }: {
        message: Message,
        onNavigateToItem: (item: Item) => void
    }) {
    const citationMap = message.citationsByLineNumber()
    const lines = message.content
        .split("\n")

    const elements = []

    console.log(message)
    console.log(lines, null, 4)

    for (const [index, line] of lines.entries()) {
        if (citationMap.has(index)) {
            console.log("has citation for line", index, line, citationMap.get(index))
            elements.push(
                { text: line, citation: citationMap.get(index) }
            )
        } else {
            console.log("no citation for line", index, line)
            elements.push(
                { text: line, citation: null }
            )
        }
    }

    return (
        <Grid
            padding={1}
            container
            spacing={1}
        >
            <Grid >
                {
                    elements.map((element, index) => (
                        <Box key={`message_with_citation_box_${index}`}>
                            <MuiMarkdown key={`message_with_citation_text_${index}`}>
                                {element.text}
                            </MuiMarkdown>
                            {element.citation &&
                                <CitationDisplay
                                    key={`message_with_citation_display_${index}`}
                                    citation={element.citation}
                                    onNavigateToItem={onNavigateToItem}
                                />
                            }
                        </Box>
                    ))
                }
            </Grid>
        </Grid>
    )
}

function MessageDisplay({ message }: { message: Message }) {
    return (
        <Grid
            padding={1}
            container
            spacing={1}
        >
            <Grid >
                <MuiMarkdown>
                    {message.content}
                </MuiMarkdown>
            </Grid>
        </Grid>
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

