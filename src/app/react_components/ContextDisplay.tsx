import * as react from 'react';
import { Item } from '../model/ItemDomain';
import { CollectionDisplay, CollectionDisplayProps } from './ItemCollectionDisplay';
import { ItemDisplay } from './ItemDisplay';
import { Box } from '@mui/material';

interface ContextDisplayProps extends CollectionDisplayProps {
}

export function ContextDisplay(
    props: ContextDisplayProps,
) {
    const [shownItem, setShownItem] = react.useState<Item | null>(null);
    const onItemClick = (item: Item) => {
        setShownItem(item);
    }

    return (
        <Box>
            {shownItem &&
                <Box
                    style={{
                        position: "fixed",
                        top: 0,
                        height: "100vh",
                        padding: "5vh",
                        backgroundColor: "rgba(0, 0, 0, 0.1)",
                        zIndex: 999,
                        display: "flex",
                        justifyContent: "center",
                        alignItems: "center",
                    }}
                    onClick={() => setShownItem(null)}
                >
                    <ItemDisplay
                        item={shownItem}
                        style={{
                        }}
                    />
                </Box>
            }
            <CollectionDisplay
                availableCollections={props.availableCollections}
                searchConfig={props.searchConfig}
                selectedCollection={props.selectedCollection}
                setSelectedCollection={props.setSelectedCollection}
                displayedItems={props.displayedItems}
                onQueryDismiss={props.onQueryDismiss}
                onQueryAdd={props.onQueryAdd}
                ingestDataFromJson={props.ingestDataFromJson}
                onItemClick={onItemClick}
                style={props.style}
            />
        </Box>
    )

}

