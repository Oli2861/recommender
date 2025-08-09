import { Chip, Grid, Typography } from "@mui/material";
import { SearchConfig } from "../model/ItemDomain";

export default function SearchDisplay(
    { searchConfig, onQueryDismiss }:
        { searchConfig: SearchConfig, onQueryDismiss: (query: string) => void }
) {
    if (searchConfig.queries.size === 0)
        return null
    return (
        searchConfig.queries.size > 0 ? (
            <Grid container spacing={1}>
                {
                    Array.from(searchConfig.queries).map(
                        (q) => <Grid key={q} >
                            <SearchQueryDisplay query={q} onQueryDismiss={onQueryDismiss} />
                        </Grid>
                    )
                }
            </Grid>
        ) : (
            <Typography
                variant="body1"
                style={{ color: "gray" }}
            >
                No active queries
            </Typography>
        )
    );
}

function SearchQueryDisplay(
    { query, onQueryDismiss }:
        { query: string, onQueryDismiss: (query: string) => void }
) {

    return <Chip label={query} variant="outlined" color="primary" size="small" onDelete={() => onQueryDismiss(query)} />
}
