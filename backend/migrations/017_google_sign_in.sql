-- Google's permanent ID for a person. Their email address can change, so it is not used to recognise them.
ALTER TABLE users ADD COLUMN IF NOT EXISTS google_sub VARCHAR(255) UNIQUE;
