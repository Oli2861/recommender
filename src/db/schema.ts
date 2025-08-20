import { relations, sql } from "drizzle-orm";
import { integer, pgTable, varchar, vector, index } from "drizzle-orm/pg-core";

export const itemTable = pgTable(
    "items",
    {
        id: integer().primaryKey().generatedAlwaysAsIdentity(),
        title: varchar({ length: 1024 }).notNull(),
        description: varchar({ length: 5120 }).notNull(),
        descriptionEmbedding: vector("description_embedding", { dimensions: 1536 }).notNull(),
        imgURL: varchar({ length: 1024 }).notNull(),
        sectionId: integer().notNull().references(() => itemSectionTable.id, { onDelete: "cascade" }),
    },
    (table) => [
        index("description_fulltext_search_index").using("gin", sql`to_tsvector('english', ${table.title})`),
        index("descriptionEmbeddingIndex").using("hnsw", table.descriptionEmbedding.op("vector_cosine_ops")),
    ]
)

export const itemRelations = relations(
    itemTable,
    ({ one, many }) => ({
        itemSection: one(itemSectionTable, { fields: [itemTable.sectionId], references: [itemSectionTable.id] }),
        attributes: many(itemAttributeTable)
    }),
)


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

export const itemSectionTable = pgTable(
    "item_sections",
    {
        id: integer().primaryKey().generatedAlwaysAsIdentity(),
        titleItemSection: varchar({ length: 1024 }).notNull(),
        descriptionItemSection: varchar({ length: 5120 }).notNull(),
        collectionId: integer().notNull().references(() => itemCollectionTable.id, { onDelete: "cascade" }),
    }
)

export const itemSectionRelations = relations(
    itemSectionTable,
    ({ one, many }) => ({
        collection: one(itemCollectionTable, { fields: [itemSectionTable.collectionId], references: [itemCollectionTable.id] }),
        items: many(itemTable)
    }),
)

export const itemCollectionTable = pgTable(
    "item_collections",
    {
        id: integer().primaryKey().generatedAlwaysAsIdentity(),
        titleCollection: varchar({ length: 1024 }).notNull(),
        descriptionCollection: varchar({ length: 5120 }).notNull(),
    }
)

export const itemCollectionRelations = relations(
    itemCollectionTable,
    ({ many }) => ({
        sections: many(itemSectionTable)
    }),
)

