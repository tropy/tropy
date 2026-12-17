ALTER TABLE selections ADD COLUMN polygon TEXT
  CHECK (polygon IS NULL OR (
    json_type(polygon) = 'array' AND
    json_array_length(polygon) >= 4 AND
    json_extract(polygon, '$[0]') IS json_extract(polygon, '$[#-1]')
  ));

UPDATE selections
  SET polygon = json_array(
        json_array(x, y),
        json_array(x + width, y),
        json_array(x + width, y + height),
        json_array(x, y + height),
        json_array(x, y))
  FROM images
  WHERE images.id = selections.id;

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

-- Derive the bounding box from the polygon.
CREATE TRIGGER update_selections_polygon
  AFTER UPDATE OF polygon ON selections
  WHEN NEW.polygon IS NOT NULL
  BEGIN
    UPDATE selections
      SET x = (SELECT min(json_extract(value, '$[0]')) FROM json_each(NEW.polygon)),
          y = (SELECT min(json_extract(value, '$[1]')) FROM json_each(NEW.polygon))
      WHERE id = NEW.id;
    UPDATE images
      SET width = (
            SELECT max(json_extract(value, '$[0]')) - min(json_extract(value, '$[0]'))
            FROM json_each(NEW.polygon)),
          height = (
            SELECT max(json_extract(value, '$[1]')) - min(json_extract(value, '$[1]'))
            FROM json_each(NEW.polygon))
      WHERE id = NEW.id;
  END;
