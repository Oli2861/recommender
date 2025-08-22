import { Card, CardContent, CardMedia, Stack, Typography } from "@mui/material";
import { Item } from "../model/ItemDomain";

export function ItemDisplay(
    {
        item,
        style = {}
    }: {
        item: Item;
        style?: React.CSSProperties;
    }
) {
    return (
        <Card style={style}>
            <CardMedia
                component="img"
                image={item.imgURL}
                alt={item.title}
            />
            <CardContent>
                <Typography variant="h6" style={{ marginTop: "10px" }}>
                    {item.title}
                </Typography>
                <Typography variant="body1" style={{ marginTop: "5px" }}>
                    {item.description}
                </Typography>
            </CardContent>
        </Card>
    )
}
