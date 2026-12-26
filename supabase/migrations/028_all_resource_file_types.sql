-- Allow any file type (CSV, Excel, Word, PowerPoint, ZIP, PDF, images, etc.)
-- in the lesson-resources Storage bucket.
-- Idempotent - safe to re-run.

update storage.buckets
set allowed_mime_types = null
where id = 'lesson-resources';
