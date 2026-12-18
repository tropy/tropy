ALTER TABLE selections ADD COLUMN polygon TEXT
  CHECK (polygon IS NULL OR (
    json_type(polygon) = 'array' AND
    json_array_length(polygon) >= 4 AND
    json_extract(polygon, '$[0]') IS json_extract(polygon, '$[#-1]')
  ));

-- The polygon is the source of truth. Older versions insert only
-- the rectangle: derive the polygon from it in that case. Setting
-- the polygon always fires the update trigger below.
CREATE TRIGGER insert_selections_polygon
  AFTER INSERT ON selections
  BEGIN
    UPDATE selections
      SET polygon = coalesce(NEW.polygon, (
            SELECT json_array(
                json_array(NEW.x, NEW.y),
                json_array(NEW.x + width, NEW.y),
                json_array(NEW.x + width, NEW.y + height),
                json_array(NEW.x, NEW.y + height),
                json_array(NEW.x, NEW.y))
              FROM images
              WHERE id = NEW.id))
      WHERE id = NEW.id;
  END;

-- Derive smallest full-pixel bounding box from polygon
CREATE TRIGGER update_selections_polygon
  AFTER UPDATE OF polygon ON selections
  WHEN NEW.polygon IS NOT NULL
  BEGIN
    SELECT RAISE(ABORT, 'invalid polygon')
      FROM json_each(NEW.polygon)
      WHERE type IS NOT 'array'
        OR json_array_length(value) IS NOT 2
        OR json_type(value, '$[0]') NOT IN ('integer', 'real')
        OR json_type(value, '$[1]') NOT IN ('integer', 'real');

    UPDATE selections
      SET (x, y) = (
        SELECT
            floor(min(value->>0)),
            floor(min(value->>1))
          FROM json_each(NEW.polygon))
      WHERE id = NEW.id;

    UPDATE images
      SET (width, height) = (
        SELECT
            ceil(max(value->>0)) - floor(min(value->>0)),
            ceil(max(value->>1)) - floor(min(value->>1))
          FROM json_each(NEW.polygon))
      WHERE id = NEW.id;
  END;

-- Backfill (after triggers, for consistent bounding boxes!)
UPDATE selections
  SET polygon = json_array(
        json_array(x, y),
        json_array(x + width, y),
        json_array(x + width, y + height),
        json_array(x, y + height),
        json_array(x, y))
  FROM images
  WHERE images.id = selections.id;
