import { Item } from '../model/ItemDomain';
import { CollectionDisplay, CollectionDisplayProps } from './ItemCollectionDisplay';
import { ItemDisplay } from './ItemDisplay';
import { Box } from '@mui/material';

interface ContextDisplayProps extends CollectionDisplayProps {
    shownItem: Item | null;
    onItemClick: (item: Item) => void;
    onItemDismiss: () => void;
}

export function ContextDisplay(
    props: ContextDisplayProps,
) {
    const shownItem = props.shownItem;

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
                    onClick={() => props.onItemDismiss()}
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
                onItemClick={props.onItemClick}
                style={props.style}
            />
        </Box>
    )

}

