import { Typography } from "@mui/material";
import { SearchConfig } from "../model/ItemDomain";

export default function SearchDisplay({ searchConfig }: { searchConfig: SearchConfig, }) {
    return (
        searchConfig.queries.length > 0 ? (
            <Typography
                variant="body1"
            >
                <b>Filters: </b>{searchConfig.queries.join(", ")}
            </Typography>
        ) : (
            <Typography
                variant="body1"
                style={{ color: "gray" }}
            >
                No filters applied
            </Typography>
        )
    );
}
