import { relations } from "drizzle-orm";
import { integer, pgTable, varchar, vector, index } from "drizzle-orm/pg-core";

export const itemTable = pgTable(
    "items",
    {
        id: integer().primaryKey().generatedAlwaysAsIdentity(),
        title: varchar({ length: 1024 }).notNull(),
        description: varchar({ length: 5120 }).notNull(),
        imgURL: varchar({ length: 1024 }).notNull(),
    }
)

export const itemRelations = relations(itemTable, ({ one }) => ({
    attributes: one(itemAttributeTable),
}))


export const itemAttributeTable = pgTable(
    "item_attributes",
    {
        id: integer().primaryKey().generatedAlwaysAsIdentity(),
        itemId: integer().notNull().references(() => itemTable.id, { onDelete: "cascade" }),
        attributeKey: varchar({ length: 256 }).notNull(),
        attributeValue: varchar({ length: 1024 }).notNull(),
        keyEmbedding: vector("key_embedding", { dimensions: 1536 }).notNull(),
        valueEmbedding: vector("value_embedding", { dimensions: 1536 }).notNull(),
    },
    (table) => [
        index("keyEmbeddingIndex").using("hnsw", table.keyEmbedding.op("vector_cosine_ops")),
        index("valueEmbeddingIndex").using("hnsw", table.valueEmbedding.op("vector_cosine_ops")),
    ]
)

export const itemAttributeRelations = relations(itemAttributeTable, ({ one }) => ({
    item: one(itemTable, { fields: [itemAttributeTable.itemId], references: [itemTable.id] }),
}))
