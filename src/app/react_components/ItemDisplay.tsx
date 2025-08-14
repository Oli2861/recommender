import { Button, ImageList, ImageListItem, ImageListItemBar, ListSubheader, Stack, Typography } from "@mui/material";
import { Item, ItemCollectionSection, ItemCollection, SearchConfig } from "../model/ItemDomain";
import React from "react";
import { limitStringLength } from "../utils/StringUtils";
import SearchDisplay from "./SearchDisplay";
import InputLabel from '@mui/material/InputLabel';
import MenuItem from '@mui/material/MenuItem';
import FormControl from '@mui/material/FormControl';
import Select from '@mui/material/Select';

// TODO: Replace localhost with the actual API endpoint
// const ItemCard = React.memo(({ item, queryCount }: { item: Item, queryCount: number }) => (
const ItemCard = (({ item, queryCount }: { item: Item, queryCount: number }) => (
    <ImageListItem
        rows={1}
        cols={1}
    >
        <img
            src={`http://localhost:3000${item.imgURL}?w=1000&fit=scale`}
            alt={item.title}
            loading="lazy"
            style={{
                borderRadius: 10,
                // objectFit: "scale-down",
                overflow: "hidden",
            }}
        />
        <ImageListItemBar
            title={
                <Stack direction="row" spacing={1} >
                    <Typography variant="body1" style={{ wordWrap: "break-word" }}>
                        {limitStringLength(item.title, 200)}
                    </Typography>
                    {queryCount > 0 &&
                        <Typography variant="body1" style={{ wordWrap: "break-word" }}>
                            ({item.weight}/{queryCount}) fulfilled
                        </Typography>
                    }
                </Stack>
            }
            subtitle={
                <Typography variant="body2" style={{ wordWrap: "break-word" }}>
                    {limitStringLength(item.description, 200)}
                </Typography>
            }
        />
    </ImageListItem>
));

export default function ItemCollectionDisplay({
    collection,
    searchConfig,
    onQueryDismiss,
    style
}: {
    collection: ItemCollection,
    searchConfig: SearchConfig,
    onQueryDismiss: (query: string) => void,
    style?: React.CSSProperties
}) {

    return (
        <Stack sx={{ ...style }}>
            <SearchDisplay searchConfig={searchConfig} onQueryDismiss={onQueryDismiss} />
            <Typography variant="h5" >
                {collection.title}
            </Typography>
            <ImageList
                gap={8}
                // rowHeight={300}
                cols={3}
            >
                {collection.sections.map((section: ItemCollectionSection) => {
                    const sectionHeader: React.JSX.Element = (
                        < ImageListItem
                            key="Subheader"
                            cols={3}
                            sx={{ bgcolor: "primary.main" }}
                        >
                            <ListSubheader component="div">{section.title}</ListSubheader>
                        </ImageListItem>
                    )
                    const items: Array<React.JSX.Element> = section.items.map((item: Item) => <ItemCard key={item.imgURL} item={item} queryCount={searchConfig.queries.size} />)
                    return [sectionHeader, ...items]
                })}
            </ImageList >
        </Stack>
    )
}

export function SimpleItemCollectionDisplay(
    {
        collection,
        searchConfig,
        onQueryDismiss,
        style
    }: {
        collection: Array<Item>,
        searchConfig: SearchConfig,
        onQueryDismiss: (query: string) => void,
        style?: React.CSSProperties
    }
) {

    return (
        <Stack
            sx={{
                ...style,
            }}
        >
            <SearchDisplay searchConfig={searchConfig} onQueryDismiss={onQueryDismiss} />
            <ImageList
                gap={8}
                cols={3}
                sx={{
                    overflow: "scroll",
                }}
            >
                {
                    collection.map((item: Item) =>
                        <ItemCard key={item.imgURL} item={item} queryCount={searchConfig.queries.size} />
                    )
                }
            </ImageList >
        </Stack>
    )
}

export type CollectionName = "Candidates" | "Essential Home Improvement Tools and Materials"
interface CollectionDisplayProps {
    availableCollections: Array<CollectionName>;
    selectedCollection: CollectionName;
    setSelectedCollection: (collection: CollectionName) => void;
    displayedItems: Array<Item>;
    searchConfig: SearchConfig;
    onQueryDismiss: (query: string) => void;
    ingestDataFromJson: (collectionName: CollectionName) => void;
    style?: React.CSSProperties;
}
export function CollectionDisplay(
    {
        availableCollections,
        selectedCollection,
        setSelectedCollection,
        displayedItems,
        searchConfig,
        onQueryDismiss,
        ingestDataFromJson,
        style
    }: CollectionDisplayProps
) {

    return (
        <Stack
            spacing={2}
            style={{
                ...style,
                backgroundColor: "white",
            }}
        >
            <FormControl fullWidth>
                <InputLabel id="collection-select-label">Select Collection</InputLabel>
                <Select
                    labelId="collection-select-label"
                    value={selectedCollection}
                    label="Select Collection"
                    onChange={(event) => {
                        const newCollection = event.target.value as CollectionName;
                        setSelectedCollection(newCollection);
                        console.log("Selected collection:", newCollection);
                    }}
                >
                    {availableCollections.map((collectionName) => (
                        <MenuItem key={collectionName} value={collectionName}>
                            {collectionName}
                        </MenuItem>
                    ))}
                </Select>
            </FormControl>
            {
                selectedCollection ?
                    <SimpleItemCollectionDisplay
                        collection={displayedItems}
                        searchConfig={searchConfig}
                        style={{}}
                        onQueryDismiss={onQueryDismiss}
                    />
                    : <Stack direction="row" spacing={2} justifyContent="center" alignItems="center">
                        <Typography>
                            Didnt find a suitable collection in the database. Would you like to ingest it?
                        </Typography>
                        <Button
                            variant="contained"
                            onClick={() => { ingestDataFromJson(selectedCollection) }}
                        >
                            Ingest
                        </Button>
                    </Stack>
            }
        </Stack>
    )
}
