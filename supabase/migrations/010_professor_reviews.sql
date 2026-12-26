BEGIN;

-- Existing reviews stay attached to their classes. A direct review belongs
-- only to the named professor, even when they co-teach a course.
ALTER TABLE public.reviews
  ADD COLUMN professor_id uuid REFERENCES public.professors(id) ON DELETE CASCADE,
  ALTER COLUMN class_id DROP NOT NULL,
  ALTER COLUMN workload_rating DROP NOT NULL,
  ADD CONSTRAINT reviews_one_target CHECK (num_nonnulls(class_id, professor_id) = 1),
  ADD CONSTRAINT reviews_class_workload CHECK ((class_id IS NULL) = (workload_rating IS NULL));

CREATE INDEX reviews_professor_created_at_idx ON public.reviews (professor_id, created_at DESC)
  WHERE professor_id IS NOT NULL;

COMMIT;
