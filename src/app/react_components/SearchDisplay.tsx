import { Chip, Grid } from "@mui/material";
import { SearchConfig } from "../model/ItemDomain";
import React from "react";
import Button from "@mui/material/Button";
import Stack from "@mui/material/Stack";

export default function SearchDisplay(
    { searchConfig,
        onQueryAdd,
        onQueryDismiss,
        style = {}
    }:
        {
            searchConfig: SearchConfig,
            onQueryAdd: (query: string) => void,
            onQueryDismiss: (query: string) => void,
            style?: React.CSSProperties
        }
) {
    return (
        <Grid container spacing={1} sx={{ ...style, alignItems: "center" }} >
            {
                Array.from(searchConfig.queries).map(
                    (q) => <Grid key={q} >
                        <SearchQueryDisplay query={q} onQueryDismiss={onQueryDismiss} />
                    </Grid>
                )
            }
            <Grid key={"add"} >
                <QueryAddComponent onQueryAdd={onQueryAdd} style={{marginLeft: "0.5vh"}}/>
            </Grid>
        </Grid>
    )
}

function SearchQueryDisplay(
    { query, onQueryDismiss }:
        { query: string, onQueryDismiss: (query: string) => void }
) {

    return <Chip label={query} variant="outlined" color="primary" size="small" onDelete={() => onQueryDismiss(query)} />
}

function QueryAddComponent(
    {
        onQueryAdd,
        style

    }: {
        onQueryAdd: (query: string) => void,
        style?: React.CSSProperties
    }
) {
    const [query, setQuery] = React.useState("");
    const [isExpanded, setIsExpanded] = React.useState(false);

    if (!isExpanded) {
        return (
            <Chip
                label="+"
                variant="outlined"
                color="primary"
                size="small"
                onClick={() => setIsExpanded(true)}
                style={{ ...style }}
            />
        )
    }



    const handleAddQuery = () => {
        if (query.trim() !== "") {
            onQueryAdd(query);
            setQuery("");
            setIsExpanded(false);
        }
    };

    return (
        <Stack direction="row" spacing={1} alignItems="center" sx={{ ...style }}>
            <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Enter query"
                style={{ flexGrow: 1, padding: "4px", borderRadius: "4px", border: "1px solid #ccc" }}
            />
            <Button
                variant="contained"
                onClick={handleAddQuery}
                disabled={query.trim() === ""}
            >
                Add Query
            </Button>
            <Button
                variant="outlined"
                onClick={() => setIsExpanded(false)}
            >
                Cancel
            </Button>
        </Stack>
    )

}

