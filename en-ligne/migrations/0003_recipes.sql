-- Recipes imported online. Each space only sees its own, on top of the ones every space has (nos-fiches/public/data.json).
CREATE TABLE recipes (
  space_id TEXT NOT NULL REFERENCES spaces (id),
  id TEXT NOT NULL,
  -- Same shape as in data.json, see RecipeSchema in nos-fiches/src/engine/recipe.schema.ts
  recipe TEXT NOT NULL CHECK (json_valid(recipe)),
  added_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (space_id, id)
);
