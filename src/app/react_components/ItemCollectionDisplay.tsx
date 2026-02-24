import { Box, Button, ImageList, ImageListItem, ImageListItemBar, ListSubheader, Stack, Typography } from "@mui/material";
import { Item, ItemCollectionSection, ItemCollection, SearchConfig } from "../model/ItemDomain";
import React from "react";
import { limitStringLength } from "../utils/StringUtils";
import SearchDisplay from "./SearchDisplay";
import InputLabel from '@mui/material/InputLabel';
import MenuItem from '@mui/material/MenuItem';
import FormControl from '@mui/material/FormControl';
import Select from '@mui/material/Select';
import { hideScrollbarStyle } from "../utils/reactUtils";

// TODO: Replace localhost with the actual API endpoint
// const ItemCard = React.memo(({ item, queryCount }: { item: Item, queryCount: number }) => (
const ItemCard = (({ item, queryCount, onItemClick }: { item: Item, queryCount: number, onItemClick: (item: Item) => void }) => (
    <ImageListItem
        rows={1}
        cols={1}
        onClick={() => onItemClick(item)}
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
                <Box
                    style={{
                        display: "flex",
                        justifyContent: "space-between",
                    }}
                >
                    <Typography variant="body1" style={{ wordWrap: "break-word" }}>
                        {limitStringLength(item.title, 200)}
                    </Typography>
                    {queryCount > 0 &&
                        <Typography variant="body1">
                            {Number(item.weighted_similarity).toFixed(4)}
                        </Typography>
                    }
                </Box>
            }
            subtitle={
                <Typography variant="body2" style={{ wordWrap: "break-word" }}>
                    {limitStringLength(item.description, 200)}
                </Typography>
            }
        >
        </ImageListItemBar>
    </ImageListItem >
));

/*
export default function ItemCollectionDisplay({
    collection,
    searchConfig,
    onQueryDismiss,
    onItemClick,
    style
}: {
    collection: ItemCollection,
    searchConfig: SearchConfig,
    onQueryDismiss: (query: string) => void,
    onItemClick: (item: Item) => void,
    style?: React.CSSProperties
}) {

    return (
        <Stack sx={{ ...style }}>
            <SearchDisplay
                searchConfig={searchConfig}
                onQueryDismiss={onQueryDismiss}
            />
            <Typography variant="h5" >
                {collection.titleCollection}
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
                            <ListSubheader component="div">{section.titleItemSection}</ListSubheader>
                        </ImageListItem>
                    )
                    const items: Array<React.JSX.Element> = section.items.map((item: Item) => <ItemCard key={item.imgURL} onItemClick={onItemClick} item={item} queryCount={searchConfig.queries.size} />)
                    return [sectionHeader, ...items]
                })}
            </ImageList >
        </Stack>
    )
}
*/

export function SimpleItemCollectionDisplay(
    {
        collection,
        searchConfig,
        onQueryDismiss,
        onQueryAdd,
        onItemClick,
        style
    }: {
        collection: Array<Item>,
        searchConfig: SearchConfig,
        onQueryDismiss: (query: string) => void,
        onQueryAdd: (query: string) => void,
        onItemClick: (item: Item) => void,
        style?: React.CSSProperties
    }
) {

    return (
        <Stack
            spacing={2}
            sx={{
                ...style,
            }}
        >
            <SearchDisplay searchConfig={searchConfig} onQueryDismiss={onQueryDismiss} onQueryAdd={onQueryAdd} />
            <ImageList
                gap={8}
                cols={3}
                sx={{
                    ...hideScrollbarStyle
                }}
            >
                {
                    collection.map((item: Item) =>
                        <ItemCard
                            key={item.imgURL}
                            onItemClick={onItemClick}
                            item={item}
                            queryCount={searchConfig.queries.size}
                        />
                    )
                }
            </ImageList >
        </Stack>
    )
}

export interface CollectionDisplayProps {
    availableCollections: Array<string>;
    selectedCollection: string;
    setSelectedCollection: (name: string) => void;
    displayedItems: Array<Item> | null;
    searchConfig: SearchConfig;
    onQueryDismiss: (query: string) => void;
    onQueryAdd: (query: string) => void;
    ingestDataFromJson: () => void;
    onItemClick: (item: Item) => void;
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
        onQueryAdd,
        ingestDataFromJson,
        onItemClick,
        style
    }: CollectionDisplayProps
) {

    return (
        <Stack
            spacing={2}
            style={{
                padding: "1vh",
                ...style,
            }}
        >
            <FormControl fullWidth>
                <InputLabel id="collection-select-label">Select Collection</InputLabel>
                <Select
                    labelId="collection-select-label"
                    value={selectedCollection}
                    label="Select Collection"
                    onChange={(event) => {
                        const newCollection = event.target.value
                        setSelectedCollection(newCollection);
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
                displayedItems ?
                    <SimpleItemCollectionDisplay
                        collection={displayedItems}
                        searchConfig={searchConfig}
                        style={{}}
                        onQueryDismiss={onQueryDismiss}
                        onQueryAdd={onQueryAdd}
                        onItemClick={onItemClick}
                    />
                    : <Stack direction="row" spacing={2} justifyContent="center" alignItems="center">
                        <Typography>
                            Didnt find a suitable collection in the database. Would you like to ingest pre-defined data?
                        </Typography>
                        <Button
                            variant="contained"
                            onClick={() => {
                                ingestDataFromJson()
                            }}
                        >
                            Ingest
                        </Button>
                    </Stack>
            }
        </Stack>
    )
}
